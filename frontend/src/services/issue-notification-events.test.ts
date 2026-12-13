// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';

import { apiClient } from './api-client';
import { codePulseApi } from './codepulse-api';
import { ISSUE_NOTIFICATION_READ_EVENT } from './issue-notification-events';

vi.mock('./api-client', () => ({
  apiClient: { post: vi.fn() },
  request: (callback: () => Promise<unknown>) => callback(),
}));
afterEach(() => { vi.resetAllMocks(); });

it('refreshes notification consumers only after a durable receipt succeeds', async () => {
  const changed = vi.fn();
  window.addEventListener(ISSUE_NOTIFICATION_READ_EVENT, changed);
  try {
    vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('receipt not saved'));
    await expect(codePulseApi.markIssueNotificationRead('case-1')).rejects.toThrow('receipt not saved');
    expect(changed).not.toHaveBeenCalled();
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { read: true }, status: 200 });
    await codePulseApi.markIssueNotificationRead('group-1', ['member-1']);
    expect(apiClient.post).toHaveBeenLastCalledWith('/codepulse/issue-notifications/group-1/read', { visibleMemberIds: ['member-1'] });
    expect(changed).toHaveBeenCalledOnce();
  } finally {
    window.removeEventListener(ISSUE_NOTIFICATION_READ_EVENT, changed);
  }
});
