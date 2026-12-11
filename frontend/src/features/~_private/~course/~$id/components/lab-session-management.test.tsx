// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import {
  // eslint-disable-next-line testing-library/no-manual-cleanup -- Vitest globals are disabled.
  cleanup, fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { codePulseApi, type CodePulseClassroom } from '@/services/codepulse-api';

import { LabSessionManagement } from './lab-session-management';

vi.mock('@/services/codepulse-api', () => ({ codePulseApi: {
  listLabs: vi.fn(), listPublishedAssignmentVersions: vi.fn(),
  listLiveWorkspaces: vi.fn(), listLabSubmissions: vi.fn(),
} }));
vi.mock('./student-lab-workspace', () => ({ StudentLabWorkspace: () => null }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('loads live inspection and submissions only for the single expanded LAB', async () => {
  const labs = Array.from({ length: 100 }, (_, index) => ({
    id: `lab-${index}`, name: `LAB ${index}`, status: 'LIVE',
    startAt: '2026-12-11T00:00:00Z', endAt: '2026-12-11T12:00:00Z', assignments: [],
  }));
  vi.mocked(codePulseApi.listLabs).mockResolvedValue({ data: { items: labs } } as never);
  vi.mocked(codePulseApi.listPublishedAssignmentVersions).mockResolvedValue({ data: { items: [] } } as never);
  vi.mocked(codePulseApi.listLiveWorkspaces).mockResolvedValue({ data: { items: [], live: true } } as never);
  vi.mocked(codePulseApi.listLabSubmissions).mockResolvedValue({ data: { items: [] } } as never);
  render(<LabSessionManagement role="lecturer" classrooms={[{ id: 'class-1', name: 'Class' } as CodePulseClassroom]} />);
  const first = await screen.findByRole('button', { name: 'Chi tiết LAB 0', exact: true });
  expect(codePulseApi.listLiveWorkspaces).not.toHaveBeenCalled();
  expect(codePulseApi.listLabSubmissions).not.toHaveBeenCalled();
  fireEvent.click(first);
  await waitFor(() => expect(codePulseApi.listLabSubmissions).toHaveBeenCalledTimes(1));
  expect(codePulseApi.listLiveWorkspaces).toHaveBeenCalledWith('class-1', 'lab-0');
  fireEvent.click(screen.getByRole('button', { name: 'Chi tiết LAB 1', exact: true }));
  await waitFor(() => expect(codePulseApi.listLabSubmissions).toHaveBeenCalledTimes(2));
  expect(first).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getAllByRole('region', { name: 'Xem mã trực tiếp' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Chi tiết LAB 1', exact: true }));
  expect(screen.queryByRole('region', { name: 'Xem mã trực tiếp' })).not.toBeInTheDocument();
});
