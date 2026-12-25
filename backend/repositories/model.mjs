// Persistence contract. Scalars used for joins/filtering are SQL columns; variable
// runner/provider payloads remain JSONB attributes on individual entity rows.
const scope = { courseId: 'text', termId: 'text', classroomId: 'text' };
const work = { ...scope, labId: 'text', labAssignmentId: 'text', assignmentId: 'text', assignmentVersionId: 'text', workspaceId: 'text', studentEmail: 'text' };
const lifecycle = { status: 'text', createdAt: 'text', updatedAt: 'text' };
const define = (file, fields = {}, children = {}) => ({ file, fields, children });
export const models = {
  sessions: define('sessions.json', { courseId: 'text', ownerEmail: 'text', status: 'text' }),
  registrations: define('registrations.json', { courseId: 'text', ownerEmail: 'text', status: 'text' }),
  courseRequests: define('course-requests.json', { ownerEmail: 'text', status: 'text' }),
  memberships: define('codepulse-memberships.json', { classroomId: 'text', studentEmail: 'text', studentId: 'text', ...lifecycle }),
  terms: define('codepulse-terms.json', { ...scope, name: 'text', ...lifecycle }),
  classrooms: define('codepulse-classrooms.json', { ...scope, lecturerEmail: 'text', name: 'text', ...lifecycle }),
  assignments: define('codepulse-assignments.json', { classroomId: 'text', title: 'text', runtime: 'text', ...lifecycle }, { testCases: 'assignment_tests' }),
  assignmentVersions: define('codepulse-assignment-versions.json', { classroomId: 'text', assignmentId: 'text', version: 'integer', title: 'text', ...lifecycle }, { testCases: 'version_tests' }),
  labs: define('codepulse-labs.json', { ...scope, name: 'text', ...lifecycle }, { assignments: 'lab_assignments' }),
  workspaces: define('codepulse-workspaces.json', { ...work, ownerEmail: 'text', sourceCode: 'text', revision: 'integer', ...lifecycle }, { revisions: 'workspace_revisions' }),
  submissions: define('submissions.json', { ...work, kind: 'text', acceptedAt: 'text', ...lifecycle }),
  codepulseSubmissions: define('codepulse-submissions.json', { ...work, ...lifecycle }),
  studentSubmissions: define(null, { ...work, ...lifecycle }),
  snapshots: define('codepulse-snapshots.json', { ...work, sourceCode: 'text', hash: 'text', revision: 'integer', createdAt: 'text' }),
  executions: define('codepulse-executions.json', { ...work, state: 'text', status: 'text', createdAt: 'text' }, { results: 'execution_results' }),
  gradingJobs: define('codepulse-grading-jobs.json', { submissionId: 'text', state: 'text', currentJudgmentId: 'text', ...lifecycle }),
  judgments: define('codepulse-judgments.json', { submissionId: 'text', assignmentVersionId: 'text', status: 'text', verdict: 'text', score: 'double precision' }, { testResults: 'judgment_results' }),
  activities: define('codepulse-activities.json', { ...work, ownerEmail: 'text', type: 'text', occurredAt: 'text' }),
  practiceWindowAudit: define('codepulse-practice-window-audit.json', { ...work, createdAt: 'text' }),
  resetRecords: define('codepulse-reset-records.json', { termId: 'text', ...lifecycle }),
  alerts: define('codepulse-alerts.json', { ...work, ruleType: 'text', ...lifecycle }),
  auditLogs: define('codepulse-audit-logs.json', { actor: 'text', action: 'text', timestamp: 'text' }),
  traces: define('codepulse-traces.json', { requestId: 'text', startedAt: 'text' }, { events: 'trace_events' }),
  backups: define('codepulse-backups.json', { termId: 'text', filename: 'text', sha256Hash: 'text', ...lifecycle }),
  backupArtifacts: define(null, { filename: 'text', content: 'text' }),
  authSessions: define('codepulse-auth-sessions.json', { email: 'text', expiresAt: 'double precision' }),
  assessments: define(null, { ...work, snapshotId: 'text', executionId: 'text', submissionId: 'text', eventSequence: 'integer', state: 'text', createdAt: 'text' }),
  issueCases: define(null, { ...work, problemTypeId: 'text', ...lifecycle }),
  caseEvidence: define(null, { caseId: 'text', assessmentId: 'text', snapshotId: 'text', ...lifecycle }, { references: 'evidence_references' }),
  problemTypes: define(null, { name: 'text' }),
  caseTests: define(null, { caseId: 'text', testCaseId: 'text' }),
  notificationReads: define(null, { caseId: 'text', recipientEmail: 'text', readAt: 'text' }),
  issueGroups: define(null, { ...work, problemTypeId: 'text', createdAt: 'text', updatedAt: 'text' }),
  groupMembers: define(null, { groupId: 'text', caseId: 'text', detachedAt: 'text' }),
  acceptedSubmissions: define(null, { ...work, acceptedAt: 'text' }),
};

export const issueCollections = ['assessments', 'issueCases', 'caseEvidence', 'problemTypes', 'caseTests', 'notificationReads', 'issueGroups', 'groupMembers', 'acceptedSubmissions'];
export const tableName = (name) => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
export const keyOf = (name, record) => {
  const key = record.id ?? (name === 'traces' ? record.requestId
    : name === 'notificationReads' ? JSON.stringify([record.caseId, record.recipientEmail]) : null);
  if (key == null || key === '') throw new Error(`Missing identity in ${name}`);
  return String(key);
};

// History keeps original context IDs after term reset; those are indexed values,
// not FKs to deletable workspaces/labs. Only lifecycle-independent links use FKs.
export const foreignKeys = [
  ['classrooms', 'termId', 'terms'],
  ['assignments', 'classroomId', 'classrooms'],
  ['assignmentVersions', 'assignmentId', 'assignments'],
  ['labs', 'classroomId', 'classrooms'],
  ['caseEvidence', 'caseId', 'issueCases'],
  ['caseEvidence', 'assessmentId', 'assessments'],
  ['caseTests', 'caseId', 'issueCases'],
  ['issueCases', 'problemTypeId', 'problemTypes'],
  ['issueGroups', 'problemTypeId', 'problemTypes'],
  ['groupMembers', 'groupId', 'issueGroups'],
  ['groupMembers', 'caseId', 'issueCases'],
];
