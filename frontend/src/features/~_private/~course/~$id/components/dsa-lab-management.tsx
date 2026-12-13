import {
  ArrowPathIcon,
  CheckCircleIcon,
  CloudArrowUpIcon,
  ExclamationTriangleIcon,
  PlayIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import {
  useCodePulseWorkspaceAutosave,
  type WorkspaceAutosaveStatus,
} from '@/hooks/use-codepulse-workspace-autosave';
import { useLiveDraftPublisher } from '@/hooks/use-live-draft-publisher';
import { usePracticeWindow } from '@/hooks/use-practice-window';
import { api } from '@/services/api-client';
import { waitForExecution } from '@/services/codepulse-api';
import {
  codePulseApi,
  type CodePulseAssignment,
  type CodePulseClassroom,
  type CodePulseExecutionResult,
  type CodePulseLab,
  type CodePulseLabSubmission,
  type CodePulseLabAssignment,
  type CodePulseRunResult,
  type CodePulseRunSummary,
  type CodePulseSubmission,
  type CodePulseTerm,
  type CodePulseResetRecord,
  type CodePulseWorkspaceSubmission,
  type CodePulseWorkspace,
} from '@/services/codepulse-api';
import { getCurrentViewerContext } from '@/services/viewer-context';

import { AssignmentEditor } from './assignment-editor';
import { ExecutionPanel } from './execution-panel';
import { GradingResult } from './grading-result';
import { IssueCasesPanel } from './issue-cases-panel';
import { LabSessionManagement } from './lab-session-management';
import { MonacoCodeEditor } from './monaco-code-editor';
import { RealtimeClassroomDashboard } from './realtime-classroom-dashboard';
import { SandboxRunControls } from './sandbox-run-controls';

type DsaLabManagementProps = {
  courseId: string;
  editMode?: boolean;
  issueTarget?: { classroomId: string; type: 'case' | 'group'; id: string; requestId?: string };
};

type MobileWorkspaceTab = 'problem' | 'code' | 'tests';

const saveStateLabel: Record<WorkspaceAutosaveStatus, string> = {
  saving: 'Saving...',
  saved: 'Saved',
  dirty: 'Unsaved changes',
  offline: 'Offline',
};

const saveStateClass: Record<WorkspaceAutosaveStatus, string> = {
  saving: 'text-slate-500',
  saved: 'text-emerald-700',
  dirty: 'text-amber-700',
  offline: 'text-rose-700',
};

const runtimeLabel: Record<CodePulseAssignment['runtime'], string> = {
  PYTHON: 'Python',
  CPP: 'C++',
  '': 'Plain text',
};

const formatDuration = (durationMs: number | null) =>
  durationMs === null ? '—' : `${durationMs} ms`;

const problemNumber = (index: number) =>
  `Problem ${String(index + 1).padStart(2, '0')}`;

function StudentWorkspaceEditor({
  classroomId,
  lab,
  labAssignment,
  assignment,
  mobileTab,
}: {
  classroomId: string;
  lab: CodePulseLab;
  labAssignment: CodePulseLabAssignment;
  assignment: CodePulseAssignment;
  mobileTab: MobileWorkspaceTab;
}) {
  const [workspace, setWorkspace] = useState<CodePulseWorkspace>();
  const [sourceCode, setSourceCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [runMode, setRunMode] = useState<'STDIN' | 'PUBLIC_TESTS'>('PUBLIC_TESTS');
  const [stdin, setStdin] = useState('');
  const [runState, setRunState] = useState('');
  const selectedProblem = useRef(labAssignment.id);
  selectedProblem.current = labAssignment.id;
  const [submitting, setSubmitting] = useState(false);
  const [runSummary, setRunSummary] = useState<CodePulseRunSummary>();
  const [execution, setExecution] = useState<CodePulseExecutionResult>();
  const [submission, setSubmission] = useState<CodePulseLabSubmission>();
  const { practiceOpen, practiceStatus, practiceMessage, activityContext } =
    usePracticeWindow(workspace?.id);
  const liveSharing = useLiveDraftPublisher({
    workspaceId: workspace?.id,
    sourceCode,
    enabled: practiceOpen && !loading,
  });
  const [error, setError] = useState<string>();
  const [runError, setRunError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const {
    status: saveState,
    error: saveError,
    saveNow,
  } = useCodePulseWorkspaceAutosave({
    workspace,
    sourceCode,
    enabled: practiceOpen && !loading,
    onSaved: setWorkspace,
  });
  const [confirmingSubmission, setConfirmingSubmission] = useState(false);
  const [snapshotSubmitting, setSnapshotSubmitting] = useState(false);
  const [workspaceSubmission, setWorkspaceSubmission] = useState<CodePulseWorkspaceSubmission>();
  const [submissionError, setSubmissionError] = useState<string>();
  const [pendingRequest, setPendingRequest] = useState<{
    sourceCode: string;
    requestKey: string;
  }>();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(undefined);
    setWorkspace(undefined);
    setSourceCode('');
    setRunSummary(undefined);
    setExecution(undefined);
    setRunning(false);
    setRunState('');
    setSubmission(undefined);
    setRunError(undefined);
    setSubmitError(undefined);
    setConfirmingSubmission(false);
    setWorkspaceSubmission(undefined);
    setSubmissionError(undefined);
    setPendingRequest(undefined);
    setSnapshotSubmitting(false);

    void codePulseApi
      .getStudentLabWorkspace(classroomId, lab.id, labAssignment.id)
      .then((response) => {
        if (!active) return;
        setWorkspace(response.data.item);
        setSourceCode(response.data.item.sourceCode);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? reason.message
            : 'Không thể tải workspace bài làm.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [assignment.id, classroomId, lab.id, labAssignment.id]);

  useEffect(() => {
    if (!workspace?.id || !workspace.problem) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const history = await codePulseApi.listWorkspaceSubmissions(workspace.id);
        if (!active) return;
        const latest = history.data.items.at(-1);
        setWorkspaceSubmission(latest);
        if (latest && ['PENDING', 'JUDGING'].includes(latest.status)) {
          timer = setTimeout(() => void poll(), 1_000);
        }
      } catch {
        if (active) timer = setTimeout(() => void poll(), 2_000);
      }
    };
    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [workspace?.id, workspace?.problem, workspaceSubmission?.id]);

  const persistWorkspace = async (showToast = true) => {
    if (!workspace) return undefined;
    setSaving(true);
    try {
      const savedWorkspace = await saveNow();
      if (!savedWorkspace) {
        if (showToast) toast.error('Could not save workspace code.');
        return undefined;
      }
      if (showToast) toast.success(`Đã lưu bài làm: ${assignment.title}.`);
      return savedWorkspace;
    } finally {
      setSaving(false);
    }
  };

  const run = async () => {
    if (!workspace) return;
    const problemId = labAssignment.id;
    setRunning(true);
    setRunError(undefined);
    setRunSummary(undefined);
    try {
      const savedWorkspace = await persistWorkspace(false);
      if (!savedWorkspace) {
        setRunError('Không thể lưu code trước khi chạy.');
        return;
      }
      const response = await codePulseApi.executeWorkspace(workspace.id, savedWorkspace.sourceCode, {
        mode: runMode,
        stdin,
        baseRevision: savedWorkspace.revision,
      });
      if (selectedProblem.current === problemId) setExecution(response.data.item);
      const execution = await waitForExecution(response.data.item, (item) => {
        if (selectedProblem.current === problemId) setRunState(item.state);
      });
      if (selectedProblem.current !== problemId) return;
      setExecution(execution);
      setRunSummary({ ...execution, results: execution.results ?? [], passedCount: execution.passedCount ?? 0,
        totalCount: execution.totalCount ?? 0 });
      setRunState(execution.status);
    } catch (reason: unknown) {
      if (selectedProblem.current !== problemId) return;
      setRunError(
        reason instanceof Error ? reason.message : 'Không thể chạy bài làm.',
      );
    } finally {
      if (selectedProblem.current === problemId) setRunning(false);
    }
  };

  const submit = async () => {
    if (!workspace || !sourceCode.trim() || !practiceOpen) return;
    setSubmitting(true);
    setSubmitError(undefined);
    try {
      const saved = await persistWorkspace(false);
      if (!saved) {
        setSubmitError('Could not save code before submission.');
        return;
      }
      const response = await codePulseApi.submitLabAssignment(classroomId, lab.id, labAssignment.id, sourceCode);
      setSubmission(response.data.item);
      toast.success(`Submitted against version ${response.data.item.version}.`);
    } catch (reason: unknown) {
      setSubmitError(reason instanceof Error ? reason.message : 'Could not submit this solution.');
    } finally {
      setSubmitting(false);
    }
  };

  const createRequestKey = () =>
    globalThis.crypto?.randomUUID?.() ??
    `submit-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  const submitImmutableSnapshot = async () => {
    if (!workspace?.problem || !sourceCode.trim() || !practiceOpen || snapshotSubmitting) return;
    const logicalRequest = pendingRequest?.sourceCode === sourceCode
      ? pendingRequest
      : { sourceCode, requestKey: createRequestKey() };
    setPendingRequest(logicalRequest);
    setSnapshotSubmitting(true);
    setSubmissionError(undefined);
    try {
      const response = await codePulseApi.submitWorkspace(workspace.id, {
        sourceCode: logicalRequest.sourceCode,
        requestKey: logicalRequest.requestKey,
        assignmentVersionId: workspace.problem.assignmentVersionId,
      });
      setWorkspaceSubmission(response.data.item);
      setPendingRequest(undefined);
      setConfirmingSubmission(false);
      toast.success(
        response.data.created
          ? `Đã tiếp nhận snapshot bài nộp: ${assignment.title}.`
          : `Đã khôi phục snapshot bài nộp: ${assignment.title}.`,
      );
    } catch (reason: unknown) {
      setSubmissionError(reason instanceof Error ? reason.message : 'Không thể nộp snapshot bài làm.');
    } finally {
      setSnapshotSubmitting(false);
    }
  };
  const editorLanguage = assignment.runtime === 'CPP' ? 'cpp' : 'python';
  const filename = assignment.runtime === 'CPP' ? 'main.cpp' : 'main.py';
  const unauthorized =
    error?.includes('401') ||
    error?.includes('403') ||
    error?.toLowerCase().includes('unauthorized');

  return (
    <section aria-label="Student code workspace" className="min-w-0 overflow-hidden rounded-md border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="truncate font-mono text-sm font-medium text-slate-900">
            {filename}
          </span>
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <span className="sr-only">Ngôn ngữ</span>
            <select
              aria-label="Ngôn ngữ"
              value={assignment.runtime}
              disabled
              className="h-8 rounded border border-slate-200 bg-slate-50 px-2 text-xs text-slate-700 disabled:cursor-not-allowed disabled:opacity-100"
            >
              <option value={assignment.runtime}>
                {runtimeLabel[assignment.runtime]}
              </option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {liveSharing && (
            <span className="rounded bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-800" role="status">
              Mã đang được chia sẻ với giảng viên
            </span>
          )}
          <span
            className={`text-xs ${saveStateClass[saveState]}`}
            aria-live="polite"
          >
            {loading ? 'Loading...' : saveStateLabel[saveState]}
          </span>
          <span className={`text-xs font-semibold ${practiceOpen ? 'text-emerald-700' : 'text-slate-500'}`}>
            {activityContext && `${activityContext === 'OUTSIDE_LAB' ? 'Outside-Lab' : 'In-Lab'} · `}
            {practiceStatus}
          </span>
          <button
            type="button"
            onClick={() => void persistWorkspace()}
            disabled={
              saving ||
              running ||
              loading ||
              !workspace ||
              saveState === 'saved' ||
              !practiceOpen
            }
            className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 transition hover:border-slate-500 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-600/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CloudArrowUpIcon className="size-4" aria-hidden="true" />
            Lưu
          </button>
          <button
            type="button"
            onClick={() => void run()}
            disabled={
              saving || running || submitting || loading || !workspace || !sourceCode.trim() || !practiceOpen
            }
            className="inline-flex h-8 items-center gap-1.5 rounded bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600/40 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {running ? (
              <ArrowPathIcon
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <PlayIcon className="size-4" aria-hidden="true" />
            )}
            {running ? runState === 'QUEUED' ? 'Đang chờ' : 'Đang chạy' : 'Run'}
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={saving || running || submitting || loading || !workspace || !sourceCode.trim() || !practiceOpen}
            className="inline-flex h-8 items-center gap-1.5 rounded bg-amber-600 px-3 text-xs font-semibold text-white transition hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-600/40 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {submitting ? <ArrowPathIcon className="size-4 animate-spin" aria-hidden="true" /> : <CloudArrowUpIcon className="size-4" aria-hidden="true" />}
            {submitting ? 'Đang chấm' : 'Submit & grade'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmissionError(undefined);
              setConfirmingSubmission(true);
            }}
            disabled={
              saving || running || snapshotSubmitting || loading || !workspace?.problem || !sourceCode.trim() || !practiceOpen
            }
            title={workspace?.problem ? undefined : 'Official Submit is available for an active LAB problem.'}
            className="inline-flex h-8 items-center gap-1.5 rounded bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-600/40 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {snapshotSubmitting && <ArrowPathIcon className="size-4 animate-spin" aria-hidden="true" />}
            Official submit
          </button>
        </div>
      </div>
      {saveError && (
        <p className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-800" role="alert">
          {saveError}
        </p>
      )}

      <SandboxRunControls mode={runMode} stdin={stdin} disabled={running || !practiceOpen}
        onMode={setRunMode} onStdin={setStdin} />
      {workspaceSubmission && (
        <div className="border-b border-slate-200 px-4 pb-4">
          <GradingResult submission={workspaceSubmission} />
        </div>
      )}
      {loading && (
        <p className="px-4 py-8 text-sm text-slate-500">Đang tải editor...</p>
      )}
      {!loading && error && (
        <div
          className="m-4 flex gap-3 rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          role="alert"
        >
          <ExclamationTriangleIcon
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {unauthorized
                ? 'Không có quyền truy cập'
                : 'Không thể tải bài làm'}
            </p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      )}
      {!loading && !error && workspace && (
        <>
          {!practiceOpen && (
            <p className="mx-4 mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              {practiceMessage} Workspace hiện ở chế độ chỉ đọc.
            </p>
          )}
          <div
            className={`${mobileTab === 'code' ? 'block' : 'hidden'} p-3 lg:block`}
          >
            <MonacoCodeEditor
              label="Code"
              readOnly={!practiceOpen}
              language={editorLanguage}
              value={sourceCode}
              onChange={(value) => {
                setSourceCode(value);
              }}
              height="min(52vh, 520px)"
            />
          </div>
          <div
            className={`${mobileTab === 'tests' ? 'block' : 'hidden'} border-t border-slate-200 lg:block`}
          >
            <ExecutionPanel key={workspace.id} workspaceId={workspace.id} latest={execution ?? workspace.executionResult} />
            <TestResultsPanel
              summary={runSummary}
              running={running}
              error={runError}
            />
            <SubmissionReceipt submission={submission} error={submitError} />
          </div>
        </>
      )}
      {confirmingSubmission && workspace?.problem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="submission-confirmation-title"
            className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl"
          >
            <h2 id="submission-confirmation-title" className="text-lg font-semibold text-slate-950">
              Xác nhận nộp bài chính thức
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Code hiện tại sẽ được lưu thành snapshot bất biến để chấm điểm.
            </p>
            <dl className="mt-4 space-y-3 rounded border border-slate-200 bg-slate-50 p-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Problem</dt>
                <dd className="mt-1 font-semibold text-slate-900">{workspace.problem.title}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Pinned version</dt>
                <dd className="mt-1 font-mono text-slate-900">
                  v{workspace.problem.version} · {workspace.problem.assignmentVersionId}
                </dd>
              </div>
            </dl>
            {submissionError && (
              <p className="mt-3 rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">
                {submissionError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmingSubmission(false)}
                disabled={snapshotSubmitting}
                className="rounded border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void submitImmutableSnapshot()}
                disabled={snapshotSubmitting}
                className="inline-flex items-center gap-2 rounded bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:bg-slate-300"
              >
                {snapshotSubmitting && <ArrowPathIcon className="size-4 animate-spin" aria-hidden="true" />}
                {snapshotSubmitting ? 'Đang nộp' : 'Nộp snapshot'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function SubmissionReceipt({ submission, error }: { submission?: CodePulseSubmission; error?: string }) {
  if (!submission && !error) return null;
  return (
    <div className="border-t border-slate-200 px-4 py-3 text-sm" aria-live="polite">
      {error && <p className="text-rose-700">{error}</p>}
      {submission && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-slate-900">
            Version {submission.version} · Score {submission.score}% · {submission.passedCount}/{submission.totalCount} passed
          </p>
          <p className="font-mono text-xs text-slate-500" title={submission.commitSha ?? 'Submission stored locally'}>
            {submission.commitSha ? `commit ${submission.commitSha.slice(0, 7)}` : 'local submission'}
          </p>
        </div>
      )}
      {submission && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {submission.results.map((result, index) => (
            <li key={result.testCaseId}>
              Test {index + 1}: <span className={result.passed ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>{result.status}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const runStatusMeta: Record<
  CodePulseRunResult['status'],
  { label: string; className: string }
> = {
  SUCCESS: { label: 'Success', className: 'text-emerald-700' },
  TIME_LIMIT_EXCEEDED: { label: 'Time Limit Exceeded (TLE)', className: 'text-orange-700' },
  MEMORY_LIMIT_EXCEEDED: { label: 'Memory Limit Exceeded (MLE)', className: 'text-orange-700' },
  OUTPUT_LIMIT_EXCEEDED: { label: 'Output truncated', className: 'text-orange-700' },
  INTERNAL_ERROR: { label: 'Internal Error · Lỗi hệ thống', className: 'text-slate-700' },
  PASSED: { label: 'Passed', className: 'text-emerald-700' },
  WRONG_ANSWER: { label: 'Wrong answer', className: 'text-amber-700' },
  RUNTIME_ERROR: { label: 'Runtime error', className: 'text-rose-700' },
  TIMEOUT: { label: 'Timeout', className: 'text-orange-700' },
  OUTPUT_LIMIT: { label: 'Output limit', className: 'text-orange-700' },
  COMPILE_ERROR: { label: 'Compile error', className: 'text-rose-700' },
};

function TestResultsPanel({
  summary,
  running,
  error,
}: {
  summary?: CodePulseRunSummary;
  running: boolean;
  error?: string;
}) {
  const allPassed = summary
    ? summary.passedCount === summary.totalCount
    : false;
  const totalDuration =
    summary?.results.reduce(
      (total, result) => total + (result.durationMs ?? 0),
      0,
    ) ?? 0;

  return (
    <div className="min-h-44 resize-y overflow-auto p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Tests</h3>
          <p className="mt-1 text-xs text-slate-500">
            {summary?.mode === 'STDIN' ? 'Custom input · Không chấm điểm' : 'Public test cases for this problem.'}
          </p>
        </div>
        {summary && (
          <div className="text-right text-xs text-slate-500">
            <span
              className={`font-semibold ${allPassed ? 'text-emerald-700' : 'text-rose-700'}`}
            >
              {summary.status === 'INTERNAL_ERROR' ? 'Internal Error · Lỗi hệ thống' : summary.mode === 'STDIN' ? summary.status : `${allPassed ? 'Passed' : 'Failed'} · ${summary.passedCount}/${summary.totalCount}`}
            </span>
            <span className="ml-2">{totalDuration} ms</span>
          </div>
        )}
      </div>

      {running && (
        <p className="mt-5 text-sm text-slate-500">Đang chạy test cases...</p>
      )}
      {!running && error && (
        <div
          className="mt-4 flex gap-3 rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          role="alert"
        >
          <ExclamationTriangleIcon
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Không thể chạy bài làm</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      )}
      {!running && !error && !summary && (
        <p className="mt-5 text-sm text-slate-500">No tests run yet.</p>
      )}
      {!running && !error && summary && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="p-2 font-medium">Test</th>
                <th className="p-2 font-medium">Status</th>
                <th className="p-2 font-medium">Time</th>
                <th className="p-2 font-medium">Input</th>
                <th className="p-2 font-medium">stdout</th>
                <th className="p-2 font-medium">stderr</th>
                <th className="p-2 font-medium">Expected</th>
              </tr>
            </thead>
            <tbody>
              {summary.results.map((result, index) => {
                const meta = runStatusMeta[result.status];
                return (
                  <tr
                    key={result.testCaseId}
                    className="border-b border-slate-100 align-top last:border-0"
                  >
                    <td className="px-2 py-3 font-mono text-slate-500">
                      {String(index + 1).padStart(2, '0')}
                    </td>
                    <td className="px-2 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${meta.className}`}
                      >
                        {result.passed ? (
                          <CheckCircleIcon
                            className="size-4"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircleIcon className="size-4" aria-hidden="true" />
                        )}
                        {meta.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-3 text-slate-500">
                      {formatDuration(result.durationMs)}
                    </td>
                    <td className="max-w-40 whitespace-pre-wrap px-2 py-3 font-mono text-slate-700">
                      {result.input || '—'}
                    </td>
                    <td className="max-w-40 whitespace-pre-wrap px-2 py-3 font-mono text-slate-700">
                      <output aria-label={`Output for test ${index + 1}`}>
                        {result.actualOutput.slice(0, 32000) || '—'}
                      </output>
                      {result.outputTruncated && <span className="block text-amber-800">⚠ Output truncated</span>}
                    </td>
                    <td className="max-w-40 whitespace-pre-wrap px-2 py-3 font-mono text-rose-700">
                      <output aria-label={`stderr for test ${index + 1}`}>{result.stderr.slice(0, 32000) || '—'}</output>
                    </td>
                    <td className="max-w-40 whitespace-pre-wrap px-2 py-3 font-mono text-slate-700">
                      {result.expectedOutput || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ProblemStatement({
  assignment,
  index,
}: {
  assignment: CodePulseAssignment;
  index: number;
}) {
  return (
    <article className="min-w-0 rounded-md border border-slate-200 bg-white p-5">
      <header className="border-b border-slate-200 pb-5">
        <p className="font-mono text-xs text-slate-500">
          {problemNumber(index)}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
          {assignment.title || 'Untitled assignment'}
        </h1>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
          {assignment.description || 'No description provided.'}
        </p>
      </header>

      <div className="grid gap-5 border-b border-slate-200 py-5 sm:grid-cols-3">
        <ProblemDetail label="Constraints" value={assignment.constraints} />
        <ProblemDetail label="Input" value={assignment.inputFormat} />
        <ProblemDetail label="Output" value={assignment.outputFormat} />
      </div>

      <section className="pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Examples</h2>
          <span className="text-xs text-slate-500">
            {assignment.testCases.length} public{' '}
            {assignment.testCases.length === 1 ? 'case' : 'cases'}
          </span>
        </div>
        {assignment.testCases.length === 0 && (
          <p className="mt-3 text-sm text-slate-500">No public examples.</p>
        )}
        {assignment.testCases.length > 0 && (
          <div className="mt-3 overflow-hidden rounded border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Input</th>
                  <th className="px-3 py-2 font-medium">Output</th>
                </tr>
              </thead>
              <tbody>
                {assignment.testCases.map((testCase) => (
                  <tr
                    key={testCase.id}
                    className="border-t border-slate-200 align-top"
                  >
                    <td className="whitespace-pre-wrap p-3 font-mono text-xs text-slate-700">
                      {testCase.input || '—'}
                    </td>
                    <td className="whitespace-pre-wrap p-3 font-mono text-xs text-slate-700">
                      {testCase.expectedOutput || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </article>
  );
}

function ProblemDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <h2 className="text-xs font-semibold text-slate-500">{label}</h2>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-5 text-slate-700">
        {value || '—'}
      </p>
    </div>
  );
}

function StudentProblemWorkspace({
  courseId,
  classroomId,
  classroom,
}: {
  courseId: string;
  classroomId: string;
  classroom?: CodePulseClassroom;
}) {
  const [problems, setProblems] = useState<Array<{
    lab: CodePulseLab;
    labAssignment: CodePulseLabAssignment;
    assignment: CodePulseAssignment;
  }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mobileTab, setMobileTab] = useState<MobileWorkspaceTab>('problem');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(undefined);
    void Promise.all([
      codePulseApi.listLabs(classroomId),
      codePulseApi.listAssignments(classroomId, 'student'),
    ])
      .then(([labsResponse, assignmentsResponse]) => {
        if (!active) return;
        const assignmentById = new Map(assignmentsResponse.data.items.map((item) => [item.id, item]));
        const nextProblems = labsResponse.data.items.flatMap((lab) =>
          lab.assignments.flatMap((labAssignment) => {
            const assignment = assignmentById.get(labAssignment.assignmentId);
            return assignment ? [{ lab, labAssignment, assignment }] : [];
          }),
        );
        setProblems(nextProblems);
        setSelectedIndex((current) =>
          Math.min(current, Math.max(nextProblems.length - 1, 0)),
        );
      })
      .catch((error: unknown) => {
        if (active)
          setError(
            error instanceof Error ? error.message : 'Không thể tải bài tập.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [classroomId]);

  const problem = problems[selectedIndex];
  const assignment = problem?.assignment;
  const selectedProblemLabel = assignment
    ? problemNumber(selectedIndex)
    : 'Problem';

  return (
    <section className="border-t border-slate-200 bg-[#f7f8fa] p-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px]">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
          <a
            href={`/course/${courseId}`}
            className="transition hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
          >
            Courses
          </a>
          <span className="px-2 text-slate-400">/</span>
          <span>{classroom?.name ?? 'CodePulse Demo'}</span>
          <span className="px-2 text-slate-400">/</span>
          <span className="text-slate-700">{selectedProblemLabel}</span>
        </nav>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">
              {classroom?.term.name ?? 'Học kỳ hiện tại'} ·{' '}
              {classroom?.name ?? 'CodePulse Demo'}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-950">
              Problem workspace
            </h2>
          </div>
          {problems.length > 1 && (
            <label className="text-xs text-slate-500">
              <span className="sr-only">Chọn bài tập</span>
              <select
                aria-label="Chọn bài tập"
                value={selectedIndex}
                onChange={(event) => {
                  setSelectedIndex(Number(event.target.value));
                  setMobileTab('problem');
                }}
                className="h-9 min-w-52 rounded border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {problems.map((item, index) => (
                  <option key={item.labAssignment.id} value={index}>
                    {problemNumber(index)} · {item.assignment.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div
          className="mt-4 flex border-b border-slate-200 lg:hidden"
          role="tablist"
          aria-label="Problem workspace sections"
        >
          {(['problem', 'code', 'tests'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab}
              onClick={() => setMobileTab(tab)}
              className={`border-b-2 px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-600/30 ${mobileTab === tab ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              {tab === 'problem'
                ? 'Problem'
                : tab === 'code'
                  ? 'Code'
                  : 'Tests'}
            </button>
          ))}
        </div>

        {loading && (
          <p className="py-10 text-sm text-slate-500">Đang tải bài tập...</p>
        )}
        {!loading && error && (
          <div
            className="mt-4 flex gap-3 rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            role="alert"
          >
            <ExclamationTriangleIcon
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Không thể tải bài tập</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        )}
        {!loading && problems.length === 0 && (
          <p className="mt-4 rounded border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
            Chưa có bài tập được publish trong học kỳ hiện tại.
          </p>
        )}
        {!loading && !error && problem && assignment && (
          <div className="mt-4 grid grid-cols-1 items-start gap-6">
            <div
              className={mobileTab === 'problem' ? 'block' : 'hidden lg:block'}
            >
              <ProblemStatement assignment={assignment} index={selectedIndex} />
            </div>
            <div
              className={mobileTab === 'problem' ? 'hidden lg:block' : 'block'}
            >
              <StudentWorkspaceEditor
                classroomId={classroomId}
                lab={problem.lab}
                labAssignment={problem.labAssignment}
                assignment={assignment}
                mobileTab={mobileTab}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function DsaLabManagement({
  courseId,
  editMode = false,
  issueTarget,
}: DsaLabManagementProps) {
  const [classrooms, setClassrooms] = useState<CodePulseClassroom[]>([]);
  const [terms, setTerms] = useState<CodePulseTerm[]>([]);
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [directoryError, setDirectoryError] = useState(false);
  const [directoryRetry, setDirectoryRetry] = useState(0);
  const [resetRecords, setResetRecords] = useState<CodePulseResetRecord[]>([]);
  const [resetRecordsLoading, setResetRecordsLoading] = useState(false);
  const [resetRecordsError, setResetRecordsError] = useState('');
  const [resetRecordsVersion, setResetRecordsVersion] = useState(0);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [lecturerEmail, setLecturerEmail] = useState('');
  const [termId, setTermId] = useState('');
  const [role, setRole] = useState<string>(
    () => getCurrentViewerContext().viewerRole,
  );
  const [currentUserEmail, setCurrentUserEmail] = useState('');
  const [termName, setTermName] = useState('');
  const [termStart, setTermStart] = useState('');
  const [termEnd, setTermEnd] = useState('');
  const [termReset, setTermReset] = useState('');
  const [termStatus, setTermStatus] =
    useState<CodePulseTerm['status']>('DRAFT');
  const [editingTermId, setEditingTermId] = useState<string>();
  const [resetReviewTermId, setResetReviewTermId] = useState('');
  const [termFilter, setTermFilter] = useState('current');
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>();
  const [publicationRevision, setPublicationRevision] = useState(0);
  const handledIssueTarget = useRef<string | undefined>(undefined);
  const [resetAction, setResetAction] = useState<'start' | 'execute' | 'acknowledge'>();
  const isStudent = role === 'student';
  const currentTerm = useMemo(() => {
    const now = Date.now();
    return (
      terms.find(
        (term) =>
          term.status === 'ACTIVE' &&
          new Date(term.startDate).getTime() <= now &&
          new Date(term.endDate).getTime() > now,
      ) ?? terms.find((term) => term.status === 'ACTIVE')
    );
  }, [terms]);
  const selectedTermId = isStudent
    ? currentTerm?.id
    : termFilter === 'current'
      ? currentTerm?.id
      : termFilter === 'all'
        ? undefined
        : termFilter;
  const visibleClassrooms = useMemo(
    () =>
      selectedTermId
        ? classrooms.filter((classroom) => classroom.termId === selectedTermId)
        : classrooms,
    [classrooms, selectedTermId],
  );
  const assignmentClassroomId = visibleClassrooms.some(
    (classroom) => classroom.id === selectedClassroomId,
  )
    ? selectedClassroomId
    : visibleClassrooms[0]?.id;
  const assignmentClassroom = classrooms.find(
    (classroom) => classroom.id === assignmentClassroomId,
  );
  useEffect(() => {
    if (!issueTarget) {
      handledIssueTarget.current = undefined;
      return;
    }
    const key = `${issueTarget.classroomId}:${issueTarget.type}:${issueTarget.id}:${issueTarget.requestId ?? ''}`;
    if (handledIssueTarget.current === key) return;
    const targetClassroom = classrooms.find((item) => item.id === issueTarget.classroomId);
    if (!targetClassroom) return;
    setTermFilter(targetClassroom.termId);
    setSelectedClassroomId(targetClassroom.id);
    handledIssueTarget.current = key;
  }, [classrooms, issueTarget]);
  const canManageClassroom = editMode && role === 'admin';
  const canUpdateClassroom =
    editMode && ['admin', 'lecturer'].includes(role ?? '');
  const canManageAssignments = editMode && role === 'lecturer';
  const showClassroomDirectory = role !== undefined && role !== 'student';
  const selectedResetTermId = role === 'admin'
    ? editingTermId
    : resetReviewTermId;
  const selectedResetRecord = resetRecords
    .filter((record) => record.termId === selectedResetTermId)
    .reduce<CodePulseResetRecord | undefined>((latest, record) => {
      if (!latest) return record;
      return Date.parse(record.completedAt ?? record.executedAt)
        > Date.parse(latest.completedAt ?? latest.executedAt) ? record : latest;
    }, undefined);
  const termEndHasPassed = Boolean(termEnd && new Date(termEnd).getTime() <= Date.now());
  const resetStateLocked = termStatus === 'RESETTING' || termStatus === 'RESETDONE';
  const resetAcknowledged = selectedResetRecord?.acknowledgements?.some(
    (acknowledgement) => acknowledgement.acknowledgedBy.toLowerCase() === currentUserEmail.toLowerCase(),
  ) ?? false;

  const load = useCallback(async () => {
    const [sessionResult, classroomResult, termResult] = await Promise.all([
      api.getSession(),
      codePulseApi.listClassrooms(courseId),
      codePulseApi.listTerms(courseId),
    ]);
    setRole(sessionResult.data.role);
    setCurrentUserEmail(sessionResult.data.user.email);
    setClassrooms(classroomResult.data.items);
    setTerms(termResult.data.items);
    setResetReviewTermId((current) => current || termResult.data.items.find((term) =>
      term.status === 'RESETDONE' || term.status === 'RESETTING')?.id || '');
    if (editingTermId) {
      const selectedTerm = termResult.data.items.find((term) => term.id === editingTermId);
      if (selectedTerm) setTermStatus(selectedTerm.status);
    }
    setTermId(
      (current) =>
        current ||
        termResult.data.items.find((term) => term.status === 'ACTIVE')?.id ||
        termResult.data.items[0]?.id ||
        '',
    );
  }, [courseId, editingTermId]);

  useEffect(() => {
    let active = true;
    if (!selectedResetTermId) {
      setResetRecords([]);
      setResetRecordsError('');
      setResetRecordsLoading(false);
      return () => { active = false; };
    }

    setResetRecords([]);
    setResetRecordsError('');
    setResetRecordsLoading(true);
    codePulseApi.listResetRecords(selectedResetTermId)
      .then((result) => {
        if (active) setResetRecords(result.data.items);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setResetRecords([]);
        setResetRecordsError(error instanceof Error ? error.message : 'Unable to load reset records.');
      })
      .finally(() => {
        if (active) setResetRecordsLoading(false);
      });

    return () => { active = false; };
  }, [resetRecordsVersion, selectedResetTermId]);

  useEffect(() => {
    let active = true;
    setDirectoryLoaded(false);
    setDirectoryError(false);
    void load().then(() => {
      if (active) setDirectoryLoaded(true);
    }).catch(() => {
      if (active) setDirectoryError(true);
    });
    return () => { active = false; };
  }, [load, directoryRetry]);

  const createClassroom = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (selectedClassroomId) {
        await codePulseApi.updateClassroom(selectedClassroomId, {
          name,
          description,
          termId,
          lecturerEmail: role === 'admin' ? lecturerEmail : undefined,
        });
      } else {
        await codePulseApi.createClassroom({
          courseId,
          name,
          description,
          termId,
          lecturerEmail: role === 'admin' ? lecturerEmail : undefined,
        });
      }
      setName('');
      setDescription('');
      setLecturerEmail('');
      setSelectedClassroomId(undefined);
      toast.success(
        selectedClassroomId
          ? 'Classroom updated.'
          : 'Classroom created as Draft.',
      );
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to create classroom.',
      );
    }
  };

  const selectClassroom = (classroom: CodePulseClassroom) => {
    setSelectedClassroomId(classroom.id);
    setName(classroom.name);
    setDescription(classroom.description);
    setTermId(classroom.termId);
    setLecturerEmail(classroom.lecturerEmail ?? '');
  };

  const deleteClassroom = async () => {
    if (
      !selectedClassroomId ||
      !window.confirm(
        'Bạn muốn xóa lớp học này và dữ liệu workspace liên quan?',
      )
    )
      return;
    try {
      await codePulseApi.deleteClassroom(selectedClassroomId);
      setSelectedClassroomId(undefined);
      setName('');
      setDescription('');
      setLecturerEmail('');
      toast.success('Classroom deleted.');
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete classroom.',
      );
    }
  };

  const createTerm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (resetStateLocked) return;
    try {
      if (editingTermId) {
        await codePulseApi.updateTerm(editingTermId, {
          name: termName,
          startDate: termStart,
          endDate: termEnd,
          resetDate: termReset,
          status: termStatus,
        });
      } else {
        await codePulseApi.createTerm({
          name: termName,
          startDate: termStart,
          endDate: termEnd,
          resetDate: termReset,
        });
      }
      setTermName('');
      setTermStart('');
      setTermEnd('');
      setTermReset('');
      setTermStatus('DRAFT');
      setEditingTermId(undefined);
      toast.success(
        editingTermId ? 'Đã cập nhật học kỳ.' : 'Đã tạo học kỳ thành công.',
      );
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Không thể tạo học kỳ.',
      );
    }
  };

  const editTerm = (term: CodePulseTerm) => {
    setEditingTermId(term.id);
    setResetReviewTermId(term.id);
    setTermName(term.name);
    setTermStart(term.startDate);
    setTermEnd(term.endDate);
    setTermReset(term.resetDate);
    setTermStatus(term.status);
  };

  const startTermReset = async () => {
    if (!editingTermId || !window.confirm('Start reset for this ended term? New student writes will be blocked.')) return;
    setResetAction('start');
    try {
      await codePulseApi.startTermReset(editingTermId);
      toast.success('Term reset is now in progress.');
      await load();
      setResetRecordsVersion((version) => version + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to start term reset.');
    } finally {
      setResetAction(undefined);
    }
  };

  const executeTermReset = async () => {
    if (!editingTermId || !window.confirm('Permanently purge student data for this term? Problem-bank definitions will be retained.')) return;
    setResetAction('execute');
    try {
      const result = await codePulseApi.executeTermReset(editingTermId);
      toast.success(`Term reset complete. ${Object.values(result.data.resetRecord.affectedRowCounts).reduce((total, count) => total + count, 0)} records purged.`);
      await load();
      setResetRecordsVersion((version) => version + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to complete term reset.');
    } finally {
      setResetAction(undefined);
    }
  };

  const acknowledgeReset = async () => {
    const record = selectedResetRecord;
    if (!record || !selectedResetTermId || record.status !== 'COMPLETE' || resetAcknowledged) return;
    setResetAction('acknowledge');
    try {
      await codePulseApi.acknowledgeReset(selectedResetTermId, record.id);
      toast.success('Reset completion acknowledged.');
      setResetRecordsVersion((version) => version + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to acknowledge reset.');
    } finally {
      setResetAction(undefined);
    }
  };

  const deleteTerm = async () => {
    if (!editingTermId || !window.confirm('Bạn muốn xóa học kỳ này?')) return;
    try {
      await codePulseApi.deleteTerm(editingTermId);
      setEditingTermId(undefined);
      setTermName('');
      setTermStart('');
      setTermEnd('');
      setTermReset('');
      setTermStatus('DRAFT');
      toast.success('Đã xóa học kỳ.');
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Không thể xóa học kỳ.',
      );
    }
  };

  const updateClassroom = async (
    classroom: CodePulseClassroom,
    status: CodePulseClassroom['status'],
  ) => {
    try {
      await codePulseApi.updateClassroom(classroom.id, { status });
      toast.success('Cập nhật lớp học thành công.');
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Không thể cập nhật lớp học.',
      );
    }
  };

  return (
    <section className="border-t border-gray-200 bg-slate-50 px-6 py-8">
      <div className="mx-auto max-w-6xl">
        {directoryError && <p role="alert" className="mb-4 text-sm text-red-700">Không thể tải lớp học. <button type="button" className="underline" onClick={() => setDirectoryRetry((value) => value + 1)}>Thử lại</button></p>}
        {issueTarget && directoryLoaded && !classrooms.some((item) => item.id === issueTarget.classroomId) && (
          <p role="alert" className="mb-4 text-sm text-red-700">Không tìm thấy lớp học của thông báo hoặc bạn không có quyền truy cập.</p>
        )}
        <div className="mb-6">
          <h2 className="mt-1 text-2xl font-bold text-gray-900">
            {isStudent ? 'Bài tập học kỳ hiện tại' : 'Terms and classrooms'}
          </h2>
          <p className="mt-1 text-gray-600">
            {isStudent
              ? 'Bạn chỉ có thể xem bài tập đã publish trong học kỳ hiện tại.'
              : 'Practice spaces are isolated by academic term.'}
          </p>
        </div>
        {showClassroomDirectory && (
          <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-lg border border-gray-200 bg-white p-4">
              <label className="min-w-64 text-sm font-medium text-gray-700">
                Học kỳ
                <select
                  aria-label="Chọn học kỳ"
                  value={termFilter}
                  onChange={(event) => setTermFilter(event.target.value)}
                  className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
                >
                  <option value="current">Học kỳ hiện tại</option>
                  <option value="all">Tất cả</option>
                  {terms.map((term) => (
                    <option key={term.id} value={term.id}>
                      {term.name} ({term.status})
                    </option>
                  ))}
                </select>
              </label>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${editMode ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}
              >
                {editMode ? 'Đang bật chỉnh sửa' : 'Chỉ xem'}
              </span>
            </div>
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-3">
                {visibleClassrooms.map((classroom) => (
                  <article
                    key={classroom.id}
                    className="rounded-lg border border-gray-200 bg-white p-4"
                  >
                    <div className="flex justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => selectClassroom(classroom)}
                        className="text-left font-semibold text-gray-900"
                      >
                        {classroom.name}
                      </button>
                      {canUpdateClassroom ? (
                        <select
                          aria-label={`Status for ${classroom.name}`}
                          value={classroom.status}
                          onChange={(event) =>
                            void updateClassroom(
                              classroom,
                              event.target
                                .value as CodePulseClassroom['status'],
                            )
                          }
                          className="rounded border border-gray-300 px-2 py-1 text-xs font-bold text-blue-700"
                        >
                          <option>DRAFT</option>
                          <option>ACTIVE</option>
                          <option>ARCHIVED</option>
                        </select>
                      ) : (
                        <span className="text-xs font-bold text-blue-700">
                          Trạng thái: {classroom.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-gray-600">
                      {classroom.term.name} · {classroom.description}
                    </p>
                    {role === 'admin' && (
                      <p className="mt-2 text-xs text-gray-500">
                        Lecturer: {classroom.lecturerEmail ?? 'Unassigned'}
                      </p>
                    )}
                  </article>
                ))}
                {visibleClassrooms.length === 0 && (
                  <p className="rounded-lg bg-white p-6 text-gray-500">
                    No classrooms are available for this account.
                  </p>
                )}
              </div>
              {canManageClassroom && (
                <div className="space-y-6">
                  <form
                    onSubmit={createClassroom}
                    className="rounded-lg border border-gray-200 bg-white p-5"
                  >
                    <h3 className="mb-4 text-lg font-semibold text-gray-900">
                      {selectedClassroomId
                        ? 'Edit classroom'
                        : 'Create classroom'}
                    </h3>
                    <label className="mb-3 block text-sm text-gray-700">
                      Name
                      <input
                        required
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
                      />
                    </label>
                    <label className="mb-3 block text-sm text-gray-700">
                      Description
                      <textarea
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        className="mt-1 min-h-20 w-full rounded border border-gray-300 px-3 py-2"
                      />
                    </label>
                    <label className="mb-4 block text-sm text-gray-700">
                      Term
                      <select
                        required
                        value={termId}
                        onChange={(event) => setTermId(event.target.value)}
                        className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
                      >
                        {terms.map((term) => (
                          <option key={term.id} value={term.id}>
                            {term.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {role === 'admin' && (
                      <label className="mb-4 block text-sm text-gray-700">
                        Assign DSA manager email
                        <input
                          type="email"
                          value={lecturerEmail}
                          onChange={(event) =>
                            setLecturerEmail(event.target.value)
                          }
                          placeholder="tutor@gmail.com"
                          className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
                        />
                      </label>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="rounded bg-blue-700 px-4 py-2 font-semibold text-white"
                      >
                        {selectedClassroomId ? 'Save changes' : 'Create draft'}
                      </button>
                      {selectedClassroomId && (
                        <>
                          <button
                            type="button"
                            onClick={() => setSelectedClassroomId(undefined)}
                            className="rounded border border-gray-300 px-4 py-2"
                          >
                            Cancel
                          </button>
                          {role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => void deleteClassroom()}
                              className="rounded bg-red-700 px-4 py-2 font-semibold text-white"
                            >
                              Delete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </form>
                  {role === 'admin' && (
                    <form
                      onSubmit={createTerm}
                      className="rounded-lg border border-gray-200 bg-white p-5"
                    >
                      <h3 className="mb-4 text-lg font-semibold text-gray-900">
                        {editingTermId
                          ? 'Edit academic term'
                          : 'Create academic term'}
                      </h3>
                      <label className="mb-3 block text-sm text-gray-700">
                        Chọn term để sửa
                        <select
                          value={editingTermId ?? ''}
                          onChange={(event) => {
                            const selected = terms.find(
                              (term) => term.id === event.target.value,
                            );
                            if (selected) editTerm(selected);
                            else {
                              setEditingTermId(undefined);
                              setTermName('');
                              setTermStart('');
                              setTermEnd('');
                              setTermReset('');
                              setTermStatus('DRAFT');
                            }
                          }}
                          className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
                        >
                          <option value="">Tạo term mới</option>
                          {terms.map((term) => (
                            <option key={term.id} value={term.id}>
                              {term.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="mb-3 block text-sm text-gray-700">
                        Name
                        <input
                          required
                          value={termName}
                          onChange={(event) => setTermName(event.target.value)}
                          disabled={resetStateLocked}
                          className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
                        />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="text-sm text-gray-700">
                          Start
                          <input
                            required
                            type="date"
                            value={termStart}
                            disabled={resetStateLocked}
                            onChange={(event) =>
                              setTermStart(event.target.value)
                            }
                            className="mt-1 w-full rounded border border-gray-300 p-2"
                          />
                        </label>
                        <label className="text-sm text-gray-700">
                          End
                          <input
                            required
                            type="date"
                            value={termEnd}
                            disabled={resetStateLocked}
                            onChange={(event) => setTermEnd(event.target.value)}
                            className="mt-1 w-full rounded border border-gray-300 p-2"
                          />
                        </label>
                        <label className="text-sm text-gray-700">
                          Reset
                          <input
                            required
                            type="date"
                            value={termReset}
                            disabled={resetStateLocked}
                            onChange={(event) =>
                              setTermReset(event.target.value)
                            }
                            className="mt-1 w-full rounded border border-gray-300 p-2"
                          />
                        </label>
                      </div>
                      {editingTermId && !resetStateLocked && (
                        <label className="mt-3 block text-sm text-gray-700">
                          Status
                          <select
                            value={termStatus}
                            onChange={(event) =>
                              setTermStatus(
                                event.target.value as CodePulseTerm['status'],
                              )
                            }
                            className="mt-1 w-full rounded border border-gray-300 p-2"
                          >
                            <option>DRAFT</option>
                            <option>ACTIVE</option>
                            <option value="ENDED" disabled={!termEndHasPassed}>
                              ENDED{termEndHasPassed ? '' : ' (end date not reached)'}
                            </option>
                            <option>ARCHIVED</option>
                          </select>
                        </label>
                      )}
                      {editingTermId && resetStateLocked && (
                        <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                          Reset workflow status: <strong>{termStatus}</strong>. This state can only be changed by the reset workflow.
                        </div>
                      )}
                      {!resetStateLocked && (
                        <button
                          type="submit"
                          disabled={Boolean(resetAction)}
                          className="mt-4 rounded bg-slate-900 px-4 py-2 font-semibold text-white"
                        >
                          {editingTermId ? 'Save term' : 'Create term'}
                        </button>
                      )}
                      {editingTermId && !resetStateLocked && (
                        <button
                          type="button"
                          onClick={() => void deleteTerm()}
                          className="ml-2 mt-4 rounded bg-red-700 px-4 py-2 font-semibold text-white"
                        >
                          Delete term
                        </button>
                      )}
                      {editingTermId && role === 'admin' && termStatus === 'ENDED' && (
                        <button type="button" disabled={Boolean(resetAction)} onClick={() => void startTermReset()} className="ml-2 mt-4 rounded bg-amber-700 px-4 py-2 font-semibold text-white disabled:cursor-wait disabled:opacity-60">
                          {resetAction === 'start' ? 'Starting reset...' : 'Start reset'}
                        </button>
                      )}
                      {editingTermId && role === 'admin' && termStatus === 'RESETTING' && (
                        <button type="button" disabled={Boolean(resetAction)} onClick={() => void executeTermReset()} className="ml-2 mt-4 rounded bg-red-700 px-4 py-2 font-semibold text-white disabled:cursor-wait disabled:opacity-60">
                          {resetAction === 'execute' ? 'Waiting for in-flight work, then purging...' : 'Purge term data'}
                        </button>
                      )}
                      {resetRecordsLoading && (
                        <p role="status" className="mt-3 w-full text-sm text-gray-600">Loading reset audit...</p>
                      )}
                      {resetRecordsError && (
                        <p role="alert" className="mt-3 w-full text-sm text-red-700">
                          Unable to load reset audit: {resetRecordsError}
                          <button type="button" className="ml-2 underline" onClick={() => setResetRecordsVersion((version) => version + 1)}>
                            Retry
                          </button>
                        </p>
                      )}
                      {!resetRecordsLoading && !resetRecordsError && editingTermId && !selectedResetRecord && (
                        <p className="mt-3 w-full text-sm text-gray-600">No reset record exists for this term.</p>
                      )}
                      {selectedResetRecord && (
                        <section className="mt-5 w-full rounded-lg border border-slate-200 bg-slate-50 p-4" aria-label="Term reset audit">
                          <h4 className="font-semibold text-gray-900">Reset audit</h4>
                          <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                            <div><dt className="font-medium text-gray-600">Result</dt><dd>{selectedResetRecord.status}</dd></div>
                            <div><dt className="font-medium text-gray-600">Executed by</dt><dd>{selectedResetRecord.executedBy}</dd></div>
                            <div><dt className="font-medium text-gray-600">Started</dt><dd>{new Date(selectedResetRecord.executedAt).toLocaleString()}</dd></div>
                            {selectedResetRecord.completedAt && (
                              <div><dt className="font-medium text-gray-600">Completed</dt><dd>{new Date(selectedResetRecord.completedAt).toLocaleString()}</dd></div>
                            )}
                          </dl>
                          <h5 className="mt-3 text-sm font-semibold">Affected row counts</h5>
                          <ul className="mt-1 grid gap-x-4 text-sm sm:grid-cols-2">
                            {Object.entries(selectedResetRecord.affectedRowCounts).map(([scope, count]) => (
                              <li key={scope}>{scope}: {count}</li>
                            ))}
                          </ul>
                          <h5 className="mt-3 text-sm font-semibold">Reconciliation</h5>
                          <ul className="mt-1 grid gap-x-4 text-sm sm:grid-cols-2">
                            {Object.entries(selectedResetRecord.reconciliation).map(([scope, passed]) => (
                              <li key={scope}>{passed ? 'PASS' : 'INCOMPLETE'}: {scope}</li>
                            ))}
                          </ul>
                          {selectedResetRecord.errors.length > 0 && (
                            <div role="alert" className="mt-3 rounded bg-red-50 p-3 text-sm text-red-800">
                              <strong>Reset incomplete:</strong>
                              <ul className="list-inside list-disc">
                                {selectedResetRecord.errors.map((error) => <li key={error}>{error}</li>)}
                              </ul>
                            </div>
                          )}
                          {(selectedResetRecord.acknowledgements?.length ?? 0) > 0 && (
                            <div className="mt-3 text-sm">
                              <strong>Lecturer acknowledgements</strong>
                              <ul>
                                {selectedResetRecord.acknowledgements?.map((acknowledgement) => (
                                  <li key={`${acknowledgement.acknowledgedBy}-${acknowledgement.acknowledgedAt}`}>
                                    {acknowledgement.acknowledgedBy} — {new Date(acknowledgement.acknowledgedAt).toLocaleString()}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </section>
                      )}
                      {resetAction === 'execute' && (
                        <p role="status" className="mt-3 w-full text-sm text-amber-800">
                          Existing runner jobs and admitted submissions are being allowed to finish before deletion begins. Please keep this page open.
                        </p>
                      )}
                    </form>
                  )}
                </div>
              )}
            </div>
          </>
        )}
        {role === 'lecturer' && (
          <section className="mb-6 rounded-lg border border-slate-200 bg-white p-5" aria-label="Term reset sign-off">
            <h3 className="text-lg font-semibold text-gray-900">Term reset review</h3>
            <label className="mt-3 block max-w-xl text-sm font-medium text-gray-700">
              Academic term
              <select
                aria-label="Select term reset to review"
                value={resetReviewTermId}
                onChange={(event) => setResetReviewTermId(event.target.value)}
                className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
              >
                <option value="">Select a term</option>
                {terms.map((term) => (
                  <option key={term.id} value={term.id}>{term.name} ({term.status})</option>
                ))}
              </select>
            </label>
            {resetRecordsLoading ? (
              <p role="status" className="mt-3 text-sm text-gray-600">Loading reset audit...</p>
            ) : resetRecordsError ? (
              <div role="alert" className="mt-3 text-sm text-red-700">
                Unable to load reset audit: {resetRecordsError}
                <button type="button" className="ml-2 underline" onClick={() => setResetRecordsVersion((version) => version + 1)}>
                  Retry
                </button>
              </div>
            ) : selectedResetRecord ? (
              <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-4">
                <p><strong>Reset status:</strong> {selectedResetRecord.status}</p>
                <p><strong>Executed by:</strong> {selectedResetRecord.executedBy}</p>
                <p><strong>Executed at:</strong> {new Date(selectedResetRecord.executedAt).toLocaleString()}</p>
                {selectedResetRecord.completedAt && (
                  <p><strong>Completed at:</strong> {new Date(selectedResetRecord.completedAt).toLocaleString()}</p>
                )}
                <h4 className="mt-3 font-semibold">Affected row counts</h4>
                <ul className="grid gap-x-4 text-sm sm:grid-cols-2">
                  {Object.entries(selectedResetRecord.affectedRowCounts).map(([scope, count]) => (
                    <li key={scope}>{scope}: {count}</li>
                  ))}
                </ul>
                <h4 className="mt-3 font-semibold">Reconciliation</h4>
                <ul className="grid gap-x-4 text-sm sm:grid-cols-2">
                  {Object.entries(selectedResetRecord.reconciliation).map(([scope, passed]) => (
                    <li key={scope}>{passed ? 'PASS' : 'INCOMPLETE'}: {scope}</li>
                  ))}
                </ul>
                {selectedResetRecord.errors.length > 0 && (
                  <div role="alert" className="mt-3 rounded bg-red-50 p-3 text-sm text-red-800">
                    <strong>Reset incomplete:</strong>
                    <ul className="list-inside list-disc">
                      {selectedResetRecord.errors.map((error) => <li key={error}>{error}</li>)}
                    </ul>
                  </div>
                )}
                {(selectedResetRecord.acknowledgements?.length ?? 0) > 0 && (
                  <div className="mt-3 text-sm">
                    <strong>Lecturer acknowledgements</strong>
                    <ul>
                      {selectedResetRecord.acknowledgements?.map((acknowledgement) => (
                        <li key={`${acknowledgement.acknowledgedBy}-${acknowledgement.acknowledgedAt}`}>
                          {acknowledgement.acknowledgedBy} — {new Date(acknowledgement.acknowledgedAt).toLocaleString()}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {selectedResetRecord.status === 'COMPLETE' && !resetAcknowledged && (
                  <button type="button" disabled={Boolean(resetAction)} onClick={() => void acknowledgeReset()} className="mt-4 rounded bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-60">
                    {resetAction === 'acknowledge' ? 'Saving acknowledgement...' : 'Acknowledge reset'}
                  </button>
                )}
                {resetAcknowledged && (
                  <p className="mt-3 text-sm font-medium text-emerald-800">You have acknowledged this reset.</p>
                )}
              </div>
            ) : resetReviewTermId ? (
              <p className="mt-3 text-sm text-gray-600">No reset record is available for this term.</p>
            ) : (
              <p className="mt-3 text-sm text-gray-600">Select a term to review its reset status and audit.</p>
            )}
          </section>
        )}
        {(role === 'lecturer' || role === 'admin') && assignmentClassroomId && (
          <RealtimeClassroomDashboard classroomId={assignmentClassroomId} />
        )}
        {['lecturer', 'admin'].includes(role) && assignmentClassroomId && (
          <IssueCasesPanel
            key={assignmentClassroomId}
            classroomId={assignmentClassroomId}
            canManage={role === 'lecturer'}
            issueTarget={issueTarget?.classroomId === assignmentClassroomId ? issueTarget : undefined}
          />
        )}
        {role &&
          assignmentClassroomId &&
          (isStudent ? (
            <StudentProblemWorkspace
              courseId={courseId}
              classroomId={assignmentClassroomId}
              classroom={assignmentClassroom}
            />
          ) : canManageAssignments ? (
            <AssignmentEditor
              classroomId={assignmentClassroomId}
              classroom={assignmentClassroom}
              canEdit
              onPublished={() => setPublicationRevision((current) => current + 1)}
            />
          ) : (
            <AssignmentEditor
              classroomId={assignmentClassroomId}
              classroom={assignmentClassroom}
              canEdit={false}
            />
          ))}
        <LabSessionManagement classrooms={classrooms} role={role} publicationRevision={publicationRevision} />
      </div>
    </section>
  );
}
