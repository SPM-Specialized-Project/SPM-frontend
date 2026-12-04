import { useAuthStore } from '@/stores/auth.store';

import { apiClient, request } from './api-client';
import { ISSUE_NOTIFICATION_READ_EVENT } from './issue-notification-events';

export type CodePulseClassroom = {
  id: string;
  courseId: string;
  termId: string;
  term: CodePulseTerm;
  name: string;
  description: string;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  lecturerEmail: string;
};

export type CodePulseTerm = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  resetDate: string;
  status: 'DRAFT' | 'ACTIVE' | 'ENDED' | 'RESETTING' | 'RESETDONE' | 'ARCHIVED';
};

export type CodePulseResetRecord = {
  id: string;
  termId: string;
  status: 'COMPLETE' | 'INCOMPLETE';
  executedAt: string;
  completedAt?: string;
  executedBy: string;
  affectedRowCounts: Record<string, number>;
  reconciliation: Record<string, boolean>;
  errors: string[];
  immutable: true;
  acknowledgements?: Array<{ acknowledgedAt: string; acknowledgedBy: string }>;
};

export type CodePulseWorkspace = {
  id: string;
  classroomId: string;
  termId?: string;
  labId?: string;
  labAssignmentId?: string;
  assignmentVersionId?: string;
  assignmentId?: string;
  ownerEmail: string;
  sourceCode: string;
  revision: number;
  executionResult: CodePulseExecutionResult | null;
  problem?: CodePulseWorkspaceProblem;
  updatedAt?: string;
};

export type CodePulseLiveWorkspace = {
  workspaceId: string;
  studentEmail: string;
  studentName: string;
  problemTitle: string;
  connected: boolean;
};

export type CodePulseLiveDraftEvent = {
  type: 'draft' | 'disconnected' | 'ended' | 'transport-error';
  draft?: { sourceCode: string; revision: number; updatedAt: string };
  reason?: string;
};

export type RevisionConflictDetails = {
  conflict: boolean;
  currentRevision: number;
  serverSourceCode: string;
  serverUpdatedAt?: string;
  workspaceId: string;
};

export type CodePulseSnapshot = {
  id: string;
  workspaceId: string;
  classroomId: string;
  assignmentId?: string;
  assignmentVersionId?: string | null;
  studentEmail: string;
  sourceCode: string;
  hash: string;
  revision: number;
  trigger: 'SAVE' | 'RUN' | 'SUBMIT' | 'MANUAL';
  createdAt: string;
};

export type CodePulseRuntime = 'PYTHON' | 'CPP';
export type CodePulseAssignmentStatus = 'DRAFT' | 'PUBLISHED';
export type CodePulseVerificationStatus = 'UNVERIFIED' | 'VERIFIED';
export type CodePulseTestCase = {
  id: string;
  input: string;
  expectedOutput: string;
  hidden: boolean;
  verified: boolean;
  weight: number;
};

export type CodePulseComparator = {
  normalizeLineEndings: boolean;
  trimTrailingNewline: boolean;
};

export type CodePulseAssignment = {
  id: string;
  classroomId: string;
  title: string;
  description: string;
  constraints: string;
  inputFormat: string;
  outputFormat: string;
  cpuTimeLimitMs: number | null;
  memoryLimitMb: number | null;
  runtime: CodePulseRuntime | '';
  referenceSolution: string;
  comparator: CodePulseComparator;
  verificationStatus: CodePulseVerificationStatus;
  verifiedAt: string | null;
  verifiedBy: string | null;
  status: CodePulseAssignmentStatus;
  testCases: CodePulseTestCase[];
  rawRunnerTrace?: string;
};

export type CodePulseAssignmentInput = Omit<
  CodePulseAssignment,
  | 'id'
  | 'classroomId'
  | 'status'
  | 'verificationStatus'
  | 'verifiedAt'
  | 'verifiedBy'
> & { id?: string };

export type CodePulseExecutionResult = {
  id: string;
  status:
    | 'QUEUED'
    | 'RUNNING'
    | 'SUCCESS'
    | 'COMPILE_ERROR'
    | 'RUNTIME_ERROR'
    | 'TIME_LIMIT_EXCEEDED'
    | 'MEMORY_LIMIT_EXCEEDED'
    | 'OUTPUT_LIMIT_EXCEEDED'
    | 'INTERNAL_ERROR';
  state: 'QUEUED' | 'RUNNING' | 'FINISHED';
  mode: 'STDIN' | 'PUBLIC_TESTS';
  assignmentId: string;
  assignmentVersionId: string;
  runtime: CodePulseRuntime;
  sourceHash: string;
  sourceCode: string;
  limits: {
    cpuTimeLimitMs: number;
    wallTimeLimitMs: number;
    memoryLimitMb: number;
  };
  ownerEmail: string;
  outputTruncated?: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  runtimeMs: number;
  memoryUsageKb?: number | null;
  executedAt: string;
  passedCount?: number;
  totalCount?: number;
  results?: CodePulseRunResult[];
};

export type CodePulseWorkspaceHint = {
  id: string;
  title: string;
  revealed: boolean;
  content?: string;
};

export type CodePulseWorkspaceProblem = {
  id: string;
  assignmentId: string;
  assignmentVersionId: string;
  title: string;
  description: string;
  version: number;
  language: string;
  hints: CodePulseWorkspaceHint[];
};

export type CodePulseWorkspaceSubmissionStatus =
  | 'PENDING'
  | 'JUDGING'
  | 'COMPLETED'
  | 'INTERNAL_ERROR';

export type CodePulsePublicTestResult = {
  testCaseId: string;
  verdict: string;
  passed: boolean;
  weight: number;
  earnedWeight: number;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  stderr: string;
  runtimeMs: number;
  memoryUsageKb: number | null;
  outputTruncated: boolean;
};

export type CodePulseStudentJudgment = {
  id: string;
  submissionId: string;
  attempt: number;
  status: 'JUDGING' | 'COMPLETED' | 'INTERNAL_ERROR';
  verdict: string | null;
  earnedWeight: number | null;
  maxWeight: number | null;
  score: number | null;
  passedCount: number;
  failedCount: number;
  totalCount: number;
  assignmentVersionId: string;
  createdAt: string;
  startedAt: string;
  completedAt: string | null;
  publicTests: CodePulsePublicTestResult[];
  hiddenTests: {
    passedCount: number;
    totalCount: number;
    earnedWeight: number;
    maxWeight: number;
  };
};

export type CodePulseLecturerTestResult = CodePulsePublicTestResult & {
  id: string;
  judgmentId: string;
  testCaseIndex: number;
  hidden: boolean;
  exitCode: number | null;
};

export type CodePulseLecturerJudgment = Omit<
  CodePulseStudentJudgment,
  'publicTests' | 'hiddenTests'
> & {
  testResults: CodePulseLecturerTestResult[];
  internalError: string | null;
};

export type CodePulseStudentProgress = {
  studentId: string;
  studentName: string;
  studentEmail: string;
  avatar: string | null;
  status: string;
  activeProblem: {
    assignmentId: string;
    title: string;
    labId: string | null;
    labTitle: string | null;
  } | null;
  milestone: 'NOT_STARTED' | 'SAVED' | 'RUNNING' | 'EXECUTED' | 'SUBMITTED';
  testProgress: {
    passedCount: number;
    totalCount: number;
    passRatio: number;
    lastExecutedAt: string | null;
  };
  activeAlert: {
    id: string;
    ruleType: string;
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    message: string;
    createdAt: string;
    consecutiveFailures: number | null;
  } | null;
  activeIssueCase: {
    id: string;
    problemType: string;
    createdAt: string;
  } | null;
  aiStatus: 'NO_ISSUES' | 'UNEVALUATED' | 'AI_ERROR' | 'ACTIVE_ALERT';
  lastActivityAt: string | null;
  idleMinutes: number | null;
  isStale: boolean;
  isConnected: boolean;
  practiceMode: 'IN_LAB' | 'HOMEWORK' | 'OUTSIDE';
};

export type CodePulseDashboardSummary = {
  totalStudents: number;
  activeCount: number;
  staleCount: number;
  alertCount: number;
  submittedCount: number;
  lastRefreshedAt: string;
};

export type CodePulseRealtimeDashboardResponse = {
  classroom: CodePulseClassroom;
  students: CodePulseStudentProgress[];
  summary: CodePulseDashboardSummary;
};

export type CodePulseWorkspaceSubmission = {
  id: string;
  workspaceId: string;
  classroomId: string;
  labId: string;
  labAssignmentId: string;
  assignmentId: string;
  assignmentVersionId: string;
  assignmentVersion: {
    id: string;
    assignmentId: string;
    version: number;
    title: string;
    language: string;
  };
  student: {
    id: string;
    membershipId: string;
    name: string;
    email: string;
  };
  sourceCode: string;
  acceptedAt: string;
  status: CodePulseWorkspaceSubmissionStatus;
  gradingAttempts: Array<{
    judgmentId: string;
    attempt: number;
    status: string;
    verdict: string | null;
    completedAt: string;
  }>;
  judgment: CodePulseStudentJudgment | CodePulseLecturerJudgment | null;
};

export type CodePulseProblem = {
  id: string;
  classroomId: string;
  title: string;
  testCases: Array<{
    id: string;
    input: string;
    expectedOutput: string;
    hidden: boolean;
  }>;
  rawRunnerTrace?: string;
};

export type CodePulseAssignmentVersion = {
  id: string;
  assignmentId: string;
  classroomId: string;
  version: number;
  title: string;
  description?: string;
  language?: string;
  status: 'PUBLISHED';
  publishedAt: string;
  testCases?: CodePulseTestCase[];
  comparator?: CodePulseComparator;
  giteaBranch?: string | null;
  usedAt?: string | null;
};

export type CodePulseLabStatus =
  | 'SCHEDULED'
  | 'LIVE'
  | 'PAUSED'
  | 'ENDED'
  | 'CANCELLED';

export type CodePulseLabAssignment = {
  id: string;
  assignmentId: string;
  assignmentVersionId: string;
  version: number;
  title: string;
  description?: string;
  language?: string;
  order: number;
  mandatory: boolean;
  openAt: string;
  closeAt: string;
  open_at?: string;
  close_at?: string;
  practiceWindowStatus: 'OPEN' | 'CLOSED';
  practiceWindowVersion: number;
  practiceStartAt: string;
  practiceEndAt: string;
  manualCloseAt?: string | null;
  manualCloseBy?: string | null;
  lastReopenedAt?: string | null;
  lastReopenedBy?: string | null;
  practiceAccess?: 'OPEN' | 'CLOSED';
  practiceAccessReason?:
    | 'NOT_OPEN_YET'
    | 'MANUALLY_CLOSED'
    | 'EXPIRED'
    | 'TERM_INACTIVE'
    | 'CLASSROOM_ARCHIVED'
    | 'INVALID_WINDOW'
    | null;
  serverTime?: string;
  activityContext?: 'IN_LAB' | 'OUTSIDE_LAB' | null;
  workspaceId?: string;
  hintCount?: number;
};

export type CodePulseLab = {
  id: string;
  classroomId: string;
  name: string;
  description: string;
  startAt: string;
  endAt: string;
  status: CodePulseLabStatus;
  stateVersion: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  assignments: CodePulseLabAssignment[];
};

export type CreateCodePulseLabInput = {
  name: string;
  description: string;
  startAt: string;
  endAt: string;
  assignments: Array<{
    assignmentVersionId: string;
    mandatory: boolean;
    openAt: string;
    closeAt: string;
    open_at?: string;
    close_at?: string;
  }>;
};

export type CodePulsePracticeWindowPatch = {
  status?: 'OPEN' | 'CLOSED';
  openNow?: boolean;
  openAt?: string;
  closeAt?: string;
  expectedVersion: number;
};

export type CodePulsePracticeWindowAudit = {
  id: string;
  action: 'CREATE' | 'UPDATE' | 'CLOSE' | 'REOPEN';
  classroomId: string;
  labId: string;
  labAssignmentId: string;
  actorEmail: string;
  actorRole: string;
  occurredAt: string;
  before: { openAt: string; closeAt: string; status: 'OPEN' | 'CLOSED' } | null;
  after: { openAt: string; closeAt: string; status: 'OPEN' | 'CLOSED' };
};

export type CodePulseLabSubmission = CodePulseSubmission & {
  id: string;
  classroomId: string;
  termId: string;
  labId: string;
  labAssignmentId: string;
  assignmentId: string;
  assignmentVersionId: string;
  ownerEmail: string;
  acceptedAt: string;
  receivedAt: string;
  activityContext: 'IN_LAB' | 'OUTSIDE_LAB';
  status: 'GRADED';
  passedCount: number;
  totalCount: number;
  score: number;
  aiAnalysis: {
    status: 'QUEUED' | 'COMPLETED' | 'FAILED';
    queuedAt: string;
    outsideLabSupported: boolean;
  };
  notification: {
    type: 'SUBMISSION_RECEIVED';
    status: 'QUEUED';
    queuedAt: string;
  };
};

export type CodePulseRunResult = {
  testCaseId: string;
  input: string;
  expectedOutput: string | null;
  actualOutput: string;
  stderr: string;
  status:
    | 'PASSED'
    | 'WRONG_ANSWER'
    | 'RUNTIME_ERROR'
    | 'TIMEOUT'
    | 'OUTPUT_LIMIT'
    | 'COMPILE_ERROR'
    | 'SUCCESS'
    | 'TIME_LIMIT_EXCEEDED'
    | 'MEMORY_LIMIT_EXCEEDED'
    | 'OUTPUT_LIMIT_EXCEEDED'
    | 'INTERNAL_ERROR';
  passed: boolean;
  durationMs: number | null;
  memoryUsageKb?: number | null;
  outputTruncated?: boolean;
};

export type CodePulseRunSummary = {
  assignmentId: string;
  assignmentVersionId: string;
  status?: CodePulseExecutionResult['status'];
  mode?: 'STDIN' | 'PUBLIC_TESTS';
  runtime: CodePulseRuntime;
  results: CodePulseRunResult[];
  passedCount: number;
  totalCount: number;
};

export type CodePulseSubmission = {
  id: string;
  assignmentId: string;
  assignmentVersionId: string;
  version: number;
  submittedAt: string;
  passedCount: number;
  totalCount: number;
  earnedWeight: number;
  totalWeight: number;
  score: number;
  commitSha: string | null;
  sourceCode: string;
  results: Array<
    Partial<CodePulseRunResult> & {
      testCaseId: string;
      weight: number;
      status: CodePulseRunResult['status'];
      passed: boolean;
      durationMs: number | null;
    }
  >;
};

export type CodePulseVersionHistory = {
  item: CodePulseAssignmentVersion;
  submissions: Array<CodePulseSubmission & { studentEmail: string | null }>;
  executions?: CodePulseExecutionResult[];
};

export type CodePulseAssessmentState =
  | 'PENDING'
  | 'EVALUATING'
  | 'EVALUATED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'FAILED';

export type CodePulseAssessment = {
  id: string;
  eventId: string;
  eventSequence: number;
  missingEventSequence?: number;
  classroomId: string;
  workspaceId: string;
  studentEmail: string;
  assignmentId: string;
  assignmentVersionId: string | null;
  snapshotId: string | null;
  executionId: string | null;
  submissionId: string | null;
  milestone: 'SAVE' | 'RUN' | 'SUBMIT';
  provider?: string | null;
  model?: string | null;
  state: CodePulseAssessmentState;
  inputCoverage: { snapshot: boolean; problemVersion: boolean; executionContext: boolean };
  resultCode?: string | null;
  findingCount?: number;
  createdAt: string;
  updatedAt: string;
  evaluatedAt?: string;
};

export type CodePulseCaseEvidence = {
  id: string;
  caseId: string;
  assessmentId: string;
  snapshotId: string;
  executionId: string | null;
  submissionId: string | null;
  rationale: string;
  references: Array<
    | { kind: 'CODE'; snapshotId: string; lineStart: number; lineEnd: number; excerpt: string }
    | { kind: 'TEST'; executionId: string; testCaseId: string; status: string; traceExcerpt?: string }
    | { kind: 'EVENT'; eventId: string }
  >;
  createdAt: string;
};

export type CodePulseIssueCase = {
  id: string;
  classroomId: string;
  workspaceId: string;
  studentEmail: string;
  studentName?: string;
  studentId?: string | null;
  joinedAt?: string;
  membershipId?: string;
  isNew?: boolean;
  assignmentId: string;
  assignmentVersionId: string | null;
  problemTypeId: string;
  problemType: { id: string; name: string; description?: string };
  episodeNumber: number;
  status: 'ACTIVE' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  updatedAt: string;
  evidence: CodePulseCaseEvidence[];
  relatedTestCaseIds: string[];
  reviewHistory?: Array<{ status: 'RESOLVED' | 'DISMISSED'; actor: string | null; createdAt: string; reason?: string }>;
};

type InspectionCode = {
  id: string;
  revision: number | null;
  assignmentVersionId: string | null;
  createdAt: string | null;
  sourceCode: string;
};

export type InspectionTest = { testCaseId: string; status: string; passed: boolean; trace: string | null };

export type CodePulseInspection = {
  issue: CodePulseIssueCase | null;
  studentEmail: string;
  problem: { id: string | null; title: string | null; versionId: string | null; version: number | null };
  alertSnapshot: InspectionCode | null;
  currentCode: InspectionCode | null;
  timeline: Array<{
    id: string;
    kind: 'SNAPSHOT' | 'RUN' | 'SUBMIT';
    createdAt: string;
    snapshot: Omit<InspectionCode, 'sourceCode'> | null;
    executionId: string | null;
    submissionId: string | null;
    status: string | null;
  }>;
  selectedEvent: {
    id: string;
    snapshot: InspectionCode | null;
    eventCode: InspectionCode | null;
    executionId: string | null;
    submissionId: string | null;
    compilerTrace: string | null;
    submissionVerdict: string | null;
    runTests: InspectionTest[];
    submissionTests: InspectionTest[];
  } | null;
  hintHistory: Array<{ id: string; createdAt: string }>;
};

export type CodePulseIssueNotification = {
  id: string;
  notificationType?: 'CASE' | 'GROUP';
  memberCount?: number;
  classroomId: string;
  problemTypeId: string;
  status: 'ACTIVE' | 'RESOLVED' | 'DISMISSED';
  updatedAt: string;
  isRead: boolean;
  studentName: string;
  studentId: string | null;
  problemName: string;
  failureStatus: string | null;
  hiddenTestSummary: { passed: number; total: number } | null;
};

export type CodePulseIssueGroup = {
  id: string;
  classroomId: string;
  assignmentId: string;
  problemTypeId: string;
  problemType: { id: string; name: string; description?: string };
  createdAt: string;
  updatedAt: string;
  members: CodePulseIssueCase[];
};

export type CodePulseIssueGroupSummary = Pick<
  CodePulseIssueGroup,
  'id' | 'classroomId' | 'assignmentId' | 'problemTypeId' | 'createdAt' | 'updatedAt'
>;

function subscribeUpdates(url: string, onUpdate: () => void, signal: AbortSignal) {
  const token = useAuthStore.getState().token;
  let retryDelay = 1_000;
  void (async () => {
    while (!signal.aborted) {
      try {
        const response = await fetch(url, {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal,
        });
        if (response.status === 401 || response.status === 403) return;
        if (!response.ok || !response.body) throw new Error('Không thể kết nối thông báo.');
        retryDelay = 1_000;
        onUpdate();
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? '';
          if (frames.some((frame) => frame.split(/\r?\n/).some((line) => line.startsWith('data:')))) onUpdate();
        }
        if (signal.aborted) return;
        throw new Error('Kết nối thông báo đã đóng.');
      } catch {
        if (signal.aborted) return;
        await new Promise((resolve) => window.setTimeout(resolve, retryDelay));
        retryDelay = Math.min(retryDelay * 2, 15_000);
      }
    }
  })();
}

export const codePulseApi = {
  listTerms: (courseId = '13') =>
    request(() =>
      apiClient.get<{ items: CodePulseTerm[] }>('/codepulse/terms', {
        params: { courseId },
      }),
    ),
  createTerm: (item: Omit<CodePulseTerm, 'id' | 'status'>) =>
    request(() =>
      apiClient.post<{ item: CodePulseTerm }>('/codepulse/terms', item),
    ),
  updateTerm: (id: string, patch: Partial<CodePulseTerm>) =>
    request(() =>
      apiClient.patch<{ item: CodePulseTerm }>(
        `/codepulse/terms/${encodeURIComponent(id)}`,
        { patch },
      ),
    ),
  deleteTerm: (id: string) =>
    request(() =>
      apiClient.delete<{ deleted: boolean }>(
        `/codepulse/terms/${encodeURIComponent(id)}`,
      ),
    ),
  startTermReset: (id: string) =>
    request(() =>
      apiClient.post<{ item: CodePulseTerm }>(
        `/codepulse/terms/${encodeURIComponent(id)}/reset/start`,
      ),
    ),
  executeTermReset: (id: string) =>
    request(() =>
      apiClient.post<{ item: CodePulseTerm; resetRecord: CodePulseResetRecord }>(
        `/codepulse/terms/${encodeURIComponent(id)}/reset/execute`,
      ),
    ),
  listResetRecords: (id: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseResetRecord[] }>(
        `/codepulse/terms/${encodeURIComponent(id)}/reset-records`,
      ),
    ),
  acknowledgeReset: (termId: string, resetRecordId: string) =>
    request(() =>
      apiClient.post<{ item: CodePulseResetRecord }>(
        `/codepulse/terms/${encodeURIComponent(termId)}/reset-records/${encodeURIComponent(resetRecordId)}/acknowledge`,
      ),
    ),
  listClassrooms: (courseId = '13') =>
    request(() =>
      apiClient.get<{ items: CodePulseClassroom[] }>('/codepulse/classrooms', {
        params: { courseId },
      }),
    ),
  createClassroom: (item: {
    name: string;
    description: string;
    termId: string;
    courseId: string;
    lecturerEmail?: string;
  }) =>
    request(() =>
      apiClient.post<{ item: CodePulseClassroom }>(
        '/codepulse/classrooms',
        item,
      ),
    ),
  updateClassroom: (
    id: string,
    patch: Partial<
      Pick<
        CodePulseClassroom,
        'name' | 'description' | 'termId' | 'status' | 'lecturerEmail'
      >
    >,
  ) =>
    request(() =>
      apiClient.patch<{ item: CodePulseClassroom }>(
        `/codepulse/classrooms/${encodeURIComponent(id)}`,
        { patch },
      ),
    ),
  deleteClassroom: (id: string) =>
    request(() =>
      apiClient.delete<{ deleted: boolean }>(
        `/codepulse/classrooms/${encodeURIComponent(id)}`,
      ),
    ),
  getClassroom: (id: string) =>
    request(() =>
      apiClient.get<{ item: CodePulseClassroom }>(
        `/codepulse/classrooms/${encodeURIComponent(id)}`,
      ),
    ),
  getDashboard: (id: string) =>
    request(() =>
      apiClient.get<{ classroom: CodePulseClassroom; activeMembers: number }>(
        `/codepulse/classrooms/${encodeURIComponent(id)}/dashboard`,
      ),
    ),
  getRealtimeDashboard: (
    classroomId: string,
    params?: { labId?: string; problemId?: string },
  ) =>
    request(() => {
      const query = new URLSearchParams();
      if (params?.labId) query.set('labId', params.labId);
      if (params?.problemId) query.set('problemId', params.problemId);
      const qs = query.toString();
      return apiClient.get<CodePulseRealtimeDashboardResponse>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/realtime-dashboard${qs ? `?${qs}` : ''}`,
      );
    }),
  listLiveWorkspaces: (classroomId: string, labId: string) =>
    request(() => apiClient.get<{ items: CodePulseLiveWorkspace[]; live: boolean }>(
      `/codepulse/classrooms/${encodeURIComponent(classroomId)}/labs/${encodeURIComponent(labId)}/live-workspaces`,
    )),
  listAssessments: (classroomId: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseAssessment[] }>('/codepulse/assessments', {
        params: { classroomId },
      }),
    ),
  subscribeIssueUpdates(classroomId: string, onUpdate: () => void, signal: AbortSignal) {
    const url = apiClient.getUri({
      url: '/codepulse/issue-events',
      params: { classroomId },
    });
    subscribeUpdates(url, onUpdate, signal);
  },
  listIssueNotifications: () =>
    request(() => apiClient.get<{ items: CodePulseIssueNotification[] }>('/codepulse/issue-notifications')),
  markIssueNotificationRead: async (id: string, visibleMemberIds?: string[]) => {
    const result = await request(() => apiClient.post<{ read: boolean }>(`/codepulse/issue-notifications/${encodeURIComponent(id)}/read`, { visibleMemberIds }));
    window.dispatchEvent(new Event(ISSUE_NOTIFICATION_READ_EVENT));
    return result;
  },
  subscribeIssueNotifications: (onUpdate: () => void, signal: AbortSignal) =>
    subscribeUpdates(apiClient.getUri({ url: '/codepulse/issue-notification-events' }), onUpdate, signal),
  listIssueCases: (classroomId: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseIssueCase[] }>('/codepulse/issue-cases', {
        params: { classroomId },
      }),
    ),
  getIssueGroup: (id: string) =>
    request(() => apiClient.get<{ item: CodePulseIssueGroup; canManage: boolean }>(`/codepulse/issue-groups/${encodeURIComponent(id)}`)),
  listIssueGroups: (classroomId: string) =>
    request(() => apiClient.get<{ items: CodePulseIssueGroupSummary[] }>('/codepulse/issue-groups', { params: { classroomId } })),
  detachIssueGroupMember: (groupId: string, caseId: string) =>
    request(() => apiClient.delete<{ detached: boolean }>(
      `/codepulse/issue-groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(caseId)}`,
    )),
  getIssueCase: (id: string, eventId?: string) =>
    request(() =>
      apiClient.get<{ item: CodePulseInspection }>(`/codepulse/issue-cases/${encodeURIComponent(id)}`, {
        params: { eventId },
      }),
    ),
  getStudentTimeline: (workspaceId: string, eventId?: string) =>
    request(() =>
      apiClient.get<{ item: CodePulseInspection }>(`/codepulse/workspaces/${encodeURIComponent(workspaceId)}/timeline`, {
        params: { eventId },
      }),
    ),
  updateIssueCase: (id: string, status: 'RESOLVED' | 'DISMISSED', reason?: string) =>
    request(() =>
      apiClient.patch<{ item: Pick<CodePulseIssueCase, 'id' | 'status' | 'updatedAt'> }>(
        `/codepulse/issue-cases/${encodeURIComponent(id)}`,
        { status, ...(reason ? { reason } : {}) },
      ),
    ),
  getProblem: (classroomId: string, problemId: string) =>
    request(() =>
      apiClient.get<{ item: CodePulseProblem }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/problems/${encodeURIComponent(problemId)}`,
      ),
    ),
  listPublishedAssignmentVersions: (classroomId: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseAssignmentVersion[] }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignment-versions`,
      ),
    ),
  getAssignmentVersionHistory: (classroomId: string, versionId: string) =>
    request(() =>
      apiClient.get<CodePulseVersionHistory>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignment-versions/${encodeURIComponent(versionId)}/history`,
      ),
    ),
  listLabs: (classroomId: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseLab[] }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/labs`,
      ),
    ),
  listLabSubmissions: (classroomId: string, labId: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseWorkspaceSubmission[] }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/labs/${encodeURIComponent(labId)}/submissions`,
      ),
    ),
  createLab: (classroomId: string, item: CreateCodePulseLabInput) =>
    request(() =>
      apiClient.post<{ item: CodePulseLab }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/labs`,
        item,
      ),
    ),
  updateLabStatus: (
    classroomId: string,
    labId: string,
    status: CodePulseLabStatus,
    expectedStateVersion: number,
  ) =>
    request(() =>
      apiClient.patch<{ item: CodePulseLab }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/labs/${encodeURIComponent(labId)}`,
        { status, expectedStateVersion },
      ),
    ),
  updatePracticeWindow: (
    classroomId: string,
    labId: string,
    labAssignmentId: string,
    patch: CodePulsePracticeWindowPatch,
  ) =>
    request(() =>
      apiClient.patch<{ item: CodePulseLabAssignment }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/labs/${encodeURIComponent(labId)}/assignments/${encodeURIComponent(labAssignmentId)}/practice-window`,
        patch,
      ),
    ),
  listPracticeWindowAudit: (classroomId?: string) =>
    request(() =>
      apiClient.get<{ items: CodePulsePracticeWindowAudit[] }>(
        '/codepulse/practice-window-audit',
        {
          params: classroomId ? { classroomId } : undefined,
        },
      ),
    ),
  listAssignments: (classroomId: string, view?: 'student') =>
    request(() =>
      apiClient.get<{ items: CodePulseAssignment[] }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments`,
        { params: view ? { view } : undefined },
      ),
    ),
  runAssignment: (
    classroomId: string,
    assignmentId: string,
    sourceCode: string,
    testCaseIds?: string[],
    context?: { labId: string; labAssignmentId: string },
  ) =>
    request(() =>
      apiClient.post<{ item: CodePulseRunSummary }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}/run${context ? `?labId=${encodeURIComponent(context.labId)}&labAssignmentId=${encodeURIComponent(context.labAssignmentId)}` : ''}`,
        { sourceCode, ...(testCaseIds ? { testCaseIds } : {}) },
      ),
    ),
  submitAssignment: (
    classroomId: string,
    assignmentId: string,
    sourceCode: string,
  ) =>
    request(() =>
      apiClient.post<{ item: CodePulseSubmission }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}/submissions`,
        { sourceCode },
      ),
    ),
  listAssignmentSubmissions: (classroomId: string, assignmentId: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseSubmission[] }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}/submissions`,
      ),
    ),
  createAssignment: (
    classroomId: string,
    item: Partial<CodePulseAssignmentInput>,
  ) =>
    request(() =>
      apiClient.post<{ item: CodePulseAssignment }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments`,
        item,
      ),
    ),
  updateAssignment: (
    classroomId: string,
    assignmentId: string,
    patch: Partial<CodePulseAssignmentInput>,
  ) =>
    request(() =>
      apiClient.patch<{ item: CodePulseAssignment }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}`,
        { patch },
      ),
    ),
  verifyAssignment: (
    classroomId: string,
    assignmentId: string,
    referenceSolution?: string,
  ) =>
    request(() =>
      apiClient.post<{
        item: CodePulseAssignment;
        verification: {
          status: CodePulseVerificationStatus;
          testCaseCount: number;
        };
      }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}/verify`,
        referenceSolution === undefined ? {} : { referenceSolution },
      ),
    ),
  publishAssignment: (classroomId: string, assignmentId: string) =>
    request(() =>
      apiClient.post<{ item: CodePulseAssignment }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}/publish`,
      ),
    ),
  deleteAssignment: (classroomId: string, assignmentId: string) =>
    request(() =>
      apiClient.delete<{ deleted: boolean }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/assignments/${encodeURIComponent(assignmentId)}`,
      ),
    ),
  getWorkspace: (id: string) =>
    request(() =>
      apiClient.get<{
        item: CodePulseWorkspace;
        practiceWindow?: CodePulseLabAssignment;
      }>(`/codepulse/workspaces/${encodeURIComponent(id)}`),
    ),
  publishLiveDraft: (id: string, publisherId: string, sourceCode: string, claim = false) =>
    request(() => apiClient.post<{ revision: number; updatedAt: string; connected: boolean }>(
      `/codepulse/workspaces/${encodeURIComponent(id)}/live-draft`, { publisherId, sourceCode, claim },
    )),
  heartbeatLiveDraft: (id: string, publisherId: string) =>
    request(() => apiClient.post<{ connected: boolean }>(
      `/codepulse/workspaces/${encodeURIComponent(id)}/live-draft/heartbeat`, { publisherId },
    )),
  leaveLiveDraft: (id: string, publisherId: string) =>
    request(() => apiClient.post(`/codepulse/workspaces/${encodeURIComponent(id)}/live-draft/leave`, { publisherId })),
  getLiveDraft: (id: string) => request(() => apiClient.get<{
    draft: { sourceCode: string; revision: number; updatedAt: string } | null;
  }>(`/codepulse/workspaces/${encodeURIComponent(id)}/live-draft`)),
  subscribeLiveDraft(workspaceId: string, onEvent: (event: CodePulseLiveDraftEvent) => void, signal: AbortSignal) {
    const url = apiClient.getUri({ url: `/codepulse/workspaces/${encodeURIComponent(workspaceId)}/live-draft/events` });
    const token = useAuthStore.getState().token;
    void (async () => {
      try {
        const response = await fetch(url, {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal,
        });
        if (response.status === 409) { onEvent({ type: 'ended', reason: 'lab-ended' }); return; }
        if (response.status === 401 || response.status === 403) { onEvent({ type: 'ended', reason: 'forbidden' }); return; }
        if (!response.ok || !response.body) throw new Error(`Live stream unavailable (${response.status}).`);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const eventName = frame.match(/^event: (.+)$/m)?.[1];
            const data = frame.match(/^data: (.+)$/m)?.[1];
            if (eventName && data) onEvent(JSON.parse(data) as CodePulseLiveDraftEvent);
          }
        }
        if (!signal.aborted) onEvent({ type: 'transport-error' });
      } catch {
        if (!signal.aborted) onEvent({ type: 'transport-error' });
      }
    })();
  },
  getStudentWorkspace: (classroomId: string, assignmentId: string) =>
    request(() =>
      apiClient.get<{ item: CodePulseWorkspace }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/workspace`,
        { params: { assignmentId } },
      ),
    ),
  getStudentLabWorkspace: (
    classroomId: string,
    labId: string,
    labAssignmentId: string,
  ) =>
    request(() =>
      apiClient.get<{
        item: CodePulseWorkspace;
        practiceWindow: CodePulseLabAssignment & {
          activityContext: 'IN_LAB' | 'OUTSIDE_LAB' | null;
        };
      }>(`/codepulse/classrooms/${encodeURIComponent(classroomId)}/workspace`, {
        params: { labId, labAssignmentId },
      }),
    ),
  submitLabAssignment: (
    classroomId: string,
    labId: string,
    labAssignmentId: string,
    sourceCode: string,
  ) =>
    request(() =>
      apiClient.post<{ item: CodePulseLabSubmission }>(
        `/codepulse/classrooms/${encodeURIComponent(classroomId)}/labs/${encodeURIComponent(labId)}/assignments/${encodeURIComponent(labAssignmentId)}/submit`,
        { sourceCode },
      ),
    ),
  updateWorkspace: (id: string, sourceCode: string, baseRevision: number) =>
    request(() =>
      apiClient.patch<{ item: CodePulseWorkspace }>(
        `/codepulse/workspaces/${encodeURIComponent(id)}`,
        { sourceCode, baseRevision },
      ),
    ),
  getWorkspaceStatus: (id: string) =>
    request(() =>
      apiClient.get<{
        item: {
          workspaceId: string;
          revision: number;
          updatedAt: string | null;
          lastSnapshotHash: string | null;
          snapshotCount: number;
        };
      }>(`/codepulse/workspaces/${encodeURIComponent(id)}/status`),
    ),
  getWorkspaceSnapshots: (id: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseSnapshot[] }>(
        `/codepulse/workspaces/${encodeURIComponent(id)}/snapshots`,
      ),
    ),
  listWorkspaceSubmissions: (id: string) =>
    request(() =>
      apiClient.get<{ items: CodePulseWorkspaceSubmission[] }>(
        `/codepulse/workspaces/${encodeURIComponent(id)}/submissions`,
      ),
    ),
  submitWorkspace: (
    id: string,
    input: {
      sourceCode: string;
      requestKey: string;
      assignmentVersionId: string;
    },
  ) =>
    request(() =>
      apiClient.post<{ item: CodePulseWorkspaceSubmission; created: boolean }>(
        `/codepulse/workspaces/${encodeURIComponent(id)}/submissions`,
        input,
      ),
    ),
  executeWorkspace: (
    id: string,
    sourceCode: string,
    options: {
      mode: 'STDIN' | 'PUBLIC_TESTS';
      stdin: string;
      baseRevision: number;
    },
  ) =>
    request(() =>
      apiClient.post<{ item: CodePulseExecutionResult }>(
        `/codepulse/workspaces/${encodeURIComponent(id)}/execute`,
        { sourceCode, ...options },
      ),
    ),
  getExecution: (id: string) =>
    request(() =>
      apiClient.get<{ item: CodePulseExecutionResult }>(
        `/codepulse/executions/${encodeURIComponent(id)}`,
      ),
    ),
  listExecutions: (workspaceId: string, before?: string) =>
    request(() =>
      apiClient.get<{
        items: CodePulseExecutionResult[];
        nextCursor?: string | null;
      }>('/codepulse/executions', { params: { workspaceId, before } }),
    ),
  revealWorkspaceHint: (id: string, hintId: string) =>
    request(() =>
      apiClient.post<{ item: CodePulseWorkspace }>(
        `/codepulse/workspaces/${encodeURIComponent(id)}/hints/${encodeURIComponent(hintId)}`,
      ),
    ),
  revokeMembership: (id: string) =>
    request(() =>
      apiClient.patch<{ item: { id: string; status: 'revoked' } }>(
        `/codepulse/memberships/${encodeURIComponent(id)}`,
        { status: 'revoked' },
      ),
    ),
};

export async function waitForExecution(
  item: CodePulseExecutionResult,
  onProgress?: (item: CodePulseExecutionResult) => void,
) {
  let current = item;
  for (let poll = 0; current.state !== 'FINISHED'; poll += 1) {
    if (poll >= 480)
      throw new Error('Run is still processing. Check Execution history.');
    onProgress?.(current);
    await new Promise((resolve) => setTimeout(resolve, 500));
    current = (await codePulseApi.getExecution(current.id)).data.item;
  }
  return current;
}
