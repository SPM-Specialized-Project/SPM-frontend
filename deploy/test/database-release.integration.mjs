import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, cpSync, symlinkSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseEnv } from 'node:util';
import path from 'node:path';
import { installDeploymentRuntime } from '../database/runtime.mjs';
import { demoData } from '../../backend/database/demo-data.mjs';
import { models, issueCollections } from '../../backend/repositories/model.mjs';

assert.equal(process.platform, 'linux');
assert.equal(process.getuid(), 0);
assert.ok(existsSync('/spm-disposable-container') && process.env.SPM_DISPOSABLE_INTEGRATION === '1');
assert.match(readFileSync('/etc/os-release', 'utf8'), /VERSION_ID="13"/);
const pg = createRequire('/workspace/backend/package.json')('pg');
const database = new pg.Pool({ connectionString: process.env.DATABASE_URL });
mkdirSync('/etc/spm-frontend', { recursive: true });
// Only service lifecycle is simulated. sudo, Node/npm, SQL migration/import,
// rollback, process startup and HTTP requests run for real inside Debian 13.
writeFileSync('/usr/local/bin/systemctl', `#!/bin/sh
operation="$1"; shift
[ "$1" = "--quiet" ] && shift
unit="$1"
state="/tmp/$unit.state"
printf '%s %s\n' "$operation" "$unit" >> /tmp/service-events
case "$operation" in
 is-active) test "$(cat "$state" 2>/dev/null)" = active ;;
 stop) echo inactive > "$state" ;;
 start|restart) echo active > "$state" ;;
 *) exit 0 ;;
esac
`, { mode: 0o755 });
function candidate(appRoot, id) {
  const backend = path.join(appRoot, 'releases', id, 'backend');
  mkdirSync(backend, { recursive: true });
  cpSync('/workspace/backend', backend, { recursive: true, filter: (file) => !file.includes('/node_modules') && !(file.includes('/data/') && file.endsWith('.json')) });
  return backend;
}
function environment(appRoot, name, databaseUrl) {
  const runtime = installDeploymentRuntime(appRoot);
  const file = `/etc/spm-frontend/${name === 'staging' ? 'staging' : 'backend'}.env`;
  writeFileSync(file, `DATABASE_URL=${databaseUrl}\nSPM_DEPLOY_NPM_CLI=${runtime.npmCli}\nDATABASE_AUTO_BOOTSTRAP=true\n`, { mode: 0o640 });
  return file;
}
function prepare(appRoot, backend, file, name) {
  return execFileSync('runuser', ['-u', 'runner', '--', 'sudo', '-n', `${appRoot}/runtime/node`, '/workspace/deploy/database/prepare-release.mjs', backend, file, name], { encoding: 'utf8', timeout: 300000, stdio: ['ignore', 'pipe', 'pipe'] });
}
try {
  const root = '/opt/spm-frontend-staging';
  const source = path.join(root, 'shared/data'); mkdirSync(source, { recursive: true });
  const data = demoData();
  for (const [name, model] of Object.entries(models)) if (model.file && name !== 'authSessions') writeFileSync(path.join(source, model.file), JSON.stringify(data[name]));
  writeFileSync(path.join(source, 'codepulse-issue-detection.json'), JSON.stringify(Object.fromEntries(issueCollections.map((name) => [name, data[name]]))));
  const envFile = environment(root, 'staging', process.env.DATABASE_URL);
  writeFileSync('/tmp/spm-staging-backend.service.state', 'active');
  const first = candidate(root, 'first');
  const output = prepare(root, first, envFile, 'staging');
  assert.ok(!output.includes(new URL(process.env.DATABASE_URL).password));
  assert.equal(readFileSync('/tmp/spm-staging-backend.service.state', 'utf8').trim(), 'inactive');
  assert.ok(existsSync(`${root}/shared/database-cutover.lock`));
  assert.equal((await database.query('SELECT count(*)::int AS n FROM spm.workspaces')).rows[0].n, 1);
  const snapshots = readdirSync(`${root}/shared/database-migration`);
  assert.equal(snapshots.length, 1);
  assert.equal(readFileSync(`${root}/shared/database-migration/${snapshots[0]}/codepulse-workspaces.json`, 'utf8'), readFileSync(`${source}/codepulse-workspaces.json`, 'utf8'));
  symlinkSync(path.dirname(first), `${root}/current`);
  const server = spawn('runuser', ['-u', 'spm', '--', `${root}/runtime/node`, 'server.mjs'], { cwd: first, env: { ...process.env, ...parseEnv(readFileSync(envFile, 'utf8')), BACKEND_PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let startup = '', stderr = '';
  server.stderr.on('data', (chunk) => { stderr += chunk; });
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Backend readiness timed out: ' + stderr)), 30000);
    server.once('exit', (code) => { clearTimeout(timeout); reject(new Error(`Backend exited ${code}: ${stderr}`)); });
    server.stdout.on('data', (chunk) => { startup += chunk; const match = startup.match(/localhost:(\d+)/); if (match) { clearTimeout(timeout); resolve(Number(match[1])); } });
  });
  try {
    const origin = `http://127.0.0.1:${port}`;
    const health = await (await fetch(`${origin}/api/health`)).json();
    assert.equal(health.storage, 'postgresql');
    const login = await fetch(`${origin}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'student@gmail.com', password: 'student123' }) });
    assert.equal(login.status, 200);
    const token = (await login.json()).accessToken;
    const saved = await fetch(`${origin}/api/codepulse/workspaces/workspace-1`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceCode: 'print("actions")', baseRevision: 0 }) });
    assert.equal(saved.status, 200, await saved.text());
  } finally { server.kill(); }
  writeFileSync('/tmp/spm-staging-backend.service.state', 'active');
  const stops = readFileSync('/tmp/service-events', 'utf8');
  writeFileSync(`${source}/codepulse-workspaces.json`, '{invalid legacy JSON after cutover');
  const second = candidate(root, 'second');
  prepare(root, second, envFile, 'staging');
  assert.equal(readFileSync('/tmp/service-events', 'utf8'), stops, 'Subsequent deploy must not stop the service or reread legacy JSON');
  assert.equal((await database.query('SELECT "sourceCode" FROM spm.workspaces WHERE id=$1', ['workspace-1'])).rows[0].sourceCode, 'print("actions")');

  await database.query('CREATE DATABASE spm_invalid');
  const invalidUrl = new URL(process.env.DATABASE_URL); invalidUrl.pathname = '/spm_invalid';
  const main = '/opt/spm-frontend'; mkdirSync(`${main}/shared/data`, { recursive: true });
  writeFileSync(`${main}/shared/data/codepulse-assignment-versions.json`, JSON.stringify([{ id: 'orphan', assignmentId: 'missing' }]));
  const mainEnv = environment(main, 'main', invalidUrl.toString());
  writeFileSync('/tmp/spm-backend.service.state', 'active');
  assert.throws(() => prepare(main, candidate(main, 'failed'), mainEnv, 'main'), (error) => error.status === 78);
  assert.equal(readFileSync('/tmp/spm-backend.service.state', 'utf8').trim(), 'active');
  assert.equal(existsSync(`${main}/shared/database-cutover.lock`), false);
  console.log('PASS: Debian 13 Actions release path, sudo secure_path, persisted Node/npm, first import, SQL-backed HTTP, repeat deployment, data continuity and invalid-import service recovery.');
} finally { await database.end(); }
