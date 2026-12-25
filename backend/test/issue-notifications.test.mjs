import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const serverFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs');

test('notification API scopes cases, persists reads, and streams case changes', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'spm-notifications-'));
  const now = new Date().toISOString();
  const issueCase = (id, classroomId) => ({
    id, classroomId, workspaceId: `workspace-${id}`, studentEmail: 'student@gmail.com',
    assignmentId: 'problem-1', assignmentVersionId: 'problem-1-v1',
    problemTypeId: 'BOUNDARY_FAILURE', episodeNumber: 1, status: 'ACTIVE', createdAt: now, updatedAt: now,
  });
  await writeFile(path.join(directory, 'codepulse-issue-detection.json'), JSON.stringify({
    assessments: [{
      id: 'assessment-two', workspaceId: 'workspace-case-two', classroomId: 'class-2',
      studentEmail: 'student@gmail.com', eventSequence: 1, state: 'EVALUATED',
      assignmentVersionId: 'problem-1-v1', submissionId: 'submission-two',
      analysisInput: { execution: { results: [] } }, createdAt: now, updatedAt: now,
    }],
    issueCases: [issueCase('case-one', 'class-1'), issueCase('case-two', 'class-2')],
    caseEvidence: [], caseTests: [],
    issueGroups: [{
      id: 'group-one', classroomId: 'class-1', assignmentId: 'problem-1',
      assignmentVersionId: 'problem-1-v1', problemTypeId: 'BOUNDARY_FAILURE', createdAt: now, updatedAt: now,
    }],
    groupMembers: [{ id: 'member-one', groupId: 'group-one', caseId: 'case-one', joinedAt: now, detachedAt: null }],
  }));
  await writeFile(path.join(directory, 'codepulse-submissions.json'), JSON.stringify([{
    id: 'submission-two', workspaceId: 'workspace-case-two', assignmentVersionId: 'problem-1-v1',
    latestJudgmentId: 'judgment-two',
  }]));
  await writeFile(path.join(directory, 'codepulse-judgments.json'), JSON.stringify([{
    id: 'judgment-two', submissionId: 'submission-two', status: 'COMPLETED',
    hiddenSummary: { passedCount: 2, totalCount: 3 },
  }]));
  const server = spawn(process.execPath, [serverFile], {
    env: { ...process.env, BACKEND_PORT: '0', BACKEND_DATA_DIRECTORY: directory },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => {
    server.kill();
    await rm(directory, { recursive: true, force: true });
  });
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Server startup timed out')), 20000);
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error(`Server exited: ${code}`)));
    server.stdout.on('data', (chunk) => {
      const match = chunk.toString().match(/localhost:(\d+)/);
      if (match) { clearTimeout(timeout); resolve(Number(match[1])); }
    });
  });
  const api = async (url, token, method = 'GET', body) => {
    const response = await fetch(`http://127.0.0.1:${port}/api${url}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json() };
  };
  const login = async (email, password) => (await api('/auth/login', null, 'POST', { email, password })).data.accessToken;
  const lecturer = await login('lecturer@gmail.com', 'lecturer123');
  const otherLecturer = await login('lecturer2@gmail.com', 'lecturer2123');
  const manager = await login('tutor@gmail.com', 'tutor123');
  const student = await login('student@gmail.com', 'student123');
  const admin = await login('admin@gmail.com', 'admin123');

  assert.equal((await api('/codepulse/issue-notifications', student)).status, 403);
  assert.equal((await api('/codepulse/issue-notification-events', student)).status, 403);
  assert.equal((await api('/codepulse/issue-notifications/case-one/read', student, 'POST')).status, 403);
  assert.equal((await api('/codepulse/issue-notifications/case-one/read', otherLecturer, 'POST')).status, 404);
  assert.equal((await api('/codepulse/issue-notifications/case-one/read', admin, 'POST')).status, 403);
  assert.equal((await api('/codepulse/issue-groups/group-one', student)).status, 403);
  assert.equal((await api('/codepulse/issue-groups?classroomId=class-1', student)).status, 403);
  assert.equal((await api('/codepulse/issue-groups/group-one', otherLecturer)).status, 403);
  assert.equal((await api('/codepulse/issue-groups/group-one', lecturer)).data.item.members[0].id, 'case-one');
  assert.equal((await api('/codepulse/issue-cases/case-one', admin)).data.canManage, false);
  const caseDetail = (await api('/codepulse/issue-cases/case-one', lecturer)).data;
  assert.equal(caseDetail.canManage, true);
  assert.equal(caseDetail.item.id, 'case-one');
  assert.equal(caseDetail.item.issue.id, 'case-one');
  assert.equal(caseDetail.item.studentName, 'Student User');
  assert.equal((await api('/codepulse/issue-groups/group-one', admin)).data.canManage, false);
  assert.equal((await api('/codepulse/issue-cases?classroomId=class-1', admin)).status, 200);
  assert.equal((await api('/codepulse/assessments?classroomId=class-1', admin)).status, 200);
  assert.equal((await api('/codepulse/issue-cases?classroomId=class-1', student)).status, 403);
  assert.equal((await api('/codepulse/assessments?classroomId=class-1', student)).status, 403);
  assert.equal((await api('/codepulse/issue-cases?classroomId=class-1', otherLecturer)).status, 403);
  assert.equal((await api('/codepulse/issue-events?classroomId=class-1', student)).status, 403);
  const adminStreamController = new AbortController();
  const adminStream = await fetch(`http://127.0.0.1:${port}/api/codepulse/issue-events?classroomId=class-1`, {
    headers: { Authorization: `Bearer ${admin}` }, signal: adminStreamController.signal,
  });
  assert.equal(adminStream.status, 200);
  assert.match(new TextDecoder().decode((await adminStream.body.getReader().read()).value), /event: ready/);
  adminStreamController.abort();
  assert.equal((await api('/codepulse/issue-groups/group-one/members/case-one', admin, 'DELETE')).status, 403);
  assert.equal((await api('/codepulse/issue-cases/case-one', admin, 'PATCH', { status: 'RESOLVED' })).status, 403);
  assert.deepEqual((await api('/codepulse/issue-notifications', lecturer)).data.items.map((item) => item.id).sort(), ['case-one', 'group-one']);
  const adminItems = (await api('/codepulse/issue-notifications', admin)).data.items;
  assert.equal(adminItems.length, 3);
  assert.deepEqual(adminItems.find((item) => item.id === 'case-two').hiddenTestSummary, { passed: 2, total: 3 });

  const streamController = new AbortController();
  t.after(() => streamController.abort());
  const stream = await fetch(`http://127.0.0.1:${port}/api/codepulse/issue-notification-events`, {
    headers: { Authorization: `Bearer ${lecturer}` }, signal: streamController.signal,
  });
  const reader = stream.body.getReader();
  const ready = new TextDecoder().decode((await reader.read()).value);
  assert.match(ready, /event: ready/);
  assert.equal((await api('/codepulse/issue-notifications/case-one/read', lecturer, 'POST')).status, 200);
  assert.match(new TextDecoder().decode((await reader.read()).value), /event: update/);
  assert.equal((await api('/codepulse/issue-notifications', lecturer)).data.items.find((item) => item.id === 'case-one').isRead, true);
  assert.equal((await api('/codepulse/issue-notifications', manager)).data.items.find((item) => item.id === 'case-one').isRead, false);
  assert.equal((await api('/codepulse/issue-cases/case-one', lecturer, 'PATCH', { status: 'RESOLVED' })).status, 200);
  const item = (await api('/codepulse/issue-notifications', lecturer)).data.items.find((entry) => entry.id === 'case-one');
  assert.equal(item.status, 'RESOLVED');
  assert.equal(item.isRead, true);
  assert.equal(item.hiddenTestSummary, null);
});
