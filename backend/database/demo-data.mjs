import { INITIAL_MEMBERSHIPS, INITIAL_SESSIONS, INITIAL_REGISTRATIONS, INITIAL_COURSE_REQUESTS, INITIAL_SUBMISSIONS } from '../data/seeds.mjs';
import { APPROVED_PROBLEM_TYPES } from '../issue-detection.mjs';
import { models } from '../repositories/model.mjs';
// Explicit development data only; the runtime never auto-inserts demo records.
export function demoData() {
  const data = Object.fromEntries(Object.keys(models).map((name) => [name, []]));
  data.memberships = structuredClone(INITIAL_MEMBERSHIPS);
  data.sessions = structuredClone(INITIAL_SESSIONS);
  data.registrations = structuredClone(INITIAL_REGISTRATIONS);
  data.courseRequests = structuredClone(INITIAL_COURSE_REQUESTS);
  data.submissions = structuredClone(INITIAL_SUBMISSIONS);
  data.problemTypes = structuredClone(APPROVED_PROBLEM_TYPES);
  data.terms = [{ id: 'term-2026-1', courseId: '13', name: '2026 Semester 1', startDate: '2026-01-01', endDate: '2027-01-01', resetDate: '2027-01-02', status: 'ACTIVE' }];
  data.classrooms = [{ id: 'class-1', courseId: '13', termId: 'term-2026-1', name: 'CodePulse Demo', status: 'ACTIVE', lecturerEmail: 'lecturer@gmail.com', managerEmails: ['tutor@gmail.com'] }];
  data.assignments = [{ id: 'problem-1', classroomId: 'class-1', title: 'Echo', runtime: 'PYTHON', status: 'PUBLISHED', verificationStatus: 'VERIFIED', referenceSolution: 'print(input())', cpuTimeLimitMs: 1000, memoryLimitMb: 128,
    testCases: [{ id: 'public-1', input: 'Hello', expectedOutput: 'Hello', hidden: false, verified: true }, { id: 'hidden-1', input: 'Hidden', expectedOutput: 'Hidden', hidden: true, verified: true }] }];
  data.assignmentVersions = [{ ...structuredClone(data.assignments[0]), id: 'problem-1-v1', assignmentId: 'problem-1', version: 1, publishedAt: '2026-01-01T00:00:00.000Z' }];
  data.workspaces = [{ id: 'workspace-1', classroomId: 'class-1', termId: 'term-2026-1', assignmentId: 'problem-1', assignmentVersionId: 'problem-1-v1', ownerEmail: 'student@gmail.com', sourceCode: 'print(input())', revision: 0 }];
  return data;
}
