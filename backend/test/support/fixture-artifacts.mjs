import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { BACKUPS_DIRECTORY } from '../../config.mjs';
if (!process.env.NODE_TEST_CONTEXT) throw new Error('Fixture artifacts are test-only');
export const readArtifact = (filename) => readFile(path.join(BACKUPS_DIRECTORY, filename), 'utf8');
export async function writeArtifact(filename, content) {
  await mkdir(BACKUPS_DIRECTORY, { recursive: true });
  await writeFile(path.join(BACKUPS_DIRECTORY, filename), content, 'utf8');
  return Buffer.byteLength(content, 'utf8');
}
