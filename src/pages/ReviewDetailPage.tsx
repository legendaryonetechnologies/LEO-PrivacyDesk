import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, RotateCcw, Save, Clock } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { formatDateTime } from '../lib/utils';
import type { SendingLabel } from '../types/domain';
import {
  Button,
  Card,
  DemoNoticeBanner,
  EmptyState,
  Field,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui/Primitives';

export function ReviewDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const review = usePrivacyStore((s) => s.reviews.find((r) => r.id === id));
  const request = usePrivacyStore((s) => s.requests.find((r) => r.id === review?.requestId));
  const reviewer = usePrivacyStore((s) => s.staff.find((u) => u.id === review?.reviewerId));
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const updateReviewDraft = usePrivacyStore((s) => s.updateReviewDraft);
  const decideReview = usePrivacyStore((s) => s.decideReview);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const [draftText, setDraftText] = useState(review?.draftResponse ?? '');
  const [redactionNote, setRedactionNote] = useState(review?.redactionNote ?? '');
  const [sendingLabel, setSendingLabel] = useState<SendingLabel>(
    review?.sendingLabel ?? 'Draft Internal Only'
  );

  if (!review) {
    return (
      <EmptyState
        title="Review draft not found"
        description="The requested review draft does not exist."
        action={<Button onClick={() => navigate('/reviews')}>Back to Reviews</Button>}
      />
    );
  }

  const canApprove = canPerform(activeRole, 'approve');
  const canEdit = canPerform(activeRole, 'update') || canApprove;

  const handleDecision = (decision: 'Approved' | 'Changes Requested' | 'Rejected') => {
    const res = decideReview(review.id, decision, redactionNote, sendingLabel);
    if (!res.ok) {
      pushToast({ title: 'Decision blocked', description: res.error, tone: 'error' });
      return;
    }
    pushToast({
      title: `Draft marked ${decision}`,
      description: `${review.refId}${request ? ` · ${request.refId} updated` : ''}`,
      tone: decision === 'Approved' ? 'success' : 'warning',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/reviews" className="inline-flex items-center gap-1 hover:text-lavender-600">
          <ArrowLeft className="h-3.5 w-3.5" /> Review & Response Draft
        </Link>
        <span>/</span>
        <span className="font-mono text-slate-700 dark:text-slate-300">{review.refId}</span>
      </div>

      <PageHeader
        title={`${review.refId} (v${review.version})`}
        subtitle={`Assigned Reviewer: ${reviewer?.name ?? '—'}${request ? ` · For ${request.refId}` : ''}`}
        badge={
          <div className="flex items-center gap-1.5">
            <StatusBadge label={review.approvalDecision} />
            <StatusBadge label={review.sendingLabel} />
          </div>
        }
      />

      <DemoNoticeBanner text="Approving logs a simulated internal dispatch label only — no external message is sent." />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <Field label="Draft Response Text (Local Demo Only)">
            <Textarea
              rows={6}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field
            label="Redaction Note"
            hint="Required before approval when enabled in Workflow Settings."
          >
            <Textarea
              rows={2}
              value={redactionNote}
              onChange={(e) => setRedactionNote(e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Simulated Sending Label">
            <Select
              value={sendingLabel}
              onChange={(e) => setSendingLabel(e.target.value as SendingLabel)}
              disabled={!canEdit}
            >
              <option value="Not Prepared">Not Prepared</option>
              <option value="Draft Internal Only">Draft Internal Only</option>
              <option value="Simulated Dispatch Logged">Simulated Dispatch Logged</option>
              <option value="Suppressed (Demo Hold)">Suppressed (Demo Hold)</option>
            </Select>
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {canEdit && (
              <Button
                variant="outline"
                onClick={() => {
                  updateReviewDraft(review.id, {
                    draftResponse: draftText,
                    redactionNote,
                    sendingLabel,
                  });
                  pushToast({ title: 'Draft revision saved', description: `Saved v${review.version + 1}.`, tone: 'info' });
                }}
              >
                <Save className="h-3.5 w-3.5" /> Save New Version
              </Button>
            )}
            {canApprove && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => handleDecision('Changes Requested')}>
                  <RotateCcw className="h-3.5 w-3.5" /> Request Changes
                </Button>
                <Button variant="danger" onClick={() => handleDecision('Rejected')}>
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
                <Button variant="mint" onClick={() => handleDecision('Approved')}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve Draft
                </Button>
              </div>
            )}
          </div>
          {!canApprove && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Switch to Reviewer or Admin role in the top bar to approve or reject drafts.
            </p>
          )}
        </Card>

        <div className="space-y-5">
          {request && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold mb-2">Linked Request</h2>
              <Link
                to={`/requests/${request.id}`}
                className="block rounded-lg border border-slate-200 dark:border-slate-800 p-3 hover:border-lavender-400"
              >
                <div className="font-mono text-xs text-lavender-700 dark:text-lavender-300">
                  {request.refId}
                </div>
                <div className="text-xs font-semibold mt-0.5">{request.subjectAlias}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{request.ruleSnapshot.typeLabel}</div>
                <div className="mt-2">
                  <StatusBadge label={request.status} />
                </div>
              </Link>
            </Card>
          )}

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold">Revision History</h2>
            </div>
            <div className="space-y-2.5">
              {[...review.revisions].reverse().map((rev) => (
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
    </div>
  );
}
