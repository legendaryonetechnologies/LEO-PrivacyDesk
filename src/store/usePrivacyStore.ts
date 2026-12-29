import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  ActivityEvent,
  AppSettings,
  ApprovalDecision,
  AuditLogRecord,
  ConsentLedgerRecord,
  DatabaseState,
  DataInventoryRecord,
  NotificationItem,
  PrivacyRequestRecord,
  RequestStage,
  ReviewDraftRecord,
  SearchTaskRecord,
  SendingLabel,
  UserRole,
} from '../types/domain';
import { createSeedDatabase, SCHEMA_VERSION } from '../data/seedData';
import { elapsedDaysBetween, generateId, nextRefNumber } from '../lib/utils';
import { validateBackupIntegrity } from '../lib/validation';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info' | 'warning';
}

interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

interface PrivacyStore extends DatabaseState {
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Session & Theme
  setActiveRole: (role: UserRole) => void;
  setActiveUser: (userId: string) => void;
  toggleTheme: () => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearReadNotifications: () => void;

  // 01. Data Inventory & Owners
  createInventory: (
    data: Omit<DataInventoryRecord, 'id' | 'archived' | 'createdAt' | 'updatedAt' | 'revisions'>
  ) => ActionResult;
  updateInventory: (
    id: string,
    updates: Partial<Omit<DataInventoryRecord, 'id' | 'createdAt' | 'revisions'>>,
    reason?: string
  ) => ActionResult;
  toggleArchiveInventory: (id: string) => ActionResult;

  // 02. Consent Record Ledger (append-only)
  appendConsentEntry: (
    data: Omit<ConsentLedgerRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'recordedByUserId'>
  ) => ActionResult;
  markConsentDisputed: (id: string, note: string) => ActionResult;

  // 03. Request Intake & Lifecycle
  createRequest: (
    data: Omit<
      PrivacyRequestRecord,
      'id' | 'archived' | 'comments' | 'revisions' | 'createdAt' | 'updatedAt' | 'closedAt' | 'ruleSnapshot' | 'status'
    > & { status?: RequestStage }
  ) => ActionResult;
  updateRequest: (
    id: string,
    updates: Partial<Omit<PrivacyRequestRecord, 'id' | 'createdAt' | 'revisions' | 'comments'>>,
    reason?: string
  ) => ActionResult;
  transitionRequestStage: (id: string, nextStage: RequestStage, note?: string) => ActionResult;
  addRequestComment: (requestId: string, body: string) => ActionResult;
  toggleArchiveRequest: (id: string) => ActionResult;

  // 04. Tasks & Search Log
  createTask: (
    data: Omit<SearchTaskRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt' | 'completedDate'>
  ) => ActionResult;
  updateTask: (
    id: string,
    updates: Partial<Omit<SearchTaskRecord, 'id' | 'refId' | 'createdAt'>>
  ) => ActionResult;
  toggleArchiveTask: (id: string) => ActionResult;

  // 05. Review & Response Draft
  createReviewDraft: (
    data: Omit<ReviewDraftRecord, 'id' | 'refId' | 'archived' | 'version' | 'reviewedAt' | 'revisions' | 'createdAt' | 'updatedAt'>
  ) => ActionResult;
  updateReviewDraft: (
    id: string,
    updates: {
      draftResponse?: string;
      redactionNote?: string;
      reviewerId?: string;
      sendingLabel?: SendingLabel;
    }
  ) => ActionResult;
  decideReview: (
    id: string,
    decision: ApprovalDecision,
    redactionNote: string,
    sendingLabel?: SendingLabel
  ) => ActionResult;
  toggleArchiveReview: (id: string) => ActionResult;

  // 06. Audit & Reporting
  createAuditEntry: (
    data: Omit<AuditLogRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'actorName' | 'elapsedDays'>
  ) => ActionResult;

  // Bulk import helpers (inventory / consents)
  bulkImportInventory: (
    rows: Array<{
      refId?: string;
      recordCategory: string;
      systemLabel: string;
      owningDepartmentId: string;
      dataDescription: string;
      retentionLabel: string;
      responsibleUserId: string;
      status?: DataInventoryRecord['status'];
      sensitivityTier?: DataInventoryRecord['sensitivityTier'];
    }>
  ) => { added: number; skipped: number; errors: string[] };

  // Settings & Data Management
  updateSettings: (partial: Partial<AppSettings>) => void;
  addDictionaryItem: (key: keyof AppSettings['dictionaries'], value: string) => ActionResult;
  removeDictionaryItem: (key: keyof AppSettings['dictionaries'], value: string) => void;
  restoreBackup: (raw: unknown) => ActionResult;
  resetDemoData: () => void;
}

function getActor(state: DatabaseState) {
  const user = state.staff.find((s) => s.id === state.activeUserId) ?? state.staff[0];
  return {
    id: user?.id ?? 'usr_divya',
    name: user?.name ?? 'Demo Admin',
    role: state.activeRole,
  };
}

function makeActivity(
  state: DatabaseState,
  module: ActivityEvent['module'],
  action: string,
  entityRefId: string,
  detail: string,
  entityId?: string
): ActivityEvent {
  const actor = getActor(state);
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    module,
    action,
    entityRefId,
    entityId,
    detail,
  };
}

function makeNotification(
  title: string,
  message: string,
  type: NotificationItem['type'],
  link?: string
): NotificationItem {
  return {
    id: generateId('ntf'),
    title,
    message,
    type,
    createdAt: new Date().toISOString(),
    read: false,
    link,
  };
}

const STORAGE_KEY = 'leo_privacydesk_state_v1';

export const usePrivacyStore = create<PrivacyStore>()(
  persist(
    (set, get) => ({
      ...createSeedDatabase(),
      toasts: [],

      pushToast: (toast) => {
        const id = generateId('toast');
        set((s) => ({ toasts: [...s.toasts.slice(-4), { ...toast, id }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 4200);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      setActiveRole: (role) => {
        const s = get();
        const evt = makeActivity(
          s,
          'settings',
          'Switched demo role',
          role,
          `Simulated UI role switched to ${role}.`
        );
        set({ activeRole: role, activity: [evt, ...s.activity].slice(0, 200) });
      },

      setActiveUser: (userId) => {
        const user = get().staff.find((u) => u.id === userId);
        if (!user) return;
        set({ activeUserId: user.id, activeRole: user.role });
      },

      toggleTheme: () => {
        const s = get();
        const nextTheme = s.settings.theme === 'dark' ? 'light' : 'dark';
        set({ settings: { ...s.settings, theme: nextTheme } });
      },

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),

      clearReadNotifications: () =>
        set((s) => ({
          notifications: s.notifications.filter((n) => !n.read),
        })),

      // 01. INVENTORY
      createInventory: (data) => {
        const s = get();
        if (s.inventory.some((r) => r.refId.toLowerCase() === data.refId.toLowerCase())) {
          return { ok: false, error: `Reference ID "${data.refId}" already exists.` };
        }
        const now = new Date().toISOString();
        const actor = getActor(s);
        const rec: DataInventoryRecord = {
          ...data,
          id: generateId('inv'),
          archived: false,
          createdAt: now,
          updatedAt: now,
          revisions: [
            {
              version: 1,
              changedAt: now,
              changedBy: actor.name,
              summary: 'Initial inventory record registered',
              snapshot: { status: data.status, retentionLabel: data.retentionLabel },
            },
          ],
        };
        const evt = makeActivity(
          s,
          'inventory',
          'Created inventory record',
          rec.refId,
          `Added ${rec.recordCategory} (${rec.systemLabel}).`,
          rec.id
        );
        set({
          inventory: [rec, ...s.inventory],
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id: rec.id };
      },

      updateInventory: (id, updates, reason = 'Updated inventory fields') => {
        const s = get();
        const existing = s.inventory.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Inventory record not found.' };
        if (
          updates.refId &&
          updates.refId.toLowerCase() !== existing.refId.toLowerCase() &&
          s.inventory.some((r) => r.refId.toLowerCase() === updates.refId!.toLowerCase())
        ) {
          return { ok: false, error: `Reference ID "${updates.refId}" is already in use.` };
        }
        const now = new Date().toISOString();
        const actor = getActor(s);
        const updated: DataInventoryRecord = {
          ...existing,
          ...updates,
          updatedAt: now,
          revisions: [
            ...existing.revisions,
            {
              version: existing.revisions.length + 1,
              changedAt: now,
              changedBy: actor.name,
              summary: reason,
              snapshot: {
                status: updates.status ?? existing.status,
                retentionLabel: updates.retentionLabel ?? existing.retentionLabel,
              },
            },
          ],
        };
        const evt = makeActivity(s, 'inventory', 'Updated inventory record', updated.refId, reason, id);
        set({
          inventory: s.inventory.map((r) => (r.id === id ? updated : r)),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id };
      },

      toggleArchiveInventory: (id) => {
        const s = get();
        const existing = s.inventory.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Record not found.' };
        const archived = !existing.archived;
        const status = archived ? 'Archived' : 'Active';
        const now = new Date().toISOString();
        const evt = makeActivity(
          s,
          'inventory',
          archived ? 'Archived inventory record' : 'Restored inventory record',
          existing.refId,
          `${existing.recordCategory} marked ${status}.`,
          id
        );
        set({
          inventory: s.inventory.map((r) =>
            r.id === id ? { ...r, archived, status, updatedAt: now } : r
          ),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id };
      },

      // 02. CONSENT LEDGER (Append-only)
      appendConsentEntry: (data) => {
        const s = get();
        const now = new Date().toISOString();
        const actor = getActor(s);
        const refId = nextRefNumber(
          s.settings.numbering.consentPrefix,
          s.consents.map((c) => c.refId)
        );
        const newEntry: ConsentLedgerRecord = {
          ...data,
          id: generateId('cns'),
          refId,
          recordedByUserId: actor.id,
          createdAt: now,
          updatedAt: now,
        };

        // Mark previous linked entry as Superseded to preserve append-only chain
        const consents = s.consents.map((c) => {
          if (data.previousEntryId && c.id === data.previousEntryId && c.status === 'Active') {
            return { ...c, status: 'Superseded' as const, updatedAt: now };
          }
          return c;
        });

        const evt = makeActivity(
          s,
          'consent',
          `Appended consent ${newEntry.consentEntry.toLowerCase()}`,
          newEntry.refId,
          `${newEntry.subjectAlias} · ${newEntry.purposeLabel} (${newEntry.version}).`,
          newEntry.id
        );
        set({
          consents: [newEntry, ...consents],
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id: newEntry.id };
      },

      markConsentDisputed: (id, note) => {
        const s = get();
        const existing = s.consents.find((c) => c.id === id);
        if (!existing) return { ok: false, error: 'Consent entry not found.' };
        const now = new Date().toISOString();
        const evt = makeActivity(
          s,
          'consent',
          'Flagged consent entry disputed',
          existing.refId,
          note || 'Coordinator follow-up required.',
          id
        );
        set({
          consents: s.consents.map((c) =>
            c.id === id ? { ...c, status: 'Disputed', note: note || c.note, updatedAt: now } : c
          ),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id };
      },

      // 03. REQUESTS
      createRequest: (data) => {
        const s = get();
        if (s.requests.some((r) => r.refId.toLowerCase() === data.refId.toLowerCase())) {
          return { ok: false, error: `Request reference "${data.refId}" already exists.` };
        }
        const rt = s.requestTypes.find((t) => t.id === data.requestTypeId);
        if (!rt) return { ok: false, error: 'Selected request type does not exist.' };
        const now = new Date().toISOString();
        const actor = getActor(s);
        const rec: PrivacyRequestRecord = {
          ...data,
          id: generateId('req'),
          status: data.status ?? (data.assignedOwnerId ? 'Owner Assigned' : 'Intake'),
          ruleSnapshot: {
            typeLabel: rt.label,
            defaultDueDays: rt.defaultDueDays,
            requiresReviewer: rt.requiresReviewer,
          },
          closedAt: null,
          archived: false,
          comments: [],
          revisions: [
            {
              version: 1,
              changedAt: now,
              changedBy: actor.name,
              summary: 'Request registered at intake',
              snapshot: {
                status: data.status ?? 'Owner Assigned',
                configuredDueDate: data.configuredDueDate,
              },
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        const auditRef = nextRefNumber(
          s.settings.numbering.auditPrefix,
          s.audits.map((a) => a.refId)
        );
        const auditEntry: AuditLogRecord = {
          id: generateId('aud'),
          refId: auditRef,
          requestId: rec.id,
          stageChangeLabel: 'Request Registered',
          fromStage: 'New',
          toStage: rec.status,
          dueDate: rec.configuredDueDate,
          closureRecord: 'Open — newly registered',
          exceptionReason: '',
          period: rec.intakeDate.slice(0, 7),
          exportLabel: 'Audit Table Only',
          elapsedDays: 0,
          outcome: 'In Progress',
          actorName: actor.name,
          createdAt: now,
          updatedAt: now,
        };
        const evt = makeActivity(
          s,
          'requests',
          'Registered new request',
          rec.refId,
          `${rec.subjectAlias} · ${rt.label} (due ${rec.configuredDueDate}).`,
          rec.id
        );
        const ntf = makeNotification(
          'New request registered',
          `${rec.refId} (${rec.subjectAlias}) assigned target ${rec.configuredDueDate}.`,
          'info',
          `/requests/${rec.id}`
        );
        set({
          requests: [rec, ...s.requests],
          audits: [auditEntry, ...s.audits],
          activity: [evt, ...s.activity].slice(0, 200),
          notifications: [ntf, ...s.notifications].slice(0, 40),
        });
        return { ok: true, id: rec.id };
      },

      updateRequest: (id, updates, reason = 'Updated request details') => {
        const s = get();
        const existing = s.requests.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Request not found.' };
        const now = new Date().toISOString();
        const actor = getActor(s);
        const updated: PrivacyRequestRecord = {
          ...existing,
          ...updates,
          updatedAt: now,
          revisions: [
            ...existing.revisions,
            {
              version: existing.revisions.length + 1,
              changedAt: now,
              changedBy: actor.name,
              summary: reason,
              snapshot: {
                status: updates.status ?? existing.status,
                configuredDueDate: updates.configuredDueDate ?? existing.configuredDueDate,
                assignedOwnerId: updates.assignedOwnerId ?? existing.assignedOwnerId,
              },
            },
          ],
        };
        const evt = makeActivity(s, 'requests', 'Updated request', updated.refId, reason, id);
        set({
          requests: s.requests.map((r) => (r.id === id ? updated : r)),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id };
      },

      transitionRequestStage: (id, nextStage, note = '') => {
        const s = get();
        const existing = s.requests.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Request not found.' };
        if (existing.status === nextStage) return { ok: true, id };

        // Enforce configurable workflow rules before closing
        if (nextStage === 'Closed') {
          if (s.settings.workflowRules.requireAllTasksCompletedBeforeClose) {
            const openTasks = s.tasks.filter(
              (t) =>
                t.requestId === id &&
                !t.archived &&
                t.status !== 'Completed' &&
                t.status !== 'Cancelled'
            );
            if (openTasks.length > 0) {
              return {
                ok: false,
                error: `Cannot close: ${openTasks.length} linked search task(s) are still open.`,
              };
            }
          }
          if (existing.ruleSnapshot.requiresReviewer) {
            const approvedReview = s.reviews.some(
              (rev) => rev.requestId === id && !rev.archived && rev.approvalDecision === 'Approved'
            );
            if (!approvedReview) {
              return {
                ok: false,
                error: 'Cannot close: this request type requires an Approved review draft first.',
              };
            }
          }
        }

        const now = new Date().toISOString();
        const actor = getActor(s);
        const closedAt = nextStage === 'Closed' || nextStage === 'Rejected' ? now : null;
        const updated: PrivacyRequestRecord = {
          ...existing,
          status: nextStage,
          closedAt,
          demoOutcomeNote: note || existing.demoOutcomeNote,
          updatedAt: now,
          revisions: [
            ...existing.revisions,
            {
              version: existing.revisions.length + 1,
              changedAt: now,
              changedBy: actor.name,
              summary: `Stage moved: ${existing.status} → ${nextStage}${note ? ` (${note})` : ''}`,
              snapshot: { status: nextStage, closedAt },
            },
          ],
        };

        const auditRef = nextRefNumber(
          s.settings.numbering.auditPrefix,
          s.audits.map((a) => a.refId)
        );
        const elapsed = elapsedDaysBetween(existing.intakeDate, closedAt ?? now);
        const auditEntry: AuditLogRecord = {
          id: generateId('aud'),
          refId: auditRef,
          requestId: id,
          stageChangeLabel:
            nextStage === 'Closed'
              ? 'Request Closed (Demo)'
              : nextStage === 'Rejected'
              ? 'Rejected / Duplicate'
              : nextStage === 'On Hold'
              ? 'Exception / Hold Logged'
              : `Moved to ${nextStage}`,
          fromStage: existing.status,
          toStage: nextStage,
          dueDate: existing.configuredDueDate,
          closureRecord:
            nextStage === 'Closed'
              ? `CL · ${note || 'Completed demo workflow'}`
              : nextStage === 'Rejected'
              ? `RJ · ${note || 'Marked rejected'}`
              : `Stage updated to ${nextStage}`,
          exceptionReason: nextStage === 'On Hold' || nextStage === 'Rejected' ? note : '',
          period: now.slice(0, 7),
          exportLabel: nextStage === 'Closed' ? 'Summary PDF Ready' : 'Audit Table Only',
          elapsedDays: elapsed,
          outcome:
            nextStage === 'Closed'
              ? 'Completed'
              : nextStage === 'Rejected'
              ? 'Cancelled'
              : nextStage === 'On Hold'
              ? 'Exception Logged'
              : 'In Progress',
          actorName: actor.name,
          createdAt: now,
          updatedAt: now,
        };

        const evt = makeActivity(
          s,
          'requests',
          `Transitioned stage → ${nextStage}`,
          existing.refId,
          note || `Moved from ${existing.status} to ${nextStage}.`,
          id
        );

        const ntf =
          nextStage === 'Closed' || nextStage === 'On Hold' || nextStage === 'Rejected'
            ? [
                makeNotification(
                  `Request ${nextStage}`,
                  `${existing.refId} moved from ${existing.status} to ${nextStage}.`,
                  nextStage === 'Closed' ? 'success' : 'warning',
                  `/requests/${id}`
                ),
                ...s.notifications,
              ].slice(0, 40)
            : s.notifications;

        set({
          requests: s.requests.map((r) => (r.id === id ? updated : r)),
          audits: [auditEntry, ...s.audits],
          activity: [evt, ...s.activity].slice(0, 200),
          notifications: ntf,
        });
        return { ok: true, id };
      },

      addRequestComment: (requestId, body) => {
        const s = get();
        const trimmed = body.trim();
        if (!trimmed) return { ok: false, error: 'Comment cannot be empty.' };
        const existing = s.requests.find((r) => r.id === requestId);
        if (!existing) return { ok: false, error: 'Request not found.' };
        const actor = getActor(s);
        const now = new Date().toISOString();
        const comment = {
          id: generateId('cmt'),
          authorId: actor.id,
          authorName: actor.name,
          authorRole: actor.role,
          body: trimmed,
          createdAt: now,
        };
        const evt = makeActivity(
          s,
          'requests',
          'Added internal comment',
          existing.refId,
          trimmed.slice(0, 80),
          requestId
        );
        set({
          requests: s.requests.map((r) =>
            r.id === requestId ? { ...r, comments: [...r.comments, comment], updatedAt: now } : r
          ),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id: comment.id };
      },

      toggleArchiveRequest: (id) => {
        const s = get();
        const existing = s.requests.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Request not found.' };
        const archived = !existing.archived;
        const evt = makeActivity(
          s,
          'requests',
          archived ? 'Archived request' : 'Restored request',
          existing.refId,
          `Request ${archived ? 'archived' : 'restored from archive'}.`,
          id
        );
        set({
          requests: s.requests.map((r) =>
            r.id === id ? { ...r, archived, updatedAt: new Date().toISOString() } : r
          ),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id };
      },

      // 04. TASKS
      createTask: (data) => {
        const s = get();
        const req = s.requests.find((r) => r.id === data.requestId);
        if (!req) return { ok: false, error: 'Linked request not found.' };
        const now = new Date().toISOString();
        const refId = nextRefNumber(
          s.settings.numbering.taskPrefix,
          s.tasks.map((t) => t.refId)
        );
        const task: SearchTaskRecord = {
          ...data,
          id: generateId('tsk'),
          refId,
          completedDate: data.status === 'Completed' ? now.slice(0, 10) : null,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        // Auto-advance request to Search In Progress if early
        const requests =
          req.status === 'Intake' || req.status === 'Owner Assigned'
            ? s.requests.map((r) =>
                r.id === req.id ? { ...r, status: 'Search In Progress' as const, updatedAt: now } : r
              )
            : s.requests;
        const evt = makeActivity(
          s,
          'tasks',
          'Created search task',
          task.refId,
          `${task.taskTitle} linked to ${req.refId}.`,
          task.id
        );
        set({
          tasks: [task, ...s.tasks],
          requests,
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id: task.id };
      },

      updateTask: (id, updates) => {
        const s = get();
        const existing = s.tasks.find((t) => t.id === id);
        if (!existing) return { ok: false, error: 'Task not found.' };
        const now = new Date().toISOString();
        const completedDate =
          updates.status === 'Completed'
            ? existing.completedDate ?? now.slice(0, 10)
            : updates.status
            ? null
            : existing.completedDate;
        const updated: SearchTaskRecord = {
          ...existing,
          ...updates,
          completedDate,
          updatedAt: now,
        };
        const evt = makeActivity(
          s,
          'tasks',
          `Updated task (${updated.status})`,
          updated.refId,
          updated.taskTitle,
          id
        );
        set({
          tasks: s.tasks.map((t) => (t.id === id ? updated : t)),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id };
      },

      toggleArchiveTask: (id) => {
        const s = get();
        const existing = s.tasks.find((t) => t.id === id);
        if (!existing) return { ok: false, error: 'Task not found.' };
        const archived = !existing.archived;
        set({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, archived, updatedAt: new Date().toISOString() } : t
          ),
        });
        return { ok: true, id };
      },

      // 05. REVIEWS
      createReviewDraft: (data) => {
        const s = get();
        const req = s.requests.find((r) => r.id === data.requestId);
        if (!req) return { ok: false, error: 'Linked request not found.' };
        const now = new Date().toISOString();
        const actor = getActor(s);
        const refId = nextRefNumber(
          s.settings.numbering.reviewPrefix,
          s.reviews.map((r) => r.refId)
        );
        const review: ReviewDraftRecord = {
          ...data,
          id: generateId('rev'),
          refId,
          version: 1,
          reviewedAt: null,
          archived: false,
          revisions: [
            {
              version: 1,
              changedAt: now,
              changedBy: actor.name,
              summary: 'Initial draft response created',
              snapshot: { approvalDecision: data.approvalDecision, version: 1 },
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        // Move request to Draft Review if it's earlier
        const requests =
          req.status === 'Search In Progress' ||
          req.status === 'Owner Assigned' ||
          req.status === 'Intake'
            ? s.requests.map((r) =>
                r.id === req.id ? { ...r, status: 'Draft Review' as const, updatedAt: now } : r
              )
            : s.requests;
        const evt = makeActivity(
          s,
          'reviews',
          'Created response draft',
          review.refId,
          `Draft prepared for ${req.refId}.`,
          review.id
        );
        const ntf = makeNotification(
          'Draft awaiting review',
          `${review.refId} prepared for ${req.refId}.`,
          'warning',
          `/reviews/${review.id}`
        );
        set({
          reviews: [review, ...s.reviews],
          requests,
          activity: [evt, ...s.activity].slice(0, 200),
          notifications: [ntf, ...s.notifications].slice(0, 40),
        });
        return { ok: true, id: review.id };
      },

      updateReviewDraft: (id, updates) => {
        const s = get();
        const existing = s.reviews.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Review draft not found.' };
        const now = new Date().toISOString();
        const actor = getActor(s);
        const nextVersion = existing.version + 1;
        const updated: ReviewDraftRecord = {
          ...existing,
          ...updates,
          version: nextVersion,
          updatedAt: now,
          revisions: [
            ...existing.revisions,
            {
              version: nextVersion,
              changedAt: now,
              changedBy: actor.name,
              summary: `Updated draft content (v${nextVersion})`,
              snapshot: { approvalDecision: existing.approvalDecision, version: nextVersion },
            },
          ],
        };
        const evt = makeActivity(
          s,
          'reviews',
          'Updated draft version',
          updated.refId,
          `Saved revision v${nextVersion}.`,
          id
        );
        set({
          reviews: s.reviews.map((r) => (r.id === id ? updated : r)),
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id };
      },

      decideReview: (id, decision, redactionNote, sendingLabel) => {
        const s = get();
        const existing = s.reviews.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Review draft not found.' };
        if (
          decision === 'Approved' &&
          s.settings.workflowRules.requireRedactionNoteForApproval &&
          !redactionNote.trim()
        ) {
          return { ok: false, error: 'A redaction note is required before approving this draft.' };
        }
        const now = new Date().toISOString();
        const actor = getActor(s);
        const updated: ReviewDraftRecord = {
          ...existing,
          approvalDecision: decision,
          redactionNote: redactionNote.trim() || existing.redactionNote,
          sendingLabel:
            sendingLabel ??
            (decision === 'Approved'
              ? 'Simulated Dispatch Logged'
              : decision === 'Rejected'
              ? 'Suppressed (Demo Hold)'
              : existing.sendingLabel),
          reviewedAt: now,
          updatedAt: now,
          revisions: [
            ...existing.revisions,
            {
              version: existing.version + 1,
              changedAt: now,
              changedBy: actor.name,
              summary: `Decision recorded: ${decision}`,
              snapshot: { approvalDecision: decision, redactionNote },
            },
          ],
        };

        // Cross-record side effect: update linked request stage
        const req = s.requests.find((r) => r.id === existing.requestId);
        let requests = s.requests;
        if (req) {
          const nextReqStage: RequestStage =
            decision === 'Approved'
              ? 'Approved for Demo Close'
              : decision === 'Rejected'
              ? 'Rejected'
              : 'Draft Review';
          requests = s.requests.map((r) =>
            r.id === req.id
              ? {
                  ...r,
                  status: r.status === 'Closed' ? 'Closed' : nextReqStage,
                  updatedAt: now,
                }
              : r
          );
        }

        const evt = makeActivity(
          s,
          'reviews',
          `Review ${decision}`,
          existing.refId,
          `${existing.refId} marked ${decision}${req ? ` for ${req.refId}` : ''}.`,
          id
        );
        const ntf = makeNotification(
          `Draft ${decision}`,
          `${existing.refId}${req ? ` (${req.refId})` : ''} was marked ${decision} by ${actor.name}.`,
          decision === 'Approved' ? 'success' : 'warning',
          `/reviews/${id}`
        );

        set({
          reviews: s.reviews.map((r) => (r.id === id ? updated : r)),
          requests,
          activity: [evt, ...s.activity].slice(0, 200),
          notifications: [ntf, ...s.notifications].slice(0, 40),
        });
        return { ok: true, id };
      },

      toggleArchiveReview: (id) => {
        const s = get();
        const existing = s.reviews.find((r) => r.id === id);
        if (!existing) return { ok: false, error: 'Review not found.' };
        set({
          reviews: s.reviews.map((r) =>
            r.id === id ? { ...r, archived: !r.archived, updatedAt: new Date().toISOString() } : r
          ),
        });
        return { ok: true, id };
      },

      // 06. AUDIT
      createAuditEntry: (data) => {
        const s = get();
        const req = s.requests.find((r) => r.id === data.requestId);
        const now = new Date().toISOString();
        const actor = getActor(s);
        const refId = nextRefNumber(
          s.settings.numbering.auditPrefix,
          s.audits.map((a) => a.refId)
        );
        const entry: AuditLogRecord = {
          ...data,
          id: generateId('aud'),
          refId,
          actorName: actor.name,
          elapsedDays: req ? elapsedDaysBetween(req.intakeDate, req.closedAt ?? now) : 0,
          createdAt: now,
          updatedAt: now,
        };
        const evt = makeActivity(
          s,
          'audit',
          'Logged audit entry',
          entry.refId,
          `${entry.stageChangeLabel} (${entry.period}).`,
          entry.id
        );
        set({
          audits: [entry, ...s.audits],
          activity: [evt, ...s.activity].slice(0, 200),
        });
        return { ok: true, id: entry.id };
      },

      bulkImportInventory: (rows) => {
        const s = get();
        let added = 0;
        let skipped = 0;
        const errors: string[] = [];
        const existingRefs = new Set(s.inventory.map((i) => i.refId.toLowerCase()));
        const allRefs = s.inventory.map((i) => i.refId);
        const newItems: DataInventoryRecord[] = [];
        const now = new Date().toISOString();
        const actor = getActor(s);

        rows.forEach((row, idx) => {
          if (!row.recordCategory || !row.systemLabel || !row.dataDescription) {
            skipped++;
            errors.push(`Row ${idx + 1}: Missing required category, system label, or description.`);
            return;
          }
          const refId =
            row.refId && row.refId.trim()
              ? row.refId.trim()
              : nextRefNumber(s.settings.numbering.inventoryPrefix, allRefs);
          if (existingRefs.has(refId.toLowerCase())) {
            skipped++;
            errors.push(`Row ${idx + 1}: Duplicate reference ID "${refId}" skipped.`);
            return;
          }
          existingRefs.add(refId.toLowerCase());
          allRefs.push(refId);
          newItems.push({
            id: generateId('inv'),
            refId,
            recordCategory: row.recordCategory,
            systemLabel: row.systemLabel,
            owningDepartmentId: row.owningDepartmentId || s.departments[0].id,
            dataDescription: row.dataDescription,
            retentionLabel: row.retentionLabel || s.settings.dictionaries.retentionLabels[0],
            responsibleUserId: row.responsibleUserId || s.staff[0].id,
            status: row.status ?? 'Active',
            sensitivityTier: row.sensitivityTier ?? 'Standard (Demo)',
            archived: false,
            createdAt: now,
            updatedAt: now,
            revisions: [
              {
                version: 1,
                changedAt: now,
                changedBy: actor.name,
                summary: 'Imported via local CSV/Excel batch',
                snapshot: { status: row.status ?? 'Active' },
              },
            ],
          });
          added++;
        });

        if (newItems.length > 0) {
          const evt = makeActivity(
            s,
            'inventory',
            'Imported inventory batch',
            `${added} rows`,
            `Added ${added} item(s), skipped ${skipped}.`
          );
          set({
            inventory: [...newItems, ...s.inventory],
            activity: [evt, ...s.activity].slice(0, 200),
          });
        }
        return { added, skipped, errors };
      },

      updateSettings: (partial) => {
        const s = get();
        const nextSettings: AppSettings = {
          ...s.settings,
          ...partial,
          profile: partial.profile ? { ...s.settings.profile, ...partial.profile } : s.settings.profile,
          numbering: partial.numbering
            ? { ...s.settings.numbering, ...partial.numbering }
            : s.settings.numbering,
          dictionaries: partial.dictionaries
            ? { ...s.settings.dictionaries, ...partial.dictionaries }
            : s.settings.dictionaries,
          workflowRules: partial.workflowRules
            ? { ...s.settings.workflowRules, ...partial.workflowRules }
            : s.settings.workflowRules,
        };
        const evt = makeActivity(s, 'settings', 'Updated configuration', 'Settings', 'Saved local settings changes.');
        set({
          settings: nextSettings,
          activity: [evt, ...s.activity].slice(0, 200),
        });
      },

      addDictionaryItem: (key, value) => {
        const trimmed = value.trim();
        if (!trimmed) return { ok: false, error: 'Value cannot be empty.' };
        const s = get();
        const list = s.settings.dictionaries[key];
        if (list.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
          return { ok: false, error: `"${trimmed}" already exists.` };
        }
        set({
          settings: {
            ...s.settings,
            dictionaries: {
              ...s.settings.dictionaries,
              [key]: [...list, trimmed],
            },
          },
        });
        return { ok: true };
      },

      removeDictionaryItem: (key, value) => {
        const s = get();
        set({
          settings: {
            ...s.settings,
            dictionaries: {
              ...s.settings.dictionaries,
              [key]: s.settings.dictionaries[key].filter((i) => i !== value),
            },
          },
        });
      },

      restoreBackup: (raw) => {
        if (!raw || typeof raw !== 'object') {
          return { ok: false, error: 'Backup file is not a valid JSON object.' };
        }
        const errors = validateBackupIntegrity(raw as Record<string, unknown>);
        if (errors.length > 0) {
          return { ok: false, error: errors.slice(0, 3).join(' | ') };
        }
        const incoming = raw as DatabaseState;
        const evt = makeActivity(
          incoming,
          'system',
          'Restored JSON backup',
          `v${incoming.schemaVersion}`,
          `Restored ${incoming.requests.length} requests, ${incoming.consents.length} consents, ${incoming.inventory.length} inventory items.`
        );
        set({
          ...incoming,
          schemaVersion: SCHEMA_VERSION,
          activity: [evt, ...(incoming.activity ?? [])].slice(0, 200),
        });
        return { ok: true };
      },

      resetDemoData: () => {
        const fresh = createSeedDatabase();
        const theme = get().settings.theme;
        set({
          ...fresh,
          settings: { ...fresh.settings, theme },
        });
        get().pushToast({
          title: 'Demo data reset',
          description: 'All synthetic records and settings were restored to defaults.',
          tone: 'info',
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        schemaVersion: state.schemaVersion,
        departments: state.departments,
        staff: state.staff,
        requestTypes: state.requestTypes,
        inventory: state.inventory,
        consents: state.consents,
        requests: state.requests,
        tasks: state.tasks,
        reviews: state.reviews,
        audits: state.audits,
        activity: state.activity,
        notifications: state.notifications,
        settings: state.settings,
        activeUserId: state.activeUserId,
        activeRole: state.activeRole,
      }),
    }
  )
);
