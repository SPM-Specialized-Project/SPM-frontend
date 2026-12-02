import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const serverFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs');

test('deleting an assignment with version history keeps a hidden archived parent', async (t) => {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), 'spm-assignment-tombstone-test-'));
  await writeFile(path.join(dataDirectory, 'codepulse-assignments.json'), JSON.stringify([
    { id: 'assignment-with-history', classroomId: 'class-1', title: 'Deleted draft', status: 'DRAFT' },
  ]));
  await writeFile(path.join(dataDirectory, 'codepulse-assignment-versions.json'), JSON.stringify([
    { id: 'assignment-with-history-v1', assignmentId: 'assignment-with-history', classroomId: 'class-1', version: 1, title: 'Published version', status: 'PUBLISHED' },
  ]));

  const server = spawn(process.execPath, [serverFile], {
    env: { ...process.env, BACKEND_PORT: '0', BACKEND_DATA_DIRECTORY: dataDirectory },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => {
    server.kill();
    await rm(dataDirectory, { recursive: true, force: true });
  });

  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Server startup timed out')), 5000);
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error(`Server exited: ${code}`)));
    server.stdout.on('data', (chunk) => {
      const match = chunk.toString().match(/localhost:(\d+)/);
      if (!match) return;
      clearTimeout(timeout);
      resolve(Number(match[1]));
    });
  });
  const api = async (url, token, method = 'GET', body) => {
    const response = await fetch(`http://127.0.0.1:${port}${url}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json() };
  };

  const login = await api('/api/auth/login', null, 'POST', { email: 'lecturer@gmail.com', password: 'lecturer123' });
  assert.equal(login.status, 200);
  const token = login.data.accessToken;

  const deleted = await api('/api/codepulse/classrooms/class-1/assignments/assignment-with-history', token, 'DELETE');
  assert.equal(deleted.status, 200);
  const storedAssignments = JSON.parse(await readFile(path.join(dataDirectory, 'codepulse-assignments.json'), 'utf8'));
  assert.deepEqual(storedAssignments, [{
    id: 'assignment-with-history',
    classroomId: 'class-1',
    title: 'Deleted draft',
    status: 'ARCHIVED',
    legacyDeleted: true,
  }]);
  const versions = JSON.parse(await readFile(path.join(dataDirectory, 'codepulse-assignment-versions.json'), 'utf8'));
  assert.equal(versions.length, 1);
  assert.equal(versions[0].assignmentId, 'assignment-with-history');

  const listed = await api('/api/codepulse/classrooms/class-1/assignments', token);
  assert.equal(listed.status, 200);
  assert.ok(!listed.data.items.some((item) => item.id === 'assignment-with-history'));
  const direct = await api('/api/codepulse/classrooms/class-1/assignments/assignment-with-history', token);
  assert.equal(direct.status, 404);
});
