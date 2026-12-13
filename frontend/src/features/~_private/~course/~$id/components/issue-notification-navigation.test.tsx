// @vitest-environment jsdom
/* eslint-disable testing-library/no-unnecessary-act -- These tests use React's root directly. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IssueCasesPanel } from './issue-cases-panel';

const api = vi.hoisted(() => ({
  listIssueCases: vi.fn(),
  listAssessments: vi.fn(),
  listIssueGroups: vi.fn(),
  getIssueGroup: vi.fn(),
  markIssueNotificationRead: vi.fn(),
  detachIssueGroupMember: vi.fn(),
  updateIssueCase: vi.fn(),
  subscribeIssueUpdates: vi.fn(),
}));
vi.mock('@/services/codepulse-api', () => ({ codePulseApi: api }));

const issue = {
  id: 'case-1', classroomId: 'class-1', studentEmail: 'one@example.test', episodeNumber: 1,
  assignmentVersionId: 'v1', problemTypeId: 'BOUNDARY_FAILURE',
  problemType: { id: 'BOUNDARY_FAILURE', name: 'Boundary failure' }, status: 'ACTIVE',
  updatedAt: '2026-01-01T00:00:00Z', relatedTestCaseIds: [],
  evidence: [{ id: 'evidence-1', rationale: 'Bằng chứng đã tải', references: [], snapshotId: 'snapshot-1' }],
};
const group = {
  id: 'group-1', classroomId: 'class-1', problemTypeId: 'BOUNDARY_FAILURE',
  members: [
    { ...issue, membershipId: 'member-1', isNew: false },
    { ...issue, id: 'case-2', studentEmail: 'two@example.test', membershipId: 'member-2', isNew: true },
  ],
};

describe('issue notification navigation', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    api.listIssueCases.mockResolvedValue({ data: { items: [issue] } });
    api.listAssessments.mockResolvedValue({ data: { items: [] } });
    api.listIssueGroups.mockResolvedValue({ data: { items: [group] } });
    api.getIssueGroup.mockResolvedValue({ data: { item: group, canManage: true } });
    api.markIssueNotificationRead.mockResolvedValue({ data: { read: true } });
    api.detachIssueGroupMember.mockResolvedValue({ data: { detached: true } });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
  });

  it('does not mark the list read and opens a case only after its content loads', async () => {
    let resolveCases!: (value: unknown) => void;
    api.listIssueCases.mockReturnValue(new Promise((resolve) => { resolveCases = resolve; }));
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'case', id: 'case-1' }} />));
    expect(api.markIssueNotificationRead).not.toHaveBeenCalled();
    api.markIssueNotificationRead.mockImplementation(async () => {
      expect(container.querySelector('details')?.open).toBe(true);
      expect(container.textContent).toContain('Bằng chứng đã tải');
    });
    await act(async () => resolveCases({ data: { items: [issue] } }));
    expect(api.markIssueNotificationRead).toHaveBeenCalledWith('case-1');
  });

  it('does not mark a case read when its list fails to load', async () => {
    api.listIssueCases.mockRejectedValue(new Error('Không tải được ca'));
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'case', id: 'case-1' }} />));
    expect(container.textContent).toContain('Không tải được ca');
    expect(api.markIssueNotificationRead).not.toHaveBeenCalled();
  });

  it('does not mark a case or group read merely by listing them', async () => {
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" />));
    expect(container.textContent).toContain('Issue cases');
    expect(container.textContent).toContain('Nhóm vấn đề');
    expect(api.markIssueNotificationRead).not.toHaveBeenCalled();
  });

  it('clears case filters and reopens the same notification on a new navigation', async () => {
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" />));
    const statusFilter = container.querySelector('select');
    expect(statusFilter).not.toBeNull();
    await act(async () => {
      if (!statusFilter) return;
      statusFilter.value = 'RESOLVED';
      statusFilter.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.querySelector('#issue-case-case-1')).toBeNull();
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'case', id: 'case-1', requestId: '1' }} />));
    expect(container.querySelector('details')?.open).toBe(true);
    await act(async () => container.querySelector('summary')?.click());
    expect(container.querySelector('details')?.open).toBe(false);
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'case', id: 'case-1', requestId: '2' }} />));
    expect(container.querySelector('details')?.open).toBe(true);
  });

  it('opens the target group beneath the case card and acknowledges only rendered members', async () => {
    api.markIssueNotificationRead.mockImplementation(async () => {
      expect(container.textContent).toContain('two@example.test');
      expect(container.textContent).toContain('Mới');
    });
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'group', id: 'group-1' }} />));
    expect(container.textContent?.indexOf('Issue cases')).toBeLessThan(container.textContent?.indexOf('Nhóm vấn đề') ?? -1);
    expect(api.markIssueNotificationRead).toHaveBeenCalledWith('group-1', ['member-1', 'member-2']);
  });

  it('does not mark a group read when its detail fails to load', async () => {
    api.getIssueGroup.mockRejectedValue(new Error('offline'));
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'group', id: 'group-1' }} />));
    expect(container.textContent).toContain('Không thể tải chi tiết nhóm vấn đề');
    expect(api.markIssueNotificationRead).not.toHaveBeenCalled();
  });

  it('refreshes an open group when new members arrive', async () => {
    const earlier = { ...group, updatedAt: '2026-01-01T00:00:00Z', members: [group.members[0]] };
    const updated = { ...group, updatedAt: '2026-01-02T00:00:00Z' };
    api.listIssueGroups
      .mockResolvedValueOnce({ data: { items: [earlier] } })
      .mockResolvedValue({ data: { items: [updated] } });
    api.getIssueGroup
      .mockResolvedValueOnce({ data: { item: earlier, canManage: true } })
      .mockResolvedValue({ data: { item: updated, canManage: true } });
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'group', id: 'group-1' }} />));
    expect(container.textContent).not.toContain('two@example.test');
    await act(async () => api.subscribeIssueUpdates.mock.calls[1][1]());
    expect(container.textContent).toContain('two@example.test');
    expect(container.textContent).toContain('Mới');
    expect(api.markIssueNotificationRead).toHaveBeenLastCalledWith('group-1', ['member-1', 'member-2']);
  });

  it('lets an administrator inspect a group without receipts or member management', async () => {
    api.getIssueGroup.mockResolvedValue({ data: { item: group, canManage: false } });
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" canManage={false} issueTarget={{ classroomId: 'class-1', type: 'group', id: 'group-1' }} />));
    expect(container.textContent).toContain('two@example.test');
    expect(container.textContent).not.toContain('Tách khỏi nhóm');
    expect(api.markIssueNotificationRead).not.toHaveBeenCalled();
  });

  it('detaches a member and refreshes the group without removing the individual case', async () => {
    api.getIssueGroup
      .mockResolvedValueOnce({ data: { item: group, canManage: true } })
      .mockResolvedValueOnce({ data: { item: { ...group, members: [group.members[1]] }, canManage: true } });
    await act(async () => root.render(<IssueCasesPanel classroomId="class-1" issueTarget={{ classroomId: 'class-1', type: 'group', id: 'group-1' }} />));
    const detachButton = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Tách khỏi nhóm');
    expect(detachButton).toBeDefined();
    await act(async () => detachButton?.click());
    expect(api.detachIssueGroupMember).toHaveBeenCalledWith('group-1', 'case-1');
    expect(container.querySelector('#issue-case-case-1')).not.toBeNull();
    expect(container.querySelector('#issue-group-group-1')?.textContent).not.toContain('one@example.test');
  });
});
