import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
const [backendDirectory, environmentFile] = process.argv.slice(2);
if (!backendDirectory || !environmentFile) throw new Error('Usage: prepare-release.mjs <release-backend> <environment-file>');
const env = { ...process.env, ...parseEnv(readFileSync(environmentFile, 'utf8')) };
if (!env.DATABASE_URL) throw new Error('DATABASE_URL must be provisioned in the backend environment file before deployment.');
for (const [command, args] of [
  ['npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund']],
  [process.execPath, ['database/migrate.mjs']],
  [process.execPath, ['database/check-ready.mjs']],
]) {
  const result = spawnSync(command, args, { cwd: backendDirectory, env, stdio: 'inherit', timeout: 300000 });
  if (result.error || result.status !== 0) throw new Error(`Database release preparation failed (${command}).`);
}
