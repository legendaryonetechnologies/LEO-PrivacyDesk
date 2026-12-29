import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Download, FileSpreadsheet } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { reviewSchema } from '../lib/validation';
import { exportToCSV, exportToExcel } from '../lib/exports';
import { formatDate } from '../lib/utils';
import type { ReviewDraftRecord } from '../types/domain';
import {
  Button,
  Card,
  DemoNoticeBanner,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui/Primitives';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';

export function ReviewsPage() {
  const navigate = useNavigate();

  const reviews = usePrivacyStore((s) => s.reviews);
  const requests = usePrivacyStore((s) => s.requests);
  const staff = usePrivacyStore((s) => s.staff);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const createReviewDraft = usePrivacyStore((s) => s.createReviewDraft);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const canCreate = canPerform(activeRole, 'create');
  const canExport = canPerform(activeRole, 'export');

  const [search, setSearch] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    requestId: requests[0]?.id ?? '',
    draftResponse: '',
    reviewerId: staff.find((u) => u.role === 'reviewer')?.id ?? staff[0]?.id ?? '',
    redactionNote: '',
  });

  const reqMap = useMemo(() => new Map(requests.map((r) => [r.id, r])), [requests]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (r.archived) return false;
      if (decisionFilter !== 'all' && r.approvalDecision !== decisionFilter) return false;
      if (
        q &&
        !r.refId.toLowerCase().includes(q) &&
        !r.draftResponse.toLowerCase().includes(q) &&
        !(reqMap.get(r.requestId)?.refId.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [reviews, search, decisionFilter, reqMap]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = reviewSchema.safeParse({
      ...form,
      approvalDecision: 'Pending Review',
      sendingLabel: 'Draft Internal Only',
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        map[String(i.path[0])] = i.message;
      });
      setErrors(map);
      return;
    }
    const res = createReviewDraft({
      requestId: parsed.data.requestId,
      draftResponse: parsed.data.draftResponse,
      reviewerId: parsed.data.reviewerId,
      approvalDecision: 'Pending Review',
      redactionNote: parsed.data.redactionNote,
      sendingLabel: 'Draft Internal Only',
    });
    if (res.ok) {
      pushToast({ title: 'Draft submitted for review', description: reqMap.get(form.requestId)?.refId, tone: 'success' });
      setModalOpen(false);
    }
  };

  const exportRows = () =>
    filtered.map((rv) => ({
      'Review Ref': rv.refId,
      Request: reqMap.get(rv.requestId)?.refId ?? '',
      Reviewer: staffMap.get(rv.reviewerId)?.name ?? '',
      Decision: rv.approvalDecision,
      Version: `v${rv.version}`,
      'Sending Label': rv.sendingLabel,
      'Redaction Note': rv.redactionNote,
      Updated: formatDate(rv.updatedAt),
    }));

  const columns: ColumnDef<ReviewDraftRecord>[] = [
    {
      key: 'refId',
      label: 'Reference',
      sortValue: (r) => r.refId,
      render: (r) => (
        <span className="font-mono text-xs font-medium text-lavender-700 dark:text-lavender-300">
          {r.refId}
        </span>
      ),
    },
    {
      key: 'request',
      label: 'Request',
      sortValue: (r) => reqMap.get(r.requestId)?.refId ?? '',
      render: (r) => (
        <div>
          <span className="font-mono text-xs font-medium">{reqMap.get(r.requestId)?.refId ?? '—'}</span>
          <div className="text-[11px] text-slate-500">{reqMap.get(r.requestId)?.subjectAlias}</div>
        </div>
      ),
    },
    {
      key: 'draftResponse',
      label: 'Draft Response',
      render: (r) => <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-sm">{r.draftResponse}</p>,
    },
    {
      key: 'reviewer',
      label: 'Reviewer',
      sortValue: (r) => staffMap.get(r.reviewerId)?.name ?? '',
      render: (r) => <span className="whitespace-nowrap">{staffMap.get(r.reviewerId)?.name ?? '—'}</span>,
    },
    {
      key: 'version',
      label: 'Version',
      sortValue: (r) => r.version,
      render: (r) => <span className="font-mono text-xs">v{r.version}</span>,
    },
    {
      key: 'approvalDecision',
      label: 'Decision',
      sortValue: (r) => r.approvalDecision,
      render: (r) => <StatusBadge label={r.approvalDecision} />,
    },
    {
      key: 'sendingLabel',
      label: 'Sending Label',
      sortValue: (r) => r.sendingLabel,
      render: (r) => <StatusBadge label={r.sendingLabel} />,
    },
    {
      key: 'updatedAt',
      label: 'Updated',
      sortValue: (r) => r.updatedAt,
      render: (r) => <span className="tabular-nums text-xs whitespace-nowrap">{formatDate(r.updatedAt)}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Review & Response Draft"
        subtitle="Internal draft approval queue, version history, redaction notes, and simulated dispatch labels."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" onClick={() => exportToCSV(exportRows(), 'leo-privacydesk-reviews')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportToExcel(exportRows(), 'leo-privacydesk-reviews', 'Reviews')}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button
                onClick={() => {
                  setErrors({});
                  setForm({
                    requestId: requests[0]?.id ?? '',
                    draftResponse: '',
                    reviewerId: staff.find((u) => u.role === 'reviewer')?.id ?? staff[0]?.id ?? '',
                    redactionNote: '',
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> New Draft
              </Button>
            )}
          </>
        }
      />

      <DemoNoticeBanner text="Local draft review only. No actual disclosure, email sending, legal claims, or external communications are performed." />

      <Card>
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search review ref, request ref, or draft text..."
              className="pl-8"
            />
          </div>
          <Select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)} className="md:w-48">
            <option value="all">All Decisions</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Approved">Approved</option>
            <option value="Changes Requested">Changes Requested</option>
            <option value="Rejected">Rejected</option>
          </Select>
        </div>

        <DataTable rows={filtered} columns={columns} onRowClick={(r) => navigate(`/reviews/${r.id}`)} />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Response Draft">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Linked Request" required>
              <Select
                value={form.requestId}
                onChange={(e) => setForm({ ...form, requestId: e.target.value })}
              >
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.refId} — {r.subjectAlias}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Reviewer" required>
              <Select
                value={form.reviewerId}
                onChange={(e) => setForm({ ...form, reviewerId: e.target.value })}
              >
                {staff.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Draft Response (Internal Only)" required error={errors.draftResponse}>
            <Textarea
              rows={5}
              value={form.draftResponse}
              onChange={(e) => setForm({ ...form, draftResponse: e.target.value })}
            />
          </Field>
          <Field label="Redaction Note">
            <Textarea
              rows={2}
              value={form.redactionNote}
              onChange={(e) => setForm({ ...form, redactionNote: e.target.value })}
              placeholder="Document any masked IDs or notes before reviewer sign-off."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Draft</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
