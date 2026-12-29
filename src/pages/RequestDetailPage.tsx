import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Printer,
  Plus,
  MessageSquare,
  ListChecks,
  FileCheck2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { elapsedDaysBetween, formatDate, formatDateTime, isOverdue } from '../lib/utils';
import type { RequestStage } from '../types/domain';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  PrintHeaderFooter,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui/Primitives';

const LIFECYCLE_STEPS: RequestStage[] = [
  'Intake',
  'Owner Assigned',
  'Search In Progress',
  'Draft Review',
  'Approved for Demo Close',
  'Closed',
];

export function RequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const request = usePrivacyStore((s) => s.requests.find((r) => r.id === id));
  const staff = usePrivacyStore((s) => s.staff);
  const departments = usePrivacyStore((s) => s.departments);
  const tasks = usePrivacyStore((s) => s.tasks);
  const reviews = usePrivacyStore((s) => s.reviews);
  const consents = usePrivacyStore((s) => s.consents);
  const inventory = usePrivacyStore((s) => s.inventory);
  const dicts = usePrivacyStore((s) => s.settings.dictionaries);
  const profile = usePrivacyStore((s) => s.settings.profile);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const transitionRequestStage = usePrivacyStore((s) => s.transitionRequestStage);
  const addRequestComment = usePrivacyStore((s) => s.addRequestComment);
  const createTask = usePrivacyStore((s) => s.createTask);
  const createReviewDraft = usePrivacyStore((s) => s.createReviewDraft);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const [commentText, setCommentText] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [taskModal, setTaskModal] = useState(false);
  const [draftModal, setDraftModal] = useState(false);

  const [taskForm, setTaskForm] = useState({
    taskTitle: '',
    departmentId: departments[0]?.id ?? '',
    recordCategory: dicts.recordCategories[0] ?? '',
    ownerId: staff[0]?.id ?? '',
    dueDate: new Date().toISOString().slice(0, 10),
    findingNote: '',
  });

  const [draftForm, setDraftForm] = useState({
    draftResponse: '',
    reviewerId: staff.find((u) => u.role === 'reviewer')?.id ?? staff[0]?.id ?? '',
    redactionNote: '',
  });

  if (!request) {
    return (
      <EmptyState
        title="Request not found"
        description="The requested privacy request record does not exist."
        action={<Button onClick={() => navigate('/requests')}>Back to Requests</Button>}
      />
    );
  }

  const owner = staff.find((u) => u.id === request.assignedOwnerId);
  const dept = departments.find((d) => d.id === request.owningDepartmentId);
  const linkedTasks = tasks.filter((t) => t.requestId === request.id && !t.archived);
  const linkedReviews = reviews.filter((r) => r.requestId === request.id && !r.archived);
  const linkedConsents = consents.filter((c) => request.linkedConsentIds.includes(c.id));
  const linkedInv = inventory.filter((i) => request.linkedInventoryIds.includes(i.id));

  const overdue = isOverdue(request.configuredDueDate, ['Closed', 'Rejected'], request.status);
  const elapsed = elapsedDaysBetween(request.intakeDate, request.closedAt);
  const currentIdx = LIFECYCLE_STEPS.indexOf(request.status);
  const canUpdate = canPerform(activeRole, 'update') || canPerform(activeRole, 'create');

  const handleTransition = (next: RequestStage) => {
    const res = transitionRequestStage(request.id, next, stageNote);
    if (!res.ok) {
      pushToast({ title: 'Transition blocked', description: res.error, tone: 'error' });
      return;
    }
    setStageNote('');
    pushToast({ title: `Moved to ${next}`, description: request.refId, tone: 'success' });
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskForm.taskTitle.trim()) return;
    const res = createTask({
      requestId: request.id,
      departmentId: taskForm.departmentId,
      taskTitle: taskForm.taskTitle,
      recordCategory: taskForm.recordCategory,
      ownerId: taskForm.ownerId,
      dueDate: taskForm.dueDate,
      findingNote: taskForm.findingNote,
      inventoryRefId: null,
      status: 'Pending',
    });
    if (res.ok) {
      pushToast({ title: 'Search task created', description: taskForm.taskTitle, tone: 'success' });
      setTaskModal(false);
      setTaskForm({ ...taskForm, taskTitle: '', findingNote: '' });
    }
  };

  const handleAddDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftForm.draftResponse.trim().length < 15) {
      pushToast({
        title: 'Draft too short',
        description: 'Enter at least 15 characters for the draft response.',
        tone: 'warning',
      });
      return;
    }
    const res = createReviewDraft({
      requestId: request.id,
      draftResponse: draftForm.draftResponse,
      reviewerId: draftForm.reviewerId,
      approvalDecision: 'Pending Review',
      redactionNote: draftForm.redactionNote,
      sendingLabel: 'Draft Internal Only',
    });
    if (res.ok) {
      pushToast({ title: 'Review draft submitted', description: request.refId, tone: 'success' });
      setDraftModal(false);
      setDraftForm({ ...draftForm, draftResponse: '', redactionNote: '' });
    }
  };

  return (
    <div className="space-y-5">
      <PrintHeaderFooter
        title={`Request Dossier — ${request.refId}`}
        subtitle={`${profile.organizationName} · Fictional Demo Record`}
        orgName={profile.organizationName}
        footerNote={profile.printFooterNote}
      />

      <div className="flex items-center gap-2 text-xs text-slate-500 no-print">
        <Link to="/requests" className="inline-flex items-center gap-1 hover:text-lavender-600">
          <ArrowLeft className="h-3.5 w-3.5" /> Request Intake
        </Link>
        <span>/</span>
        <span className="font-mono text-slate-700 dark:text-slate-300">{request.refId}</span>
      </div>

      <PageHeader
        title={`${request.refId} · ${request.subjectAlias}`}
        subtitle={`${request.ruleSnapshot.typeLabel} · ${dept?.name ?? '—'} · Elapsed ${elapsed} day(s)`}
        badge={
          <div className="flex items-center gap-1.5">
            <StatusBadge label={request.status} />
            {overdue && <StatusBadge label="Overdue" />}
          </div>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Dossier
            </Button>
            {canUpdate && request.status !== 'Closed' && request.status !== 'Rejected' && (
              <>
                <Button variant="outline" onClick={() => setTaskModal(true)}>
                  <Plus className="h-3.5 w-3.5" /> Add Search Task
                </Button>
                <Button variant="primary" onClick={() => setDraftModal(true)}>
                  <FileCheck2 className="h-3.5 w-3.5" /> Prepare Draft
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Lifecycle Stepper */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {LIFECYCLE_STEPS.map((step, idx) => {
            const done = currentIdx > idx || request.status === 'Closed';
            const active = request.status === step;
            return (
              <div key={step} className="flex items-center gap-2 min-w-0">
                <div
                  className={`h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${
                    done
                      ? 'bg-mint-500 text-white'
                      : active
                      ? 'bg-lavender-600 text-white'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    active ? 'text-lavender-700 dark:text-lavender-300' : 'text-slate-500'
                  }`}
                >
                  {step}
                </span>
              </div>
            );
          })}
        </div>

        {canUpdate && request.status !== 'Closed' && request.status !== 'Rejected' && (
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2 no-print">
            <Input
              value={stageNote}
              onChange={(e) => setStageNote(e.target.value)}
              placeholder="Optional stage transition or closure note..."
              className="flex-1"
            />
            <div className="flex flex-wrap gap-2">
              {request.status === 'Approved for Demo Close' && (
                <Button variant="mint" onClick={() => handleTransition('Closed')}>
                  Close Request (Demo)
                </Button>
              )}
              {request.status !== 'On Hold' && (
                <Button variant="outline" onClick={() => handleTransition('On Hold')}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Hold
                </Button>
              )}
              <Button variant="danger" onClick={() => handleTransition('Rejected')}>
                Reject
              </Button>
              {request.status === 'On Hold' && (
                <Button onClick={() => handleTransition('Search In Progress')}>
                  Resume Search
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold mb-2">Request Summary</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              {request.summary}
            </p>
            {request.demoOutcomeNote && (
              <div className="mb-4 rounded-lg bg-mint-50 dark:bg-mint-950/30 border border-mint-200 dark:border-mint-800 px-3 py-2 text-xs text-mint-800 dark:text-mint-200">
                <strong>Demo Outcome:</strong> {request.demoOutcomeNote}
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs border-t border-slate-100 dark:border-slate-800 pt-4">
              <div>
                <div className="text-slate-400">Intake Date</div>
                <div className="font-medium mt-0.5">{formatDate(request.intakeDate)}</div>
              </div>
              <div>
                <div className="text-slate-400">Configured Due Date</div>
                <div className={`font-medium mt-0.5 ${overdue ? 'text-rose-600' : ''}`}>
                  {formatDate(request.configuredDueDate)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Verification (Demo)</div>
                <div className="mt-0.5">
                  <StatusBadge label={request.verificationStatus} />
                </div>
              </div>
              <div>
                <div className="text-slate-400">Assigned Owner</div>
                <div className="font-medium mt-0.5">{owner?.name ?? '—'}</div>
              </div>
              <div>
                <div className="text-slate-400">Branch</div>
                <div className="font-medium mt-0.5">{request.branch}</div>
              </div>
              <div>
                <div className="text-slate-400">Channel</div>
                <div className="font-medium mt-0.5">{request.channel}</div>
              </div>
            </div>
          </Card>

          {/* Search Tasks */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-sky-600" />
                <h2 className="text-sm font-semibold">Department Search Tasks ({linkedTasks.length})</h2>
              </div>
              {canUpdate && (
                <Button variant="ghost" size="xs" onClick={() => setTaskModal(true)}>
                  + Add
                </Button>
              )}
            </div>
            {linkedTasks.length === 0 ? (
              <p className="text-xs text-slate-500">No search tasks logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {linkedTasks.map((t) => (
                  <Link
                    key={t.id}
                    to={`/tasks/${t.id}`}
                    className="flex items-start justify-between gap-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-2 -mx-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">{t.refId}</span>
                        <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                          {t.taskTitle}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {t.findingNote || `Due ${formatDate(t.dueDate)}`}
                      </div>
                    </div>
                    <StatusBadge label={t.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Review Drafts */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-lavender-600" />
                <h2 className="text-sm font-semibold">Response Drafts & Reviews ({linkedReviews.length})</h2>
              </div>
              {canUpdate && (
                <Button variant="ghost" size="xs" onClick={() => setDraftModal(true)}>
                  + Draft
                </Button>
              )}
            </div>
            {linkedReviews.length === 0 ? (
              <p className="text-xs text-slate-500">No response drafts prepared yet.</p>
            ) : (
              <div className="space-y-2">
                {linkedReviews.map((rv) => (
                  <Link
                    key={rv.id}
                    to={`/reviews/${rv.id}`}
                    className="block rounded-lg border border-slate-200 dark:border-slate-800 p-3 hover:border-lavender-400"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-lavender-700 dark:text-lavender-300">
                        {rv.refId} · v{rv.version}
                      </span>
                      <StatusBadge label={rv.approvalDecision} />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                      {rv.draftResponse}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {/* Linked Records */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold mb-3">Linked Inventory & Consent</h2>
            <div className="space-y-2">
              {linkedInv.map((i) => (
                <Link
                  key={i.id}
                  to={`/inventory/${i.id}`}
                  className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs hover:border-lavender-400"
                >
                  <div className="font-mono text-[10px] text-lavender-600">{i.refId}</div>
                  <div className="font-medium">{i.recordCategory}</div>
                </Link>
              ))}
              {linkedConsents.map((c) => (
                <Link
                  key={c.id}
                  to={`/consents/${c.id}`}
                  className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs hover:border-mint-400"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-mint-600">{c.refId}</span>
                    <StatusBadge label={c.status} />
                  </div>
                  <div className="font-medium mt-0.5">{c.purposeLabel}</div>
                </Link>
              ))}
              {linkedInv.length === 0 && linkedConsents.length === 0 && (
                <p className="text-xs text-slate-500">No linked inventory or consent records.</p>
              )}
            </div>
          </Card>

          {/* Comments */}
          <Card className="p-5 no-print">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquare className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold">Internal Notes ({request.comments.length})</h2>
            </div>
            <div className="space-y-2.5 mb-3 max-h-56 overflow-y-auto">
              {request.comments.length === 0 ? (
                <p className="text-xs text-slate-500">No internal notes yet.</p>
              ) : (
                request.comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5 text-xs"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">{c.authorName}</div>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{c.body}</p>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {formatDateTime(c.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex gap-2">
              <Input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add internal note..."
              />
              <Button
                variant="outline"
                onClick={() => {
                  const res = addRequestComment(request.id, commentText);
                  if (res.ok) setCommentText('');
                }}
              >
                Post
              </Button>
            </div>
          </Card>

          {/* Revisions */}
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold">Revision History</h2>
            </div>
            <div className="space-y-2.5">
              {[...request.revisions].reverse().map((rev) => (
                <div
                  key={rev.version}
                  className="border-l-2 border-lavender-300 dark:border-lavender-700 pl-3 py-0.5"
                >
                  <div className="text-xs font-medium">
                    v{rev.version} · {rev.summary}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {rev.changedBy} · {formatDateTime(rev.changedAt)}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Add Search Task Modal */}
      <Modal
        open={taskModal}
        onClose={() => setTaskModal(false)}
        title={`New Search Task for ${request.refId}`}
      >
        <form onSubmit={handleAddTask} className="space-y-3">
          <Field label="Task Title" required>
            <Input
              value={taskForm.taskTitle}
              onChange={(e) => setTaskForm({ ...taskForm, taskTitle: e.target.value })}
              placeholder="e.g. Check CampaignHub opt-out flag"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Department">
              <Select
                value={taskForm.departmentId}
                onChange={(e) => setTaskForm({ ...taskForm, departmentId: e.target.value })}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Owner">
              <Select
                value={taskForm.ownerId}
                onChange={(e) => setTaskForm({ ...taskForm, ownerId: e.target.value })}
              >
                {staff.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Record Category">
              <Select
                value={taskForm.recordCategory}
                onChange={(e) => setTaskForm({ ...taskForm, recordCategory: e.target.value })}
              >
                {dicts.recordCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due Date">
              <Input
                type="date"
                value={taskForm.dueDate}
                onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Initial Finding Note">
            <Textarea
              rows={2}
              value={taskForm.findingNote}
              onChange={(e) => setTaskForm({ ...taskForm, findingNote: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setTaskModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Task</Button>
          </div>
        </form>
      </Modal>

      {/* Create Draft Modal */}
      <Modal
        open={draftModal}
        onClose={() => setDraftModal(false)}
        title={`Prepare Response Draft for ${request.refId}`}
      >
        <form onSubmit={handleAddDraft} className="space-y-3">
          <Field label="Assigned Reviewer" required>
            <Select
              value={draftForm.reviewerId}
              onChange={(e) => setDraftForm({ ...draftForm, reviewerId: e.target.value })}
            >
              {staff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Draft Response (Local Demo Only)" required>
            <Textarea
              rows={5}
              value={draftForm.draftResponse}
              onChange={(e) => setDraftForm({ ...draftForm, draftResponse: e.target.value })}
              placeholder="Write the internal demonstration response summary..."
            />
          </Field>
          <Field label="Redaction Note">
            <Textarea
              rows={2}
              value={draftForm.redactionNote}
              onChange={(e) => setDraftForm({ ...draftForm, redactionNote: e.target.value })}
              placeholder="Note any internal IDs masked before demo approval."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDraftModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit to Review Queue</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
