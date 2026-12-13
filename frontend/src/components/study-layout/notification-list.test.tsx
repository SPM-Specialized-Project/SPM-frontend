// @vitest-environment jsdom
/* eslint-disable testing-library/no-unnecessary-act -- This test uses React's root directly. */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import type { CodePulseIssueNotification } from '@/services/codepulse-api';

import { NotificationList } from './notification-list';

it('shows issue information without marking it read until Chi tiết is clicked', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const notification: CodePulseIssueNotification = {
    id: 'issue-1', classroomId: 'class-1', problemTypeId: 'BOUNDARY_FAILURE',
    status: 'ACTIVE', updatedAt: new Date().toISOString(), isRead: false,
    studentName: 'Nguyễn Văn A', studentId: '123', problemName: 'Danh sách',
    failureStatus: 'RUNTIME_ERROR', hiddenTestSummary: null,
  };
  const onRead = vi.fn();
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(<NotificationList notifications={[notification]} onRead={onRead} canMarkRead />));
  expect(container.textContent).toContain('Nguyễn Văn A (123)');
  expect(container.textContent).toContain('Lỗi thực thi');
  expect(onRead).not.toHaveBeenCalled();
  await act(async () => container.querySelector('button')?.click());
  expect(onRead).toHaveBeenCalledWith(notification);

  await act(async () => root.render(<NotificationList notifications={[{ ...notification, status: 'RESOLVED', hiddenTestSummary: null }]} onRead={onRead} canMarkRead />));
  expect(container.textContent).toContain('Đã giải quyết');
  expect(container.textContent).toContain('Chưa có kết quả test ẩn');
  await act(async () => root.render(<NotificationList notifications={[{ ...notification, status: 'RESOLVED', hiddenTestSummary: { passed: 3, total: 3 } }]} onRead={onRead} canMarkRead />));
  expect(container.textContent).toContain('Đã pass 3/3 test ẩn');
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
