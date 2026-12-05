import useLockBodyScroll from '@/hooks/use-lock-body-scroll';
import type { CodePulseIssueNotification } from '@/services/codepulse-api';

import { BellIcon } from './notification-icons';
import { NotificationList } from './notification-list';

type NotificationPopupProps = {
  isOpen: boolean;
  onClose: () => void;
  notifications: CodePulseIssueNotification[];
  error: string | null;
  onRetry: () => void;
  onRead: (notification: CodePulseIssueNotification) => void;
  canMarkRead: boolean;
};

const NotificationPopup = ({ isOpen, onClose, notifications, error, onRetry, onRead, canMarkRead }: NotificationPopupProps) => {
  useLockBodyScroll(isOpen);
  if (!isOpen) return null;

  const unreadCount = notifications.filter((notification) => !notification.isRead).length;
  return (
    <>
      <div className="fixed inset-0 z-[97] bg-black/20" onClick={onClose} />
      <div className="fixed right-4 top-24 z-[99] flex h-[calc(100vh-120px)] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center gap-2 border-b border-gray-200 p-4">
          <BellIcon /><h2 className="text-lg font-bold text-gray-800">Thông báo</h2>
          {canMarkRead && unreadCount > 0 && <span className="flex size-6 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">{unreadCount}</span>}
        </div>
        {/* <button onClick={() => setShowSettings((value) => !value)} title="Cài đặt thông báo"><SettingsIcon /></button>
            {showSettings && <NotificationSettings />} */}
        {error && <div role="alert" className="p-4 text-sm text-red-600">{error} <button type="button" className="font-semibold underline" onClick={onRetry}>Thử lại</button></div>}
        <div className="flex-1 overflow-y-auto"><NotificationList notifications={notifications} onRead={onRead} canMarkRead={canMarkRead} /></div>
      </div>
    </>
  );
};

/*
function NotificationSettings() {
  const labels = ['Thông báo bài nộp', 'Thông báo điểm số', 'Thông báo tài liệu', 'Thông báo hệ thống'];
  return <div><h3>Cài đặt thông báo</h3>{labels.map((label) => <label key={label}>{label}<input type="checkbox" defaultChecked /></label>)}</div>;
}
*/

export default NotificationPopup;
