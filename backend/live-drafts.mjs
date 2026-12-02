// Live drafts are intentionally process-local and never written to workspace storage.
const PRESENCE_TIMEOUT_MS = 12_000;

export function createLiveDrafts({ presenceTimeoutMs = PRESENCE_TIMEOUT_MS } = {}) {
  const drafts = new Map();
  const listeners = new Map();
  const revisions = new Map();
  const expiryTimers = new Map();

  const emit = (workspaceId, event) => {
    for (const listener of listeners.get(workspaceId) ?? []) listener(event);
  };

  const end = (workspaceId, reason = 'ended') => {
    const timer = expiryTimers.get(workspaceId);
    if (timer) clearTimeout(timer);
    expiryTimers.delete(workspaceId);
    if (!drafts.has(workspaceId)) return;
    drafts.delete(workspaceId);
    emit(workspaceId, reason === 'disconnected'
      ? { type: 'disconnected' }
      : { type: 'ended', reason });
  };

  const scheduleExpiry = (workspaceId, publisherId) => {
    const previousTimer = expiryTimers.get(workspaceId);
    if (previousTimer) clearTimeout(previousTimer);

    const draft = drafts.get(workspaceId);
    if (!draft || draft.publisherId !== publisherId) {
      expiryTimers.delete(workspaceId);
      return;
    }

    const delay = Math.max(1, draft.lastSeenAt + presenceTimeoutMs - Date.now());
    const timer = setTimeout(() => {
      if (expiryTimers.get(workspaceId) === timer) expiryTimers.delete(workspaceId);
      const currentDraft = drafts.get(workspaceId);
      if (!currentDraft || currentDraft.publisherId !== publisherId) return;
      if (Date.now() - currentDraft.lastSeenAt < presenceTimeoutMs) {
        scheduleExpiry(workspaceId, publisherId);
        return;
      }
      end(workspaceId, 'disconnected');
    }, delay);
    timer.unref?.();
    expiryTimers.set(workspaceId, timer);
  };

  const current = (workspaceId) => {
    const draft = drafts.get(workspaceId);
    if (draft && Date.now() - draft.lastSeenAt >= presenceTimeoutMs) {
      end(workspaceId, 'disconnected');
      return null;
    }
    return draft ?? null;
  };

  return {
    current,
    publish(workspaceId, publisherId, sourceCode, claim = false) {
      const previous = current(workspaceId);
      if (previous && previous.publisherId !== publisherId && !claim) return null;
      const now = Date.now();
      const draft = {
        workspaceId,
        publisherId,
        sourceCode,
        revision: (revisions.get(workspaceId) ?? 0) + 1,
        updatedAt: new Date(now).toISOString(),
        lastSeenAt: now,
      };
      revisions.set(workspaceId, draft.revision);
      drafts.set(workspaceId, draft);
      scheduleExpiry(workspaceId, publisherId);
      emit(workspaceId, { type: 'draft', draft });
      return draft;
    },
    heartbeat(workspaceId, publisherId) {
      const draft = current(workspaceId);
      if (!draft || draft.publisherId !== publisherId) return false;
      draft.lastSeenAt = Date.now();
      scheduleExpiry(workspaceId, publisherId);
      return true;
    },
    leave(workspaceId, publisherId) {
      if (current(workspaceId)?.publisherId === publisherId) end(workspaceId, 'disconnected');
    },
    end,
    endLab(labId) {
      for (const [workspaceId, draft] of drafts) {
        if (draft.labId === labId) end(workspaceId, 'lab-ended');
      }
    },
    endStudent(classroomId, studentEmail) {
      for (const [workspaceId, draft] of drafts) {
        if (draft.classroomId === classroomId && draft.studentEmail === studentEmail) end(workspaceId, 'forbidden');
      }
    },
    tagLab(workspaceId, labId) {
      const draft = drafts.get(workspaceId);
      if (draft) draft.labId = labId;
    },
    tagOwner(workspaceId, classroomId, studentEmail) {
      const draft = drafts.get(workspaceId);
      if (draft) Object.assign(draft, { classroomId, studentEmail });
    },
    subscribe(workspaceId, listener) {
      const group = listeners.get(workspaceId) ?? new Set();
      group.add(listener);
      listeners.set(workspaceId, group);
      return () => {
        group.delete(listener);
        if (group.size === 0) listeners.delete(workspaceId);
      };
    },
  };
}
