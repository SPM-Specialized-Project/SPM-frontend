CREATE SCHEMA IF NOT EXISTS spm;

CREATE TABLE IF NOT EXISTS spm.schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE spm."sessions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "ownerEmail" text,
  "status" text
);

CREATE INDEX ON spm."sessions" ("courseId");

CREATE INDEX ON spm."sessions" ("ownerEmail");

CREATE INDEX ON spm."sessions" ("status");

CREATE TABLE spm."registrations" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "ownerEmail" text,
  "status" text
);

CREATE INDEX ON spm."registrations" ("courseId");

CREATE INDEX ON spm."registrations" ("ownerEmail");

CREATE INDEX ON spm."registrations" ("status");

CREATE TABLE spm."course_requests" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "ownerEmail" text,
  "status" text
);

CREATE INDEX ON spm."course_requests" ("ownerEmail");

CREATE INDEX ON spm."course_requests" ("status");

CREATE TABLE spm."memberships" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "classroomId" text,
  "studentEmail" text,
  "studentId" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."memberships" ("classroomId");

CREATE INDEX ON spm."memberships" ("studentEmail");

CREATE INDEX ON spm."memberships" ("studentId");

CREATE INDEX ON spm."memberships" ("status");

CREATE TABLE spm."terms" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "name" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."terms" ("courseId");

CREATE INDEX ON spm."terms" ("termId");

CREATE INDEX ON spm."terms" ("classroomId");

CREATE INDEX ON spm."terms" ("status");

CREATE TABLE spm."classrooms" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "lecturerEmail" text,
  "name" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."classrooms" ("courseId");

CREATE INDEX ON spm."classrooms" ("termId");

CREATE INDEX ON spm."classrooms" ("classroomId");

CREATE INDEX ON spm."classrooms" ("lecturerEmail");

CREATE INDEX ON spm."classrooms" ("status");

CREATE TABLE spm."assignments" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "classroomId" text,
  "title" text,
  "runtime" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."assignments" ("classroomId");

CREATE INDEX ON spm."assignments" ("status");

CREATE TABLE spm."assignment_tests" (parent_id text NOT NULL REFERENCES spm."assignments"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."assignment_versions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "classroomId" text,
  "assignmentId" text,
  "version" integer,
  "title" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."assignment_versions" ("classroomId");

CREATE INDEX ON spm."assignment_versions" ("assignmentId");

CREATE INDEX ON spm."assignment_versions" ("status");

CREATE TABLE spm."version_tests" (parent_id text NOT NULL REFERENCES spm."assignment_versions"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."labs" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "name" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."labs" ("courseId");

CREATE INDEX ON spm."labs" ("termId");

CREATE INDEX ON spm."labs" ("classroomId");

CREATE INDEX ON spm."labs" ("status");

CREATE TABLE spm."lab_assignments" (parent_id text NOT NULL REFERENCES spm."labs"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."workspaces" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "ownerEmail" text,
  "sourceCode" text,
  "revision" integer,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."workspaces" ("courseId");

CREATE INDEX ON spm."workspaces" ("termId");

CREATE INDEX ON spm."workspaces" ("classroomId");

CREATE INDEX ON spm."workspaces" ("labId");

CREATE INDEX ON spm."workspaces" ("labAssignmentId");

CREATE INDEX ON spm."workspaces" ("assignmentId");

CREATE INDEX ON spm."workspaces" ("assignmentVersionId");

CREATE INDEX ON spm."workspaces" ("workspaceId");

CREATE INDEX ON spm."workspaces" ("studentEmail");

CREATE INDEX ON spm."workspaces" ("ownerEmail");

CREATE INDEX ON spm."workspaces" ("status");

CREATE TABLE spm."workspace_revisions" (parent_id text NOT NULL REFERENCES spm."workspaces"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."submissions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "kind" text,
  "acceptedAt" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."submissions" ("courseId");

CREATE INDEX ON spm."submissions" ("termId");

CREATE INDEX ON spm."submissions" ("classroomId");

CREATE INDEX ON spm."submissions" ("labId");

CREATE INDEX ON spm."submissions" ("labAssignmentId");

CREATE INDEX ON spm."submissions" ("assignmentId");

CREATE INDEX ON spm."submissions" ("assignmentVersionId");

CREATE INDEX ON spm."submissions" ("workspaceId");

CREATE INDEX ON spm."submissions" ("studentEmail");

CREATE INDEX ON spm."submissions" ("status");

CREATE TABLE spm."codepulse_submissions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."codepulse_submissions" ("courseId");

CREATE INDEX ON spm."codepulse_submissions" ("termId");

CREATE INDEX ON spm."codepulse_submissions" ("classroomId");

CREATE INDEX ON spm."codepulse_submissions" ("labId");

CREATE INDEX ON spm."codepulse_submissions" ("labAssignmentId");

CREATE INDEX ON spm."codepulse_submissions" ("assignmentId");

CREATE INDEX ON spm."codepulse_submissions" ("assignmentVersionId");

CREATE INDEX ON spm."codepulse_submissions" ("workspaceId");

CREATE INDEX ON spm."codepulse_submissions" ("studentEmail");

CREATE INDEX ON spm."codepulse_submissions" ("status");

CREATE TABLE spm."student_submissions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."student_submissions" ("courseId");

CREATE INDEX ON spm."student_submissions" ("termId");

CREATE INDEX ON spm."student_submissions" ("classroomId");

CREATE INDEX ON spm."student_submissions" ("labId");

CREATE INDEX ON spm."student_submissions" ("labAssignmentId");

CREATE INDEX ON spm."student_submissions" ("assignmentId");

CREATE INDEX ON spm."student_submissions" ("assignmentVersionId");

CREATE INDEX ON spm."student_submissions" ("workspaceId");

CREATE INDEX ON spm."student_submissions" ("studentEmail");

CREATE INDEX ON spm."student_submissions" ("status");

CREATE TABLE spm."snapshots" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "sourceCode" text,
  "hash" text,
  "revision" integer,
  "createdAt" text
);

CREATE INDEX ON spm."snapshots" ("courseId");

CREATE INDEX ON spm."snapshots" ("termId");

CREATE INDEX ON spm."snapshots" ("classroomId");

CREATE INDEX ON spm."snapshots" ("labId");

CREATE INDEX ON spm."snapshots" ("labAssignmentId");

CREATE INDEX ON spm."snapshots" ("assignmentId");

CREATE INDEX ON spm."snapshots" ("assignmentVersionId");

CREATE INDEX ON spm."snapshots" ("workspaceId");

CREATE INDEX ON spm."snapshots" ("studentEmail");

CREATE TABLE spm."executions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "state" text,
  "status" text,
  "createdAt" text
);

CREATE INDEX ON spm."executions" ("courseId");

CREATE INDEX ON spm."executions" ("termId");

CREATE INDEX ON spm."executions" ("classroomId");

CREATE INDEX ON spm."executions" ("labId");

CREATE INDEX ON spm."executions" ("labAssignmentId");

CREATE INDEX ON spm."executions" ("assignmentId");

CREATE INDEX ON spm."executions" ("assignmentVersionId");

CREATE INDEX ON spm."executions" ("workspaceId");

CREATE INDEX ON spm."executions" ("studentEmail");

CREATE INDEX ON spm."executions" ("state");

CREATE INDEX ON spm."executions" ("status");

CREATE TABLE spm."execution_results" (parent_id text NOT NULL REFERENCES spm."executions"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."grading_jobs" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "submissionId" text,
  "state" text,
  "currentJudgmentId" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."grading_jobs" ("submissionId");

CREATE INDEX ON spm."grading_jobs" ("state");

CREATE INDEX ON spm."grading_jobs" ("currentJudgmentId");

CREATE INDEX ON spm."grading_jobs" ("status");

CREATE TABLE spm."judgments" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "submissionId" text,
  "assignmentVersionId" text,
  "status" text,
  "verdict" text,
  "score" double precision
);

CREATE INDEX ON spm."judgments" ("submissionId");

CREATE INDEX ON spm."judgments" ("assignmentVersionId");

CREATE INDEX ON spm."judgments" ("status");

CREATE TABLE spm."judgment_results" (parent_id text NOT NULL REFERENCES spm."judgments"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."activities" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "ownerEmail" text,
  "type" text,
  "occurredAt" text
);

CREATE INDEX ON spm."activities" ("courseId");

CREATE INDEX ON spm."activities" ("termId");

CREATE INDEX ON spm."activities" ("classroomId");

CREATE INDEX ON spm."activities" ("labId");

CREATE INDEX ON spm."activities" ("labAssignmentId");

CREATE INDEX ON spm."activities" ("assignmentId");

CREATE INDEX ON spm."activities" ("assignmentVersionId");

CREATE INDEX ON spm."activities" ("workspaceId");

CREATE INDEX ON spm."activities" ("studentEmail");

CREATE INDEX ON spm."activities" ("ownerEmail");

CREATE TABLE spm."practice_window_audit" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "createdAt" text
);

CREATE INDEX ON spm."practice_window_audit" ("courseId");

CREATE INDEX ON spm."practice_window_audit" ("termId");

CREATE INDEX ON spm."practice_window_audit" ("classroomId");

CREATE INDEX ON spm."practice_window_audit" ("labId");

CREATE INDEX ON spm."practice_window_audit" ("labAssignmentId");

CREATE INDEX ON spm."practice_window_audit" ("assignmentId");

CREATE INDEX ON spm."practice_window_audit" ("assignmentVersionId");

CREATE INDEX ON spm."practice_window_audit" ("workspaceId");

CREATE INDEX ON spm."practice_window_audit" ("studentEmail");

CREATE TABLE spm."reset_records" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "termId" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."reset_records" ("termId");

CREATE INDEX ON spm."reset_records" ("status");

CREATE TABLE spm."alerts" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "ruleType" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."alerts" ("courseId");

CREATE INDEX ON spm."alerts" ("termId");

CREATE INDEX ON spm."alerts" ("classroomId");

CREATE INDEX ON spm."alerts" ("labId");

CREATE INDEX ON spm."alerts" ("labAssignmentId");

CREATE INDEX ON spm."alerts" ("assignmentId");

CREATE INDEX ON spm."alerts" ("assignmentVersionId");

CREATE INDEX ON spm."alerts" ("workspaceId");

CREATE INDEX ON spm."alerts" ("studentEmail");

CREATE INDEX ON spm."alerts" ("status");

CREATE TABLE spm."audit_logs" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "actor" text,
  "action" text,
  "timestamp" text
);

CREATE TABLE spm."traces" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "requestId" text,
  "startedAt" text
);

CREATE INDEX ON spm."traces" ("requestId");

CREATE TABLE spm."trace_events" (parent_id text NOT NULL REFERENCES spm."traces"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."backups" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "termId" text,
  "filename" text,
  "sha256Hash" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."backups" ("termId");

CREATE INDEX ON spm."backups" ("status");

CREATE TABLE spm."backup_artifacts" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "filename" text,
  "content" text
);

CREATE TABLE spm."auth_sessions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "email" text,
  "expiresAt" double precision
);

CREATE INDEX ON spm."auth_sessions" ("expiresAt");

CREATE TABLE spm."assessments" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "snapshotId" text,
  "executionId" text,
  "submissionId" text,
  "eventSequence" integer,
  "state" text,
  "createdAt" text
);

CREATE INDEX ON spm."assessments" ("courseId");

CREATE INDEX ON spm."assessments" ("termId");

CREATE INDEX ON spm."assessments" ("classroomId");

CREATE INDEX ON spm."assessments" ("labId");

CREATE INDEX ON spm."assessments" ("labAssignmentId");

CREATE INDEX ON spm."assessments" ("assignmentId");

CREATE INDEX ON spm."assessments" ("assignmentVersionId");

CREATE INDEX ON spm."assessments" ("workspaceId");

CREATE INDEX ON spm."assessments" ("studentEmail");

CREATE INDEX ON spm."assessments" ("snapshotId");

CREATE INDEX ON spm."assessments" ("executionId");

CREATE INDEX ON spm."assessments" ("submissionId");

CREATE INDEX ON spm."assessments" ("state");

CREATE TABLE spm."issue_cases" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "problemTypeId" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."issue_cases" ("courseId");

CREATE INDEX ON spm."issue_cases" ("termId");

CREATE INDEX ON spm."issue_cases" ("classroomId");

CREATE INDEX ON spm."issue_cases" ("labId");

CREATE INDEX ON spm."issue_cases" ("labAssignmentId");

CREATE INDEX ON spm."issue_cases" ("assignmentId");

CREATE INDEX ON spm."issue_cases" ("assignmentVersionId");

CREATE INDEX ON spm."issue_cases" ("workspaceId");

CREATE INDEX ON spm."issue_cases" ("studentEmail");

CREATE INDEX ON spm."issue_cases" ("problemTypeId");

CREATE INDEX ON spm."issue_cases" ("status");

CREATE TABLE spm."case_evidence" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "caseId" text,
  "assessmentId" text,
  "snapshotId" text,
  "status" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."case_evidence" ("caseId");

CREATE INDEX ON spm."case_evidence" ("assessmentId");

CREATE INDEX ON spm."case_evidence" ("snapshotId");

CREATE INDEX ON spm."case_evidence" ("status");

CREATE TABLE spm."evidence_references" (parent_id text NOT NULL REFERENCES spm."case_evidence"(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));

CREATE TABLE spm."problem_types" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "name" text
);

CREATE TABLE spm."case_tests" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "caseId" text,
  "testCaseId" text
);

CREATE INDEX ON spm."case_tests" ("caseId");

CREATE INDEX ON spm."case_tests" ("testCaseId");

CREATE TABLE spm."notification_reads" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "caseId" text,
  "recipientEmail" text,
  "readAt" text
);

CREATE INDEX ON spm."notification_reads" ("caseId");

CREATE INDEX ON spm."notification_reads" ("recipientEmail");

CREATE TABLE spm."issue_groups" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "problemTypeId" text,
  "createdAt" text,
  "updatedAt" text
);

CREATE INDEX ON spm."issue_groups" ("courseId");

CREATE INDEX ON spm."issue_groups" ("termId");

CREATE INDEX ON spm."issue_groups" ("classroomId");

CREATE INDEX ON spm."issue_groups" ("labId");

CREATE INDEX ON spm."issue_groups" ("labAssignmentId");

CREATE INDEX ON spm."issue_groups" ("assignmentId");

CREATE INDEX ON spm."issue_groups" ("assignmentVersionId");

CREATE INDEX ON spm."issue_groups" ("workspaceId");

CREATE INDEX ON spm."issue_groups" ("studentEmail");

CREATE INDEX ON spm."issue_groups" ("problemTypeId");

CREATE TABLE spm."group_members" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "groupId" text,
  "caseId" text,
  "detachedAt" text
);

CREATE INDEX ON spm."group_members" ("groupId");

CREATE INDEX ON spm."group_members" ("caseId");

CREATE TABLE spm."accepted_submissions" (
  id text PRIMARY KEY,
  position bigint NOT NULL,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),
  present_fields text[] NOT NULL DEFAULT '{}',
  "courseId" text,
  "termId" text,
  "classroomId" text,
  "labId" text,
  "labAssignmentId" text,
  "assignmentId" text,
  "assignmentVersionId" text,
  "workspaceId" text,
  "studentEmail" text,
  "acceptedAt" text
);

CREATE INDEX ON spm."accepted_submissions" ("courseId");

CREATE INDEX ON spm."accepted_submissions" ("termId");

CREATE INDEX ON spm."accepted_submissions" ("classroomId");

CREATE INDEX ON spm."accepted_submissions" ("labId");

CREATE INDEX ON spm."accepted_submissions" ("labAssignmentId");

CREATE INDEX ON spm."accepted_submissions" ("assignmentId");

CREATE INDEX ON spm."accepted_submissions" ("assignmentVersionId");

CREATE INDEX ON spm."accepted_submissions" ("workspaceId");

CREATE INDEX ON spm."accepted_submissions" ("studentEmail");

ALTER TABLE spm."classrooms" ADD FOREIGN KEY ("termId") REFERENCES spm."terms"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."assignments" ADD FOREIGN KEY ("classroomId") REFERENCES spm."classrooms"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."assignment_versions" ADD FOREIGN KEY ("assignmentId") REFERENCES spm."assignments"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."labs" ADD FOREIGN KEY ("classroomId") REFERENCES spm."classrooms"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."case_evidence" ADD FOREIGN KEY ("caseId") REFERENCES spm."issue_cases"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."case_evidence" ADD FOREIGN KEY ("assessmentId") REFERENCES spm."assessments"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."case_tests" ADD FOREIGN KEY ("caseId") REFERENCES spm."issue_cases"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."issue_cases" ADD FOREIGN KEY ("problemTypeId") REFERENCES spm."problem_types"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."issue_groups" ADD FOREIGN KEY ("problemTypeId") REFERENCES spm."problem_types"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."group_members" ADD FOREIGN KEY ("groupId") REFERENCES spm."issue_groups"(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE spm."group_members" ADD FOREIGN KEY ("caseId") REFERENCES spm."issue_cases"(id) DEFERRABLE INITIALLY DEFERRED;

CREATE UNIQUE INDEX notification_recipient ON spm.notification_reads ("caseId", "recipientEmail");

CREATE UNIQUE INDEX active_group_membership ON spm.group_members ("caseId") WHERE "detachedAt" IS NULL;

CREATE UNIQUE INDEX submission_request_identity ON spm.submissions ("workspaceId", (attributes->>'requestKey')) WHERE kind = 'CODE_SUBMISSION';
