import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Download, FileSpreadsheet, Printer, Plus } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { exportToCSV, exportToExcel } from '../lib/exports';
import { formatDate, formatDateTime } from '../lib/utils';
import type { AuditLogRecord, AuditOutcome } from '../types/domain';
import {
  Button,
  Card,
  DemoNoticeBanner,
  Field,
  Input,
  Modal,
  PageHeader,
  PrintHeaderFooter,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui/Primitives';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';

export function AuditPage() {
  const audits = usePrivacyStore((s) => s.audits);
  const requests = usePrivacyStore((s) => s.requests);
  const profile = usePrivacyStore((s) => s.settings.profile);
  const dicts = usePrivacyStore((s) => s.settings.dictionaries);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const createAuditEntry = usePrivacyStore((s) => s.createAuditEntry);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const canCreate = canPerform(activeRole, 'create');
  const canExport = canPerform(activeRole, 'export');

  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    requestId: requests[0]?.id ?? '',
    stageChangeLabel: dicts.stageChangeLabels[0] ?? 'Exception / Hold Logged',
    fromStage: 'Search In Progress',
    toStage: 'On Hold',
    dueDate: new Date().toISOString().slice(0, 10),
    closureRecord: '',
    exceptionReason: '',
    period: new Date().toISOString().slice(0, 7),
    exportLabel: 'Audit Table Only',
    outcome: 'Exception Logged' as AuditOutcome,
  });

  const reqMap = useMemo(() => new Map(requests.map((r) => [r.id, r])), [requests]);
  const periods = useMemo(
    () => Array.from(new Set(audits.map((a) => a.period))).sort().reverse(),
    [audits]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return audits.filter((a) => {
      if (outcomeFilter !== 'all' && a.outcome !== outcomeFilter) return false;
      if (periodFilter !== 'all' && a.period !== periodFilter) return false;
      if (
        q &&
        !a.refId.toLowerCase().includes(q) &&
        !a.stageChangeLabel.toLowerCase().includes(q) &&
        !a.closureRecord.toLowerCase().includes(q) &&
        !(reqMap.get(a.requestId)?.refId.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [audits, search, outcomeFilter, periodFilter, reqMap]);

  const exportRows = () =>
    filtered.map((a) => ({
      'Audit Ref': a.refId,
      Request: reqMap.get(a.requestId)?.refId ?? '',
      'Stage Change': a.stageChangeLabel,
      Transition: `${a.fromStage} → ${a.toStage}`,
      'Due Date': a.dueDate,
      'Elapsed Days': a.elapsedDays,
      'Closure Record': a.closureRecord,
      'Exception Reason': a.exceptionReason,
      Period: a.period,
      Outcome: a.outcome,
      Actor: a.actorName,
      Logged: formatDateTime(a.createdAt),
    }));

  const columns: ColumnDef<AuditLogRecord>[] = [
    {
      key: 'refId',
      label: 'Reference',
      sortValue: (a) => a.refId,
      render: (a) => (
        <span className="font-mono text-xs font-medium text-lavender-700 dark:text-lavender-300">
          {a.refId}
        </span>
      ),
    },
    {
      key: 'request',
      label: 'Request',
      sortValue: (a) => reqMap.get(a.requestId)?.refId ?? '',
      render: (a) => {
        const req = reqMap.get(a.requestId);
        return req ? (
          <Link
            to={`/requests/${req.id}`}
            className="font-mono text-xs text-lavender-600 hover:underline"
          >
            {req.refId}
          </Link>
        ) : (
          <span>—</span>
        );
      },
    },
    {
      key: 'stageChangeLabel',
      label: 'Stage Change',
      sortValue: (a) => a.stageChangeLabel,
      render: (a) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{a.stageChangeLabel}</div>
          <div className="text-[11px] text-slate-500">
            {a.fromStage} → {a.toStage}
          </div>
        </div>
      ),
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortValue: (a) => a.dueDate,
      render: (a) => <span className="tabular-nums text-xs whitespace-nowrap">{formatDate(a.dueDate)}</span>,
    },
    {
      key: 'elapsedDays',
      label: 'Elapsed',
      sortValue: (a) => a.elapsedDays,
      render: (a) => <span className="tabular-nums text-xs">{a.elapsedDays}d</span>,
    },
    {
      key: 'closureRecord',
      label: 'Closure / Exception',
      render: (a) => (
        <div className="max-w-xs">
          <div className="text-xs text-slate-700 dark:text-slate-200 line-clamp-1">
            {a.closureRecord || '—'}
          </div>
          {a.exceptionReason && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300 line-clamp-1">
              {a.exceptionReason}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'period',
      label: 'Period',
      sortValue: (a) => a.period,
      render: (a) => <span className="font-mono text-xs">{a.period}</span>,
    },
    {
      key: 'outcome',
      label: 'Outcome',
      sortValue: (a) => a.outcome,
      render: (a) => <StatusBadge label={a.outcome} />,
    },
  ];

  return (
    <div className="space-y-4">
      <PrintHeaderFooter
        title="Audit & Exception Log"
        subtitle={`${profile.organizationName} · Local Demonstration Record`}
        orgName={profile.organizationName}
        footerNote={profile.printFooterNote}
      />

      <PageHeader
        title="Audit & Reporting Log"
        subtitle="Traceable record of stage changes, elapsed durations, closures, and logged exceptions."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
                <Button variant="outline" onClick={() => exportToCSV(exportRows(), 'leo-privacydesk-audit')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportToExcel(exportRows(), 'leo-privacydesk-audit', 'Audit Log')}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Log Entry
              </Button>
            )}
          </>
        }
      />

      <DemoNoticeBanner text="All durations are local calendar-day arithmetic from synthetic intake and closure timestamps. This is not a GDPR/DPDP compliance guarantee." />

      <Card>
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-2.5 no-print">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search audit ref, request ref, stage change, or closure..."
              className="pl-8"
            />
          </div>
          <Select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="md:w-36">
            <option value="all">All Periods</option>
            {periods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
          <Select value={outcomeFilter} onChange={(e) => setOutcomeFilter(e.target.value)} className="md:w-44">
            <option value="all">All Outcomes</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Exception Logged">Exception Logged</option>
            <option value="Cancelled">Cancelled</option>
          </Select>
        </div>

        <DataTable rows={filtered} columns={columns} pageSize={10} />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Manual Audit Entry">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = createAuditEntry(form);
            if (res.ok) {
              pushToast({ title: 'Audit entry logged', tone: 'success' });
              setModalOpen(false);
            }
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <Field label="Stage Change Label">
              <Select
                value={form.stageChangeLabel}
                onChange={(e) => setForm({ ...form, stageChangeLabel: e.target.value })}
              >
                {dicts.stageChangeLabels.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Outcome">
              <Select
                value={form.outcome}
                onChange={(e) => setForm({ ...form, outcome: e.target.value as AuditOutcome })}
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Exception Logged">Exception Logged</option>
                <option value="Cancelled">Cancelled</option>
              </Select>
            </Field>
            <Field label="Period (YYYY-MM)">
              <Input
                value={form.period}
                onChange={(e) => setForm({ ...form, period: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Closure Record">
            <Input
              value={form.closureRecord}
              onChange={(e) => setForm({ ...form, closureRecord: e.target.value })}
              placeholder="e.g. Manual exception review note"
            />
          </Field>
          <Field label="Exception Reason">
            <Textarea
              rows={2}
              value={form.exceptionReason}
              onChange={(e) => setForm({ ...form, exceptionReason: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Log Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
