import { readFile, writeFile } from 'node:fs/promises';
const args = process.argv.slice(2);
const index = args.indexOf('--base-url');
const base = (args[index + 1] ?? '').replace(/\/$/, '');
if (index < 0 || !base.startsWith('https://')) throw new Error('Pass --base-url with the current HTTPS staging host.');
const target = 'docs/qa/2026-12-11/data/readiness.json';
async function request(route, token, body) {
  const res = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) });
  const data = await res.json(); return { status: res.status, data };
}
const report = { checkedAt: new Date().toISOString(), baseUrl: base, endpoints: [], users: [], limitations: [] };
for (const route of ['/api/health', '/git/api/v1/version', '/observation/grafana/api/health']) {
  const r = await request(route); report.endpoints.push({ route, status: r.status, body: r.data });
}
const tokens = {};
for (const [name, password] of [['student', 'student123'], ['lecturer', 'lecturer123'], ['tutor', 'tutor123'], ['admin', 'admin123'], ['coordinator', 'coordinator123'], ['student2', 'student2123']]) {
  const r = await request('/api/auth/login', null, { email: `${name}@gmail.com`, password });
  tokens[name] = r.data.accessToken;
  report.users.push({ name, loginHttpStatus: r.status, role: r.data.user?.role });
}
for (const name of ['student', 'lecturer', 'tutor']) {
  const r = await request('/api/classrooms/13/memberships', tokens[name]);
  report.endpoints.push({ actor: name, route: '/api/classrooms/13/memberships', status: r.status, count: r.data.items?.length, code: r.data.code ?? null });
}
const labs = await request('/api/codepulse/classrooms/class-1/labs', tokens.student);
report.labs = labs.data.items?.filter(x => x.id.startsWith('manual-20261211')).map(x => ({ id: x.id, status: x.status, startAt: x.startAt, endAt: x.endAt, assignments: x.assignments.map(a => ({ id: a.id, title: a.title, workspaceId: a.workspaceId, practiceAccess: a.practiceAccess })) }));
const sessions = await request('/api/sessions', tokens.student);
report.studentSchedule = sessions.data.items?.filter(x => x.id === 'manual-20261211-session');
const assessments = await request('/api/codepulse/assessments?classroomId=class-1', tokens.lecturer);
report.assessments = assessments.data.items?.filter(x => x.assignmentId?.startsWith('manual-20261211')).map(x => ({ id: x.id, state: x.state, milestone: x.milestone, resultCode: x.resultCode, provider: x.provider, model: x.model, evaluatedAt: x.evaluatedAt }));
const manifest = JSON.parse(await readFile('docs/qa/2026-12-11/data/manifest.json', 'utf8'));
if (manifest.smoke?.submission?.id) {
  const r = await request(`/api/codepulse/submissions/${manifest.smoke.submission.id}`, tokens.student);
  report.submission = { httpStatus: r.status, id: r.data.item?.id, status: r.data.item?.status, judgment: r.data.item?.judgment };
}
report.limitations.push('Second student has no ACTIVE membership/provisioned catalog entry; grouping requires separate preparation.', 'Native spoken STT and iOS remain unverified.', 'Login sessions expire after 8 hours; log in again tomorrow before the rehearsal.');
await writeFile(target, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
