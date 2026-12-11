// A receipt is announced only after the server confirms persistence. Consumers
// reload their own authorized list so case/group receipts remain independent.
export const ISSUE_NOTIFICATION_READ_EVENT = 'codepulse:issue-notification-read';
