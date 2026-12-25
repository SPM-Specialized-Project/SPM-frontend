import { readFileSync, existsSync, mkdirSync, cpSync, writeFileSync, unlinkSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { deploymentFor } from '../actions/deployment-lib.mjs';

export function prepareRelease({ backendDirectory, environmentFile, deployment }, execute = spawnSync) {
  const configured = parseEnv(readFileSync(environmentFile, 'utf8'));
  const env = { ...process.env, ...configured, PATH: `${path.dirname(process.execPath)}:${process.env.PATH || ''}` };
  if (!configured.DATABASE_URL) throw new Error('DATABASE_URL must be persisted by the Actions setup phase before deployment.');
  if (!configured.SPM_DEPLOY_NPM_CLI || !existsSync(configured.SPM_DEPLOY_NPM_CLI)) throw new Error('Persistent npm runtime is missing; rerun the Actions setup phase.');
  const run = (command, args, quiet = false) => {
    const result = execute(command, args, { cwd: backendDirectory, env, stdio: quiet ? 'pipe' : 'inherit', timeout: 300000 });
    if (result.error || result.status !== 0) throw new Error(`Database release preparation failed (${path.basename(command)} ${args[0]}).`);
    return result;
  };
  const node = (script, args = []) => run(process.execPath, [script, ...args]);
  node(configured.SPM_DEPLOY_NPM_CLI, ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund']);
  node('database/migrate.mjs');
  const ready = execute(process.execPath, ['database/bootstrap-status.mjs'], { cwd: backendDirectory, env, stdio: 'pipe', timeout: 30000 });
  if (ready.status === 0) {
    console.log('Application database already initialized; legacy data and service state left intact.');
    return;
  }
  if (ready.status !== 3) throw new Error('Application database status is unknown; preparation stopped before changing service state.');
  if (configured.DATABASE_AUTO_BOOTSTRAP !== 'true') throw new Error('Database is not initialized; enable DATABASE_AUTO_BOOTSTRAP or complete a reviewed import before deploying.');
  const migrationRoot = path.join(deployment.appRoot, 'shared/database-migration');
  const source = path.join(deployment.appRoot, 'shared/data');
  const snapshot = path.join(migrationRoot, `${Date.now()}-${randomUUID()}`);
  const guard = path.join(deployment.appRoot, 'shared/database-cutover.lock');
  const wasActive = execute('systemctl', ['is-active', '--quiet', deployment.backendUnit], { stdio: 'pipe' }).status === 0;
  let imported = false;
  try {
    // The persistent ExecStartPre gate also blocks a legacy JSON release after reboot.
    writeFileSync(guard, 'JSON cutover in progress; only database-capable releases may start.\n', { mode: 0o640 });
    run('systemctl', ['stop', deployment.backendUnit]);
    mkdirSync(migrationRoot, { recursive: true, mode: 0o700 });
    mkdirSync(snapshot, { mode: 0o700 });
    if (existsSync(source)) cpSync(source, snapshot, { recursive: true, dereference: false });
    console.log(`Quiesced legacy data snapshot retained at ${snapshot}.`);
    node('database/bootstrap.mjs', [snapshot]);
    imported = true;
    node('database/check-ready.mjs');
    writeFileSync(path.join(snapshot, 'import-completed'), new Date().toISOString(), { mode: 0o600 });
    console.log('Database bootstrap committed; legacy backend stays stopped until the new release starts.');
  } catch (error) {
    // An interrupted child may have committed just before it exited. Never restart
    // a JSON writer when the DB has an import marker, even if Actions lost output.
    const check = execute(process.execPath, ['database/bootstrap-status.mjs'], { cwd: backendDirectory, env, stdio: 'pipe', timeout: 30000 });
    const safeToRestore = !imported && check.status === 3;
    if (safeToRestore) {
      if (existsSync(guard)) unlinkSync(guard);
      if (wasActive) run('systemctl', ['start', deployment.backendUnit]);
    }
    throw error;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [backendDirectory, environmentFile, name] = process.argv.slice(2);
    if (!backendDirectory || !environmentFile || !name) throw new Error('Usage: prepare-release.mjs <release-backend> <environment-file> <staging|main>');
    if (process.platform !== 'linux' || process.getuid() !== 0) throw new Error('Release preparation must run through the Debian root deployment command.');
    prepareRelease({ backendDirectory, environmentFile, deployment: deploymentFor(name) });
  } catch (error) { console.error(`::error::${error.message}`); process.exitCode = 78; }
}
