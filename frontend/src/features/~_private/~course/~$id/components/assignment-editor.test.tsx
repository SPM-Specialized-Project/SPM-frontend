// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import {
  // eslint-disable-next-line testing-library/no-manual-cleanup -- Vitest globals are disabled.
  cleanup, fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { codePulseApi, type CodePulseAssignment, type CodePulseAssignmentVersion } from '@/services/codepulse-api';

import { AssignmentEditor } from './assignment-editor';

vi.mock('@/services/codepulse-api', async (original) => ({
  ...await original<typeof import('@/services/codepulse-api')>(),
  codePulseApi: {
    listAssignments: vi.fn(), listPublishedAssignmentVersions: vi.fn(),
    updateAssignment: vi.fn(), publishAssignment: vi.fn(),
  },
}));
vi.mock('./monaco-code-editor', () => ({ MonacoCodeEditor: () => null }));
afterEach(cleanup);

it('refreshes published versions after publication without a page reload', async () => {
  const assignment = {
    id: 'echo', classroomId: 'class-1', title: 'Echo', status: 'PUBLISHED', runtime: 'PYTHON',
    description: 'Echo input', constraints: '', inputFormat: 'one line', outputFormat: 'same line',
    referenceSolution: 'print(input())', cpuTimeLimitMs: 1000, memoryLimitMb: 128,
    verificationStatus: 'VERIFIED', verifiedAt: '2026-12-10T00:00:00Z', verifiedBy: 'lecturer@gmail.com',
    testCases: [], comparator: { normalizeLineEndings: true, trimTrailingNewline: true },
  } as CodePulseAssignment;
  const version = (number: number) => ({ id: `echo-v${number}`, assignmentId: 'echo',
    classroomId: 'class-1', version: number, title: 'Echo', status: 'PUBLISHED',
    publishedAt: '2026-12-10T00:00:00Z', testCases: [] }) as unknown as CodePulseAssignmentVersion;
  vi.mocked(codePulseApi.listAssignments).mockResolvedValue({ data: { items: [assignment] } } as never);
  vi.mocked(codePulseApi.listPublishedAssignmentVersions)
    .mockResolvedValueOnce({ data: { items: [version(1)] } } as never)
    .mockResolvedValue({ data: { items: [version(1), version(2)] } } as never);
  vi.mocked(codePulseApi.updateAssignment).mockResolvedValue({ data: { item: assignment } } as never);
  vi.mocked(codePulseApi.publishAssignment).mockResolvedValue({ data: { item: assignment } } as never);
  render(<AssignmentEditor classroomId="class-1" canEdit />);
  expect(await screen.findByText('Version 1', { exact: true })).toBeVisible();
  await waitFor(() => expect(screen.getByLabelText('Title', { exact: true })).toHaveValue('Echo'));
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(codePulseApi.publishAssignment).toHaveBeenCalled());
  expect(await screen.findByText('Version 2', { exact: true })).toBeVisible();
  expect(codePulseApi.listPublishedAssignmentVersions).toHaveBeenCalledTimes(2);
});
