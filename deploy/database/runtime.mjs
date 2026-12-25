import { existsSync, readFileSync, mkdirSync, copyFileSync, chmodSync, renameSync, cpSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export function installDeploymentRuntime(appRoot, executable = process.execPath) {
  const directory = path.join(appRoot, 'runtime');
  const npmSource = path.resolve(path.dirname(executable), '../lib/node_modules/npm');
  if (!existsSync(path.join(npmSource, 'bin/npm-cli.js'))) throw new Error('The setup-node installation must include npm.');
  const version = JSON.parse(readFileSync(path.join(npmSource, 'package.json'), 'utf8')).version;
  if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version)) throw new Error('Invalid npm runtime version.');
  mkdirSync(directory, { recursive: true, mode: 0o755 });
  const temporary = path.join(directory, 'node.tmp-' + randomUUID());
  copyFileSync(executable, temporary);
  chmodSync(temporary, 0o755);
  renameSync(temporary, path.join(directory, 'node'));
  const npmRuntime = path.join(directory, 'npm-' + version);
  if (!existsSync(npmRuntime)) {
    const staging = npmRuntime + '.tmp-' + randomUUID();
    cpSync(npmSource, staging, { recursive: true });
    renameSync(staging, npmRuntime);
  }
  return { directory, npmCli: path.join(npmRuntime, 'bin/npm-cli.js') };
}
