import { spawnSync } from 'node:child_process';
const project = process.env.SPM_DATABASE_VALIDATION_PROJECT || `spm-db-validation-${Date.now()}-${process.pid}`;
if (!/^spm-db-validation-[a-z0-9-]+$/.test(project)) throw new Error('Invalid disposable database validation project.');
const compose = ['compose', '--project-name', project, '--file', 'deploy/test/database-compose.yml'];
const run = (args) => spawnSync('docker', [...compose, ...args], { stdio: 'inherit', timeout: 900000 });
try {
  if (!process.argv.includes('--cleanup')) {
    const result = run(['run', '--rm', '--build', 'release-harness']);
    if (result.error || result.status !== 0) { process.exitCode = 1; }
  }
} finally {
  // This unique prefix is never used by application or Gitea persistence.
  const cleanup = run(['down', '--volumes', '--remove-orphans']);
  if (cleanup.error || cleanup.status !== 0) { process.exitCode = 1; }
}
