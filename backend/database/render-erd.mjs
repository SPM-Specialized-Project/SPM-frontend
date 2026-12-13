import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { models, foreignKeys, tableName } from '../repositories/model.mjs';

const output = fileURLToPath(new URL('../../docs/database/erd/', import.meta.url));
await mkdir(output, { recursive: true });
const pages = [
  ['01-academic', 'Academic structure and LAB authoring', ['sessions', 'registrations', 'courseRequests', 'memberships', 'terms', 'classrooms', 'assignments', 'assignmentVersions', 'labs']],
  ['02-student-work', 'Student work, execution and grading', ['workspaces', 'submissions', 'codepulseSubmissions', 'studentSubmissions', 'snapshots', 'executions', 'gradingJobs', 'judgments', 'activities', 'practiceWindowAudit', 'resetRecords']],
  ['03-issue-detection', 'AI assessment, evidence and notification receipts', ['problemTypes', 'assessments', 'issueCases', 'caseEvidence', 'caseTests', 'issueGroups', 'groupMembers', 'notificationReads', 'acceptedSubmissions']],
  ['04-operations', 'Operations, retention and authentication sessions', ['alerts', 'auditLogs', 'traces', 'backups', 'backupArtifacts', 'authSessions']],
];
const logical = [
  ['classrooms', 'memberships', 'enrols'], ['labs', 'workspaces', 'opens'],
  ['workspaces', 'snapshots', 'captures'], ['workspaces', 'submissions', 'submits'],
  ['workspaces', 'studentSubmissions', 'legacy ledger'], ['workspaces', 'codepulseSubmissions', 'legacy submit'],
  ['workspaces', 'executions', 'runs'], ['submissions', 'gradingJobs', 'queues'],
  ['submissions', 'judgments', 'graded as'], ['workspaces', 'activities', 'records'],
  ['issueCases', 'notificationReads', 'receipt (or group)'],
  ['issueGroups', 'notificationReads', 'receipt (or case)'],
  ['backups', 'backupArtifacts', 'contains'],
];
const xml = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const importantAttributes = {
  terms: ['courseId', 'name'], classrooms: ['termId', 'name'], assignments: ['title', 'status'],
  assignmentVersions: ['assignmentId', 'version'], labs: ['classroomId', 'name'],
  workspaces: ['ownerEmail', 'revision'], snapshots: ['workspaceId', 'hash'],
  submissions: ['assignmentVersionId', 'status'], codepulseSubmissions: ['assignmentId', 'studentEmail'],
  studentSubmissions: ['assignmentId', 'studentEmail'], executions: ['workspaceId', 'state'],
  activities: ['workspaceId', 'type'], assessments: ['workspaceId', 'state'],
  issueCases: ['studentEmail', 'problemTypeId'], issueGroups: ['classroomId', 'problemTypeId'],
  acceptedSubmissions: ['workspaceId', 'acceptedAt'], authSessions: ['email', 'expiresAt'],
  auditLogs: ['actor', 'action'], alerts: ['workspaceId', 'status'],
};
const relationshipNames = { termId: 'contains', classroomId: 'organizes', assignmentId: 'has version', caseId: 'has', assessmentId: 'produces evidence', problemTypeId: 'classifies', groupId: 'groups', testCases: 'defines tests', assignments: 'contains problems', results: 'produces results', testResults: 'grades tests', references: 'cites', revisions: 'retains revisions', events: 'records events' };
const diagrams = [];
for (const [slug, title, names] of pages) {
  const nodes = [];
  const edges = [];
  const addEntity = (id, fields = []) => {
    nodes.push(`"${id}" [label="${id}", shape=box, penwidth=1.4];`);
    const pk = `${id}_pk`;
    nodes.push(`"${pk}" [label=<<U>${id.includes('_results') || id === 'trace_events' || id === 'evidence_references' || id === 'workspace_revisions' || id === 'assignment_tests' || id === 'version_tests' || id === 'lab_assignments' ? '(parent_id, position)' : 'id'}</U>>, shape=ellipse, fontsize=11];`);
    edges.push(`"${id}" -- "${pk}" [color="#596579"];`);
    for (const field of fields.slice(0, 2)) {
      nodes.push(`"${id}_${field}" [label="${field}", shape=ellipse, fontsize=11];`);
      edges.push(`"${id}" -- "${id}_${field}" [color="#596579"];`);
    }
  };
  let relationship = 0;
  const relate = (parent, child, label, historical = false) => {
    const id = `relationship_${++relationship}`;
    nodes.push(`"${id}" [label="${relationshipNames[label] ?? label}", shape=diamond, fontsize=10, color="${historical ? '#6b7280' : '#111827'}"];`);
    const style = historical ? 'style=dashed, color="#6b7280", ' : '';
    edges.push(`"${parent}" -- "${id}" [${style}taillabel="(0,N)", labeldistance=1.6];`);
    edges.push(`"${id}" -- "${child}" [${style}headlabel="${historical ? '(0,1)' : '(0,1)'}", labeldistance=1.6];`);
  };
  for (const name of names) {
    addEntity(tableName(name), importantAttributes[name] ?? Object.keys(models[name].fields).filter((field) => /Id$|Email$|status|state|name/.test(field)));
    for (const [field, child] of Object.entries(models[name].children)) {
      addEntity(child); relate(tableName(name), child, field);
      // Child rows require a parent (NOT NULL FK).
      edges[edges.length - 1] = edges.at(-1).replace('(0,1)', '(1,1)');
    }
  }
  for (const [from, field, to] of foreignKeys) if (names.includes(from) && names.includes(to)) relate(tableName(to), tableName(from), field);
  for (const [parent, child, label] of logical) if (names.includes(parent) && names.includes(child)) relate(tableName(parent), tableName(child), label, true);
  const dot = `graph erd { graph [label="SPM | ${title}\\nChen: rectangle = entity; ellipse = attribute; underlined = PK; diamond = relationship\\nSolid: SQL foreign key. Dashed: logical/history context; no SQL FK.", labelloc=t, fontsize=18, fontname="Arial", ranksep=0.8, nodesep=0.45, overlap=false, splines=polyline, bgcolor=white]; node [fontname="Arial", fontsize=13, margin="0.14,0.09", color="#111827"]; edge [fontname="Arial", fontsize=10, dir=none]; ${nodes.join('\n')} ${edges.join('\n')} }`;
  const file = path.join(output, `${slug}.dot`);
  await writeFile(file, dot);
  for (const format of ['svg', 'png', 'json']) {
    const result = spawnSync(process.env.GRAPHVIZ_DOT || 'dot', [`-T${format}`, file, '-o', path.join(output, `${slug}.${format}`)], { encoding: 'utf8' });
    if (result.status !== 0) throw new Error(result.stderr || 'Install Graphviz and set GRAPHVIZ_DOT if dot is not on PATH.');
  }
  const graph = JSON.parse(await readFile(path.join(output, `${slug}.json`), 'utf8'));
  await unlink(path.join(output, `${slug}.json`));
  const [, , width, height] = graph.bb.split(',').map(Number);
  const cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];
  for (const node of graph.objects) {
    const [x, y] = node.pos.split(',').map(Number);
    const w = Number(node.width) * 72, h = Number(node.height) * 72;
    const shape = node.shape === 'ellipse' ? 'ellipse' : node.shape === 'diamond' ? 'rhombus' : 'rectangle';
    const label = node.name.endsWith('_pk') ? `<u>${node.label.replace(/<[^>]+>/g, '')}</u>` : node.label;
    cells.push(`<mxCell id="n${node._gvid}" value="${xml(label)}" style="shape=${shape};whiteSpace=wrap;html=1;fillColor=#ffffff;strokeColor=#111827;fontFamily=Arial;fontSize=12;" vertex="1" parent="1"><mxGeometry x="${x-w/2}" y="${height-y-h/2+60}" width="${w}" height="${h}" as="geometry"/></mxCell>`);
  }
  for (const [index, edge] of (graph.edges ?? []).entries()) cells.push(`<mxCell id="e${index}" value="${xml([edge.taillabel, edge.headlabel].filter(Boolean).join(' : '))}" style="endArrow=none;startArrow=none;html=1;dashed=${edge.style === 'dashed' ? 1 : 0};" edge="1" source="n${edge.tail}" target="n${edge.head}" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell>`);
  cells.push(`<mxCell id="title" value="${xml(title)}" style="text;html=1;fontSize=18;fontStyle=1;" vertex="1" parent="1"><mxGeometry x="20" y="0" width="${width-40}" height="50" as="geometry"/></mxCell>`);
  diagrams.push(`<diagram name="${xml(title)}"><mxGraphModel pageWidth="${Math.ceil(width+40)}" pageHeight="${Math.ceil(height+100)}"><root>${cells.join('')}</root></mxGraphModel></diagram>`);
}
await writeFile(path.join(output, 'spm-chen.drawio'), `<mxfile host="app.diagrams.net">${diagrams.join('')}</mxfile>`);
console.log('Rendered four Chen ERD sheets and editable Draw.io source.');
