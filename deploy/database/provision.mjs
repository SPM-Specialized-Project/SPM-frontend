import { existsSync, mkdirSync, readFileSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { readEnvironmentValue, updateEnvironment } from '../actions/deployment-lib.mjs';

// Called by the existing sudo/flock setup phase. It never changes Gitea storage.
export function provisionApplicationDatabase({ deployment, repo, run, atomicWrite, redactions, root = '/srv/spm-application-db', systemdRoot = '/etc/systemd/system' }) {
  const environment = readFileSync(deployment.environmentFile, 'utf8');
  const currentUrl = readEnvironmentValue(environment, 'DATABASE_URL');
  const managed = readEnvironmentValue(environment, 'SPM_MANAGED_DATABASE');
  if (currentUrl && !managed) {
    console.log('Using the existing external application database configuration.');
    return;
  }
  const directory = path.join(root, deployment.name);
  const project = `spm-app-${deployment.name}`;
  const envFile = path.join(directory, '.env');
  const composeFile = path.join(directory, 'compose.yml');
  const user = `spm_${deployment.name}`;
  const port = deployment.name === 'staging' ? 55433 : 55434;
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (!existsSync(envFile)) {
    const existingVolume = run('docker', ['volume', 'ls', '--filter', `name=^${project}_application-db$`, '--format', '{{.Name}}']).trim();
    if (existingVolume || managed) throw new Error('Application database credentials are missing for existing storage; restore the host .env file before retrying.');
    atomicWrite(envFile, updateEnvironment('', { SPM_DB_USER: user, SPM_DB_NAME: user, SPM_DB_PASSWORD: randomBytes(32).toString('hex'), SPM_DB_PORT: String(port) }), 0o600);
  }
  const password = readEnvironmentValue(readFileSync(envFile, 'utf8'), 'SPM_DB_PASSWORD');
  if (!password) throw new Error('Application database host credentials are incomplete.');
  redactions.add(password);
  const url = `postgresql://${user}:${encodeURIComponent(password)}@127.0.0.1:${port}/${user}`;
  redactions.add(url);
  if (managed && currentUrl && currentUrl !== url) throw new Error('Managed application database URL differs from its persisted credentials; refusing to replace it.');
  copyFileSync(path.join(repo, 'deploy/database/compose.yml'), composeFile);
  const compose = ['compose', '--project-name', project, '--env-file', envFile, '--file', composeFile];
  run('docker', [...compose, 'up', '-d', '--wait', '--wait-timeout', '120']);
  atomicWrite(deployment.environmentFile, updateEnvironment(environment, { DATABASE_URL: url, SPM_MANAGED_DATABASE: deployment.name, DATABASE_AUTO_BOOTSTRAP: 'true' }), 0o640);
  run('chown', ['root:spm', deployment.environmentFile]);
  const docker = run('sh', ['-c', 'command -v docker']).trim();
  const args = `compose --project-name ${project} --env-file ${envFile} --file ${composeFile}`;
  const unit = `spm-application-db-${deployment.name}.service`;
  atomicWrite(path.join(systemdRoot, unit), `[Unit]\nDescription=SPM ${deployment.name} application PostgreSQL\nRequires=docker.service\nAfter=docker.service\n\n[Service]\nType=oneshot\nRemainAfterExit=yes\nWorkingDirectory=${directory}\nExecStart=${docker} ${args} up -d --wait --wait-timeout 120\nExecStop=${docker} ${args} stop\nTimeoutStartSec=180\nTimeoutStopSec=90\n\n[Install]\nWantedBy=multi-user.target\n`, 0o644);
  const dropIn = path.join(systemdRoot, deployment.backendUnit + '.d');
  mkdirSync(dropIn, { recursive: true });
  atomicWrite(path.join(dropIn, 'database.conf'), `[Unit]\nRequires=${unit}\nAfter=${unit}\n`, 0o644);
  run('systemctl', ['daemon-reload']);
  run('systemctl', ['enable', '--now', unit]);
  console.log(`${deployment.name} application PostgreSQL is healthy; credentials and startup unit persisted.`);
}
