import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { provisionApplicationDatabase } from '../database/provision.mjs';
import { prepareRelease } from '../database/prepare-release.mjs';
import { readEnvironmentValue } from '../actions/deployment-lib.mjs';
import { verifyDatabaseHealth } from '../database/health.mjs';

test('Actions require a live PostgreSQL backend rather than accepting any HTTP 200', async () => {
  await verifyDatabaseHealth('http://example.test', async () => ({ ok: true, json: async () => ({ ok: true, storage: 'postgresql' }) }));
  await assert.rejects(verifyDatabaseHealth('http://example.test', async () => ({ ok: true, json: async () => ({ ok: true }) })), /did not report PostgreSQL/);
  await assert.rejects(verifyDatabaseHealth('http://example.test', async () => ({ ok: false, status: 503 })), /503/);
});

function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'spm-database-actions-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const appRoot = path.join(root, 'app');
  mkdirSync(path.join(appRoot, 'shared/data'), { recursive: true });
  const environmentFile = path.join(root, 'backend.env');
  writeFileSync(environmentFile, 'CUSTOM_SETTING=preserve\n');
  const deployment = { name: 'staging', appRoot, environmentFile, backendUnit: 'spm-staging-backend.service' };
  const commands = [];
  const run = (command, args) => { commands.push([command, ...args]); return command === 'sh' ? '/usr/bin/docker\n' : ''; };
  const systemdRoot = path.join(root, 'systemd'); mkdirSync(systemdRoot);
  const atomicWrite = (file, content) => writeFileSync(file, content);
  return { root, deployment, commands, run, atomicWrite, systemdRoot, repo: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), redactions: new Set() };
}
test('Actions provision an isolated persistent DB, preserve credentials and register reboot startup', (t) => {
  const f = fixture(t);
  provisionApplicationDatabase({ ...f, root: path.join(f.root, 'database') });
  const first = readFileSync(f.deployment.environmentFile, 'utf8');
  const url = readEnvironmentValue(first, 'DATABASE_URL');
  assert.match(url, /^postgresql:\/\/spm_staging:[a-f0-9]+@127\.0\.0\.1:55433\/spm_staging$/);
  assert.equal(readEnvironmentValue(first, 'CUSTOM_SETTING'), 'preserve');
  assert.equal(readEnvironmentValue(first, 'DATABASE_AUTO_BOOTSTRAP'), 'true');
  provisionApplicationDatabase({ ...f, root: path.join(f.root, 'database') });
  assert.equal(readEnvironmentValue(readFileSync(f.deployment.environmentFile, 'utf8'), 'DATABASE_URL'), url);
  assert.ok(f.commands.some((args) => args.includes('--wait')));
  assert.ok(f.commands.some((args) => args.includes('spm-application-db-staging.service')));
  assert.ok(f.commands.every((args) => !args.some((arg) => /git-postgres|git-platform|down/.test(arg))));
});
test('Actions respect an external DB and refuse to regenerate missing credentials for an existing managed volume', (t) => {
  const f = fixture(t);
  writeFileSync(f.deployment.environmentFile, 'DATABASE_URL=postgresql://external/database\n');
  provisionApplicationDatabase({ ...f, root: path.join(f.root, 'database') });
  assert.equal(f.commands.length, 0);
  writeFileSync(f.deployment.environmentFile, '');
  assert.throws(() => provisionApplicationDatabase({ ...f, root: path.join(f.root, 'database'), run: () => 'existing-volume' }), /credentials are missing/);
});
function releaseFixture(t, behavior = 'success') {
  const f = fixture(t);
  const npm = path.join(f.root, 'npm-cli.js'); writeFileSync(npm, '');
  writeFileSync(f.deployment.environmentFile, `DATABASE_URL=postgresql://test/database\nSPM_DEPLOY_NPM_CLI=${npm}\nDATABASE_AUTO_BOOTSTRAP=true\n`);
  writeFileSync(path.join(f.deployment.appRoot, 'shared/data/codepulse-terms.json'), '[{"id":"term-preserved"}]');
  let ready = false;
  let unknown = false;
  const execute = (command, args) => {
    f.commands.push([command, ...args]);
    if (args[0] === 'database/bootstrap-status.mjs') return { status: unknown ? 1 : ready ? 0 : 3 };
    if (args[0] === 'database/bootstrap.mjs') {
      if (behavior === 'invalid') return { status: 1 };
      if (behavior === 'unknown') { unknown = true; return { status: 1 }; }
      ready = true;
      if (behavior === 'committed-but-interrupted') return { status: 1 };
    }
    return { status: 0 };
  };
  return { ...f, execute, npm, guard: path.join(f.deployment.appRoot, 'shared/database-cutover.lock') };
}
test('Actions bootstrap once after stopping writers and preserve a complete legacy snapshot', (t) => {
  const f = releaseFixture(t);
  const input = { backendDirectory: f.root, environmentFile: f.deployment.environmentFile, deployment: f.deployment };
  prepareRelease(input, f.execute);
  const bootstrap = f.commands.find((args) => args[1] === 'database/bootstrap.mjs');
  assert.equal(readFileSync(path.join(bootstrap[2], 'codepulse-terms.json'), 'utf8'), '[{"id":"term-preserved"}]');
  const stop = f.commands.findIndex((args) => args[0] === 'systemctl' && args[1] === 'stop');
  assert.ok(stop >= 0 && stop < f.commands.indexOf(bootstrap));
  assert.ok(f.commands.some((args) => args[1] === f.npm), 'npm is invoked as JavaScript with the current Node');
  assert.ok(existsSync(f.guard));
  const previousStops = f.commands.filter((args) => args[1] === 'stop').length;
  prepareRelease(input, f.execute);
  assert.equal(f.commands.filter((args) => args[1] === 'stop').length, previousStops);
});
test('Failed import restores the old service only when the DB confirms no import was committed', (t) => {
  for (const behavior of ['invalid', 'committed-but-interrupted', 'unknown']) {
    const f = releaseFixture(t, behavior);
    assert.throws(() => prepareRelease({ backendDirectory: f.root, environmentFile: f.deployment.environmentFile, deployment: f.deployment }, f.execute), /preparation failed/);
    const restarted = f.commands.some((args) => args[0] === 'systemctl' && args[1] === 'start');
    assert.equal(restarted, behavior === 'invalid');
    assert.equal(existsSync(f.guard), behavior !== 'invalid');
  }
});
