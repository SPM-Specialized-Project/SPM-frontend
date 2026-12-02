# Implemented entity dictionary

All entity tables have id (text primary key), position (bigint), attributes (JSONB object), and present_fields (text array). Child tables have a required parent_id foreign key, position, and attributes. See the SQL migration for constraints.

| Repository | Table | Extracted SQL columns | Child tables |
| --- | --- | --- | --- |
| sessions | sessions | courseId: text, ownerEmail: text, status: text |  |
| registrations | registrations | courseId: text, ownerEmail: text, status: text |  |
| courseRequests | course_requests | ownerEmail: text, status: text |  |
| memberships | memberships | classroomId: text, studentEmail: text, studentId: text, status: text, createdAt: text, updatedAt: text |  |
| terms | terms | courseId: text, termId: text, classroomId: text, name: text, status: text, createdAt: text, updatedAt: text |  |
| classrooms | classrooms | courseId: text, termId: text, classroomId: text, lecturerEmail: text, name: text, status: text, createdAt: text, updatedAt: text |  |
| assignments | assignments | classroomId: text, title: text, runtime: text, status: text, createdAt: text, updatedAt: text | assignment_tests |
| assignmentVersions | assignment_versions | classroomId: text, assignmentId: text, version: integer, title: text, status: text, createdAt: text, updatedAt: text | version_tests |
| labs | labs | courseId: text, termId: text, classroomId: text, name: text, status: text, createdAt: text, updatedAt: text | lab_assignments |
| workspaces | workspaces | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, ownerEmail: text, sourceCode: text, revision: integer, status: text, createdAt: text, updatedAt: text | workspace_revisions |
| submissions | submissions | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, kind: text, acceptedAt: text, status: text, createdAt: text, updatedAt: text |  |
| codepulseSubmissions | codepulse_submissions | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, status: text, createdAt: text, updatedAt: text |  |
| studentSubmissions | student_submissions | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, status: text, createdAt: text, updatedAt: text |  |
| snapshots | snapshots | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, sourceCode: text, hash: text, revision: integer, createdAt: text |  |
| executions | executions | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, state: text, status: text, createdAt: text | execution_results |
| gradingJobs | grading_jobs | submissionId: text, state: text, currentJudgmentId: text, status: text, createdAt: text, updatedAt: text |  |
| judgments | judgments | submissionId: text, assignmentVersionId: text, status: text, verdict: text, score: double precision | judgment_results |
| activities | activities | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, ownerEmail: text, type: text, occurredAt: text |  |
| practiceWindowAudit | practice_window_audit | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, createdAt: text |  |
| resetRecords | reset_records | termId: text, status: text, createdAt: text, updatedAt: text |  |
| alerts | alerts | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, ruleType: text, status: text, createdAt: text, updatedAt: text |  |
| auditLogs | audit_logs | actor: text, action: text, timestamp: text |  |
| traces | traces | requestId: text, startedAt: text | trace_events |
| backups | backups | termId: text, filename: text, sha256Hash: text, status: text, createdAt: text, updatedAt: text |  |
| backupArtifacts | backup_artifacts | filename: text, content: text |  |
| authSessions | auth_sessions | email: text, expiresAt: double precision |  |
| assessments | assessments | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, snapshotId: text, executionId: text, submissionId: text, eventSequence: integer, state: text, createdAt: text |  |
| issueCases | issue_cases | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, problemTypeId: text, status: text, createdAt: text, updatedAt: text |  |
| caseEvidence | case_evidence | caseId: text, assessmentId: text, snapshotId: text, status: text, createdAt: text, updatedAt: text | evidence_references |
| problemTypes | problem_types | name: text |  |
| caseTests | case_tests | caseId: text, testCaseId: text |  |
| notificationReads | notification_reads | caseId: text, recipientEmail: text, readAt: text |  |
| issueGroups | issue_groups | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, problemTypeId: text, createdAt: text, updatedAt: text |  |
| groupMembers | group_members | groupId: text, caseId: text, detachedAt: text |  |
| acceptedSubmissions | accepted_submissions | courseId: text, termId: text, classroomId: text, labId: text, labAssignmentId: text, assignmentId: text, assignmentVersionId: text, workspaceId: text, studentEmail: text, acceptedAt: text |  |
