import { repository, fixtureMode } from './index.mjs';
const fixtures = fixtureMode ? await import('../test/support/fixture-artifacts.mjs') : null;
export const writeArtifact = async (filename, content) => {
  if (fixtures) return fixtures.writeArtifact(filename, content);
  await repository('backupArtifacts').upsert({ id: filename, filename, content });
  return Buffer.byteLength(content, 'utf8');
};
export const readArtifact = async (filename) => {
  if (fixtures) return fixtures.readArtifact(filename);
  const artifact = (await repository('backupArtifacts').read()).find((item) => item.filename === filename);
  if (!artifact) throw Object.assign(new Error('Backup artifact not found'), { code: 'ENOENT' });
  return artifact.content;
};
