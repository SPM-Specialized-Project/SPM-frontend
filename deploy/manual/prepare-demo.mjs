import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const base = option('--base-url', '').replace(/\/$/, '');
if (!base.startsWith('https://')) throw new Error('--base-url must be the current HTTPS staging host.');
const output = option('--output', 'docs/qa/2026-12-11/data');
const prefix = 'manual-20261211';
const classPath = '/api/codepulse/classrooms/class-1';
await mkdir(output, { recursive: true });
const manifest = { preparedAt: new Date().toISOString(), baseUrl: base, rehearsal: '2026-12-11T10:00:00+07:00', classroomId: 'class-1', courseId: '13', checks: [], assignments: [], labs: [] };
const save = () => writeFile(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
async function api(route, token, method = 'GET', body, expected) {
  const response = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(60_000) });
  const text = await response.text();
  let data; try { data = JSON.parse(text); } catch { data = { message: text.slice(0, 150) }; }
  if (expected !== undefined && ![expected].flat().includes(response.status)) throw new Error(`${method} ${route}: ${response.status} ${JSON.stringify(data).slice(0, 500)}`);
  return { status: response.status, data };
}
async function check(name, route, token, expected) {
  const result = await api(route, token);
  manifest.checks.push({ name, route, httpStatus: result.status, expected, result: result.status === expected ? 'PASS_API' : 'FAIL_API', code: result.data.code ?? null });
  await save();
  return result;
}
const accounts = { student: ['student@gmail.com', 'student123'], lecturer: ['lecturer@gmail.com', 'lecturer123'], coordinator: ['coordinator@gmail.com', 'coordinator123'], admin: ['admin@gmail.com', 'admin123'], student2: ['student2@gmail.com', 'student2123'] };
const tokens = {};
for (const [role, [email, password]] of Object.entries(accounts)) {
  const result = await api('/api/auth/login', null, 'POST', { email, password }, 200);
  tokens[role] = result.data.accessToken;
  manifest.checks.push({ name: `login ${role}`, result: 'PASS_API', httpStatus: result.status });
}
await save();
await check('PostgreSQL health', '/api/health', null, 200);
await check('Unauthenticated profile', '/api/auth/me', null, 401);
await check('Student cannot read lecturer cases', '/api/codepulse/issue-cases?classroomId=class-1', tokens.student, 403);
await check('Lecturer dashboard', `${classPath}/realtime-dashboard`, tokens.lecturer, 200);
const roster = await check('Student course roster', '/api/classrooms/13/memberships', tokens.student, 200);
manifest.roster = roster.data.items?.map(({ studentEmail, status }) => ({ studentEmail, status }));
manifest.grouping = { status: roster.data.items?.some(x => x.studentEmail === accounts.student2[0] && x.status === 'ACTIVE') ? 'READY_NOT_MANUALLY_VERIFIED' : 'BLOCKED_SECOND_STUDENT_MEMBERSHIP', secondAccountProvisioned: false, note: 'student2 is absent from the provisioned catalog in current source; do not invent a group.' };
const definitions = [
  { id: `${prefix}-echo`, title: '[MANUAL-20261211] 01 Echo', description: 'Read one line and print it unchanged. Manual rehearsal web/mobile.', constraints: 'One non-empty input line.', inputFormat: 'One line.', outputFormat: 'The same line.', runtime: 'PYTHON', referenceSolution: 'print(input())', cpuTimeLimitMs: 1000, memoryLimitMb: 128, testCases: [{ id: 'echo-public', input: 'SPM 10AM', expectedOutput: 'SPM 10AM', hidden: false }, { id: 'echo-hidden', input: 'CodePulse mobile', expectedOutput: 'CodePulse mobile', hidden: true }] },
  { id: `${prefix}-sum`, title: '[MANUAL-20261211] 02 Sum', description: 'Read two integers on one line and print their sum.', constraints: '-100000 <= a,b <= 100000.', inputFormat: 'a b', outputFormat: 'a+b', runtime: 'PYTHON', referenceSolution: 'a, b = map(int, input().split())\nprint(a + b)', cpuTimeLimitMs: 1000, memoryLimitMb: 128, testCases: [{ id: 'sum-public', input: '2 3', expectedOutput: '5', hidden: false }, { id: 'sum-zero', input: '0 0', expectedOutput: '0', hidden: true }, { id: 'sum-negative', input: '-7 2', expectedOutput: '-5', hidden: true }] },
  { id: `${prefix}-draft`, title: '[MANUAL-20261211] 03 Draft for lecturer', description: 'A draft reserved for manual authoring/verify/publish. Do not use it in the live LAB.', constraints: 'One line.', inputFormat: 'One line.', outputFormat: 'The same line.', runtime: 'PYTHON', referenceSolution: 'print(input())', cpuTimeLimitMs: 1000, memoryLimitMb: 128, testCases: [{ id: 'draft-public', input: 'Draft', expectedOutput: 'Draft', hidden: false }] },
];
const allAssignments = (await api(`${classPath}/assignments`, tokens.lecturer, 'GET', undefined, 200)).data.items;
for (const definition of definitions) {
  let item = allAssignments.find(x => x.id === definition.id);
  if (!item) item = (await api(`${classPath}/assignments`, tokens.lecturer, 'POST', definition, 201)).data.item;
  if (!definition.id.endsWith('-draft') && item.status !== 'PUBLISHED') {
    await api(`${classPath}/assignments/${item.id}/verify`, tokens.lecturer, 'POST', {}, 200);
    item = (await api(`${classPath}/assignments/${item.id}/publish`, tokens.lecturer, 'POST', {}, 200)).data.item;
  }
  manifest.assignments.push({ id: item.id, title: item.title, status: item.status });
  await save();
}
const versions = (await api(`${classPath}/assignment-versions`, tokens.lecturer, 'GET', undefined, 200)).data.items;
const selectedVersions = definitions.slice(0, 2).map(d => versions.filter(v => v.assignmentId === d.id).sort((a, b) => b.version - a.version)[0]);
if (selectedVersions.some(v => !v)) throw new Error('Published assignment version missing.');
const existingLabs = (await api(`${classPath}/labs`, tokens.lecturer, 'GET', undefined, 200)).data.items;
for (const [suffix, label, startAt, endAt, live] of [
  ['live', '01 LIVE web-mobile 10AM', '2026-12-10T00:00:00+07:00', '2026-12-11T18:00:00+07:00', true],
  ['scheduled', '02 SCHEDULED for lecturer', '2026-12-11T09:30:00+07:00', '2026-12-11T12:30:00+07:00', false],
  ['expired', '03 EXPIRED read-only', '2026-12-09T09:00:00+07:00', '2026-12-09T12:00:00+07:00', true],
]) {
  const id = `${prefix}-${suffix}`;
  let lab = existingLabs.find(x => x.id === id);
  if (!lab) lab = (await api(`${classPath}/labs`, tokens.lecturer, 'POST', { id, name: `[MANUAL-20261211] ${label}`, description: 'Dedicated rehearsal data. Keep through 11 Dec 18:00 Asia/Ho_Chi_Minh.', startAt, endAt, assignments: selectedVersions.map(v => ({ assignmentVersionId: v.id, mandatory: true, openAt: startAt, closeAt: endAt })) }, 201)).data.item;
  if (live && lab.status === 'SCHEDULED') lab = (await api(`${classPath}/labs/${id}`, tokens.lecturer, 'PATCH', { status: 'LIVE', expectedStateVersion: lab.stateVersion }, 200)).data.item;
  manifest.labs.push(lab);
  await save();
}
const studentLabs = (await api(`${classPath}/labs`, tokens.student, 'GET', undefined, 200)).data.items;
manifest.studentLabs = studentLabs.filter(x => x.id.startsWith(prefix));
const sessions = (await api('/api/sessions', tokens.coordinator, 'GET', undefined, 200)).data.items;
const sessionId = `${prefix}-session`;
if (!sessions.some(x => x.id === sessionId)) await api('/api/sessions', tokens.coordinator, 'POST', { item: { id: sessionId, courseId: '1', courseTitle: 'Manual rehearsal', title: '[MANUAL-20261211] Web + Mobile 10:00', desc: 'Manual rehearsal in enrolled legacy course 1; separate from CodePulse course 13. No real attendee invitation.', instructor: 'Coordinator User', method: 'online', link: `${base}/course/1`, start: '2026-12-11T03:00:00.000Z', end: '2026-12-11T04:30:00.000Z', status: 'scheduled', requestType: 'new' } }, 201);
manifest.sessionId = sessionId;
manifest.sessionCourseId = '1';
for (const [name, route, role, expected] of [
  ['Student courses', '/api/courses', 'student', 200], ['Student schedule', '/api/sessions', 'student', 200], ['Lecturer submissions', '/api/courses/13/submissions', 'lecturer', 200], ['Coordinator registrations', '/api/registrations', 'coordinator', 200], ['Admin operations', '/api/admin/operations/health', 'admin', 200], ['Missing session requests', '/api/session-requests', 'student', 404], ['Missing assistant service', '/api/assistant/messages', 'student', 404], ['Missing TSSA service', '/api/v1/profiles', 'student', 404],
]) await check(name, route, tokens[role], expected);
if (args.includes('--run-smoke')) {
  const lab = manifest.studentLabs.find(x => x.id === `${prefix}-live`);
  const assignment = lab.assignments.find(x => x.assignmentId === `${prefix}-echo`);
  const workspacePath = `/api/codepulse/workspaces/${assignment.workspaceId}`;
  let workspace = (await api(workspacePath, tokens.student, 'GET', undefined, 200)).data.item;
  const sourceCode = '# MANUAL-20261211 seeded source\nprint(input())';
  workspace = (await api(workspacePath, tokens.student, 'PATCH', { sourceCode, baseRevision: workspace.revision }, 200)).data.item;
  manifest.smoke = { workspaceId: assignment.workspaceId, savedRevision: workspace.revision };
  const run = (await api(`${workspacePath}/execute`, tokens.student, 'POST', { sourceCode, baseRevision: workspace.revision }, 202)).data.item;
  for (let attempt = 0; attempt < 35; attempt++) {
    const result = (await api(`/api/codepulse/executions/${run.id}`, tokens.student, 'GET', undefined, 200)).data.item;
    manifest.smoke.execution = result;
    if (result.state === 'FINISHED') break;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  const submitted = await api(`${workspacePath}/submissions`, tokens.student, 'POST', { sourceCode, assignmentVersionId: assignment.assignmentVersionId, requestKey: `${prefix}-seed-echo-v1` }, [200, 201, 202]);
  manifest.smoke.submission = submitted.data.item;
  for (let attempt = 0; attempt < 45; attempt++) {
    const result = (await api(`/api/codepulse/submissions/${submitted.data.item.id}`, tokens.student, 'GET', undefined, 200)).data.item;
    manifest.smoke.submission = result;
    if (['COMPLETED', 'INTERNAL_ERROR'].includes(result.status) && result.judgment) break;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  const assessments = (await api('/api/codepulse/assessments?classroomId=class-1', tokens.lecturer)).data;
  manifest.assessments = { items: (assessments.items ?? []).filter(x => x.assignmentId?.startsWith(prefix)) };
}
await save();
console.log(JSON.stringify({ base, output, labs: manifest.labs.map(x => ({ id: x.id, status: x.status })), checks: manifest.checks.map(x => ({ name: x.name, result: x.result })), grouping: manifest.grouping, smoke: manifest.smoke ? { workspaceId: manifest.smoke.workspaceId, execution: manifest.smoke.execution?.status, grading: manifest.smoke.submission?.judgment?.verdict } : null }, null, 2));
