import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const serverFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs');

test('JSONB object key ordering preserves verification while content edits invalidate it', async (t) => {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), 'spm-jsonb-content-test-'));
  await writeFile(path.join(dataDirectory, 'codepulse-assignments.json'), JSON.stringify([
    { id: 'verified-assignment', classroomId: 'class-1', title: 'Verified draft', status: 'DRAFT',
      verificationStatus: 'VERIFIED', verifiedAt: '2026-01-01T00:00:00.000Z', verifiedBy: 'lecturer@gmail.com',
      testCases: [{ id: 'case-1', input: '7', hidden: false, weight: 1, verified: true, expectedOutput: '7' }] },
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


  const route = '/api/codepulse/classrooms/class-1/assignments/verified-assignment';
  const unchanged = await api(route, token, 'PATCH', {
    patch: { testCases: [{ id: 'case-1', input: '7', expectedOutput: '7', hidden: false, verified: true, weight: 1 }] },
  });
  assert.equal(unchanged.status, 200);
  assert.equal(unchanged.data.item.verificationStatus, 'VERIFIED');
  assert.equal(unchanged.data.item.testCases[0].verified, true);
  const changed = await api(route, token, 'PATCH', {
    patch: { testCases: [{ id: 'case-1', input: '7', expectedOutput: '8', hidden: false, verified: true, weight: 1 }] },
  });
  assert.equal(changed.status, 200);
  assert.equal(changed.data.item.verificationStatus, 'UNVERIFIED');
  assert.equal(changed.data.item.testCases[0].verified, false);
});
