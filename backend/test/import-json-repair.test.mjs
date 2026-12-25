import assert from 'node:assert/strict';
import test from 'node:test';
import { repairLegacyAssignmentParents, validateImport } from '../database/import-json.mjs';

test('repairs deleted assignment parents as archived tombstones and preserves versions', () => {
  const data = {
    classrooms: [{ id: 'class-1' }],
    assignments: [],
    assignmentVersions: [
      { id: 'old-v1', assignmentId: 'deleted-assignment', classroomId: 'class-1', version: 1, title: 'Older title', language: 'PYTHON', status: 'PUBLISHED' },
      { id: 'old-v2', assignmentId: 'deleted-assignment', classroomId: 'class-1', version: 2, title: 'Latest title', runtime: 'PYTHON', status: 'PUBLISHED' },
    ],
  };
  const originalVersions = structuredClone(data.assignmentVersions);

  const repaired = repairLegacyAssignmentParents(data);

  assert.equal(repaired.length, 1);
  assert.deepEqual(repaired[0], {
    id: 'deleted-assignment',
    classroomId: 'class-1',
    title: 'Latest title',
    status: 'ARCHIVED',
    legacyDeleted: true,
    legacyRecovery: {
      reason: 'assignment-parent-missing-with-retained-versions',
      versionIds: ['old-v2', 'old-v1'],
    },
    runtime: 'PYTHON',
  });
  assert.deepEqual(data.assignmentVersions, originalVersions);
  assert.deepEqual(validateImport(data), []);
});

test('does not invent a parent when version records disagree about their classroom', () => {
  const data = {
    classrooms: [{ id: 'class-1' }, { id: 'class-2' }],
    assignments: [],
    assignmentVersions: [
      { id: 'old-v1', assignmentId: 'ambiguous-assignment', classroomId: 'class-1', version: 1 },
      { id: 'old-v2', assignmentId: 'ambiguous-assignment', classroomId: 'class-2', version: 2 },
    ],
  };

  assert.deepEqual(repairLegacyAssignmentParents(data), []);
  assert.ok(validateImport(data).some((error) => error.includes('ambiguous-assignment has no assignments parent')));
});
