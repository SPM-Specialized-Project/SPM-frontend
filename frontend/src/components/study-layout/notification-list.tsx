import type { CodePulseIssueNotification } from '@/services/codepulse-api';

import { BellIcon } from './notification-icons';

const issueNames: Record<string, string> = {
  INFINITE_RECURSION: 'Đệ quy vô hạn',
  POINTER_MEMORY_LEAK: 'Lỗi con trỏ hoặc quản lý bộ nhớ',
  BOUNDARY_FAILURE: 'Lỗi điều kiện biên',
};

const failureNames: Record<string, string> = {
  WRONG_ANSWER: 'Sai kết quả',
  COMPILE_ERROR: 'Lỗi biên dịch',
  RUNTIME_ERROR: 'Lỗi thực thi',
  TIME_LIMIT_EXCEEDED: 'Quá thời gian',
  MEMORY_LIMIT_EXCEEDED: 'Vượt giới hạn bộ nhớ',
  OUTPUT_LIMIT_EXCEEDED: 'Vượt giới hạn đầu ra',
  FAILED: 'Kiểm thử thất bại',
};

export function NotificationList({ notifications, onRead, canMarkRead }: {
  notifications: CodePulseIssueNotification[];
  onRead: (notification: CodePulseIssueNotification) => void;
  canMarkRead: boolean;
}) {
  if (notifications.length === 0) {
    return <div className="flex h-full flex-col items-center justify-center p-8 text-center"><BellIcon /><p className="mt-4 text-gray-500">Bạn không có thông báo nào</p></div>;
  }
  return <div className="divide-y divide-gray-100">{notifications.map((notification) => {
    const resolved = notification.status === 'RESOLVED';
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(notification.updatedAt).getTime()) / 60000));
    if (notification.notificationType === 'GROUP') {
      return (
        <div key={notification.id} className={`p-4 ${canMarkRead && !notification.isRead ? 'bg-blue-50/30' : ''}`}>
          <div className="flex items-start gap-2 text-sm">
            <span className="rounded bg-amber-100 px-2 py-1 font-semibold text-amber-800">Nhóm vấn đề</span>
            <span className="min-w-0 flex-1 font-semibold text-gray-800">{issueNames[notification.problemTypeId] ?? 'Vấn đề học tập'}</span>
            <span className="whitespace-nowrap text-xs text-gray-500">{minutes}m trước</span>
          </div>
          <p className="mt-2 text-sm text-gray-700">{notification.memberCount ?? 0} ca trong nhóm</p>
          {canMarkRead && <p className="mt-1 text-xs text-gray-500">{notification.isRead ? 'Đã đọc' : 'Chưa đọc'}</p>}
          <div className="mt-3 flex items-center justify-between gap-2 text-sm">
            <span className="text-gray-700">{notification.problemName}</span>
            <button type="button" onClick={() => onRead(notification)} className="font-semibold text-blue-700 hover:underline">Xem nhóm</button>
          </div>
        </div>
      );
    }
    return (
      <div key={notification.id} className={`p-4 ${canMarkRead && !notification.isRead ? 'bg-blue-50/30' : ''}`}>
        <div className="flex items-start gap-2 text-sm">
          <span className={`inline-flex h-12 w-36 shrink-0 items-center justify-center break-all rounded px-2 py-1 text-center text-xs font-semibold ${resolved ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
            {resolved ? 'Đã giải quyết' : notification.id}
          </span>
          <span className="min-w-0 flex-1 font-semibold text-gray-800">{issueNames[notification.problemTypeId] ?? 'Vấn đề học tập'}</span>
          <span className="whitespace-nowrap text-xs text-gray-500">{minutes}m trước</span>
        </div>
        <p className="mt-2 text-sm text-gray-700">{notification.studentName} ({notification.studentId ?? 'Chưa có mã sinh viên'})</p>
        {canMarkRead && <p className="mt-1 text-xs text-gray-500">{notification.isRead ? 'Đã đọc' : 'Chưa đọc'}</p>}
        <p className="mt-2 text-sm">
          {resolved ? (
            <span className="text-green-700">{notification.hiddenTestSummary
              ? `Đã pass ${notification.hiddenTestSummary.passed}/${notification.hiddenTestSummary.total} test ẩn`
              : 'Chưa có kết quả test ẩn'}</span>
          ) : (
            <span className="rounded bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
              {notification.status === 'DISMISSED' ? 'Đã bỏ qua' : failureNames[notification.failureStatus ?? ''] ?? 'Chưa xác định lỗi kiểm thử'}
            </span>
          )}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2 text-sm">
          <span className="text-gray-700">{notification.problemName}</span>
          <button type="button" onClick={() => onRead(notification)} className="font-semibold text-blue-700 hover:underline">Chi tiết</button>
        </div>
      </div>
    );
  })}</div>;
}
