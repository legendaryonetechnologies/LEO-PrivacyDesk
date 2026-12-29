import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Download, FileSpreadsheet, List, GitCommitHorizontal } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { consentSchema } from '../lib/validation';
import { exportToCSV, exportToExcel } from '../lib/exports';
import { formatDate, formatDateTime } from '../lib/utils';
import type { ConsentActionType, ConsentLedgerRecord, ConsentStatus } from '../types/domain';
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

export function ConsentsPage() {
  const navigate = useNavigate();

  const consents = usePrivacyStore((s) => s.consents);
  const inventory = usePrivacyStore((s) => s.inventory);
  const dicts = usePrivacyStore((s) => s.settings.dictionaries);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const appendConsentEntry = usePrivacyStore((s) => s.appendConsentEntry);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const canAppend = canPerform(activeRole, 'append_consent');
  const canExport = canPerform(activeRole, 'export');

  const [viewMode, setViewMode] = useState<'ledger' | 'timeline'>('ledger');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [purposeFilter, setPurposeFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    subjectAlias: '',
    purposeLabel: dicts.purposeLabels[0] ?? '',
    consentEntry: 'Granted' as ConsentActionType,
    sourceLabel: dicts.sourceLabels[0] ?? '',
    timestamp: new Date().toISOString().slice(0, 16),
    version: 'v1.0',
    withdrawnDate: '',
    status: 'Active' as ConsentStatus,
    note: '',
    previousEntryId: '',
    inventoryRefIds: [] as string[],
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return consents.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (purposeFilter !== 'all' && c.purposeLabel !== purposeFilter) return false;
      if (
        q &&
        !c.refId.toLowerCase().includes(q) &&
        !c.subjectAlias.toLowerCase().includes(q) &&
        !c.purposeLabel.toLowerCase().includes(q) &&
        !c.sourceLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [consents, search, statusFilter, purposeFilter]);

  const openAppend = () => {
    setErrors({});
    setForm({
      subjectAlias: '',
      purposeLabel: dicts.purposeLabels[0] ?? '',
      consentEntry: 'Granted',
      sourceLabel: dicts.sourceLabels[0] ?? '',
      timestamp: new Date().toISOString().slice(0, 16),
      version: 'v1.0',
      withdrawnDate: '',
      status: 'Active',
      note: '',
      previousEntryId: '',
      inventoryRefIds: [],
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = consentSchema.safeParse({
      ...form,
      withdrawnDate: form.withdrawnDate || null,
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        map[String(i.path[0])] = i.message;
      });
      setErrors(map);
      return;
    }
    const res = appendConsentEntry({
      subjectAlias: parsed.data.subjectAlias,
      purposeLabel: parsed.data.purposeLabel,
      consentEntry: parsed.data.consentEntry,
      sourceLabel: parsed.data.sourceLabel,
      timestamp: new Date(parsed.data.timestamp).toISOString(),
      version: parsed.data.version,
      withdrawnDate:
        parsed.data.consentEntry === 'Withdrawn'
          ? parsed.data.withdrawnDate || new Date().toISOString().slice(0, 10)
          : parsed.data.withdrawnDate || null,
      status: parsed.data.consentEntry === 'Withdrawn' ? 'Withdrawn' : parsed.data.status,
      note: parsed.data.note,
      previousEntryId: form.previousEntryId || null,
      inventoryRefIds: form.inventoryRefIds,
    });
    if (!res.ok) {
      pushToast({ title: 'Could not append entry', description: res.error, tone: 'error' });
      return;
    }
    pushToast({
      title: 'Consent entry appended',
      description: `${parsed.data.subjectAlias} · ${parsed.data.consentEntry} (${parsed.data.version})`,
      tone: 'success',
    });
    setModalOpen(false);
  };

  const exportRows = () =>
    filtered.map((c) => ({
      'Reference ID': c.refId,
      'Subject Alias': c.subjectAlias,
      'Purpose Label': c.purposeLabel,
      Entry: c.consentEntry,
      Source: c.sourceLabel,
      Timestamp: formatDateTime(c.timestamp),
      Version: c.version,
      'Withdrawn Date': c.withdrawnDate ?? '',
      Status: c.status,
      Note: c.note,
    }));

  const columns: ColumnDef<ConsentLedgerRecord>[] = [
    {
      key: 'refId',
      label: 'Reference',
      sortValue: (c) => c.refId,
      render: (c) => (
        <span className="font-mono text-xs font-medium text-lavender-700 dark:text-lavender-300">
          {c.refId}
        </span>
      ),
    },
    {
      key: 'subjectAlias',
      label: 'Subject Alias',
      sortValue: (c) => c.subjectAlias,
      render: (c) => <span className="font-medium text-slate-900 dark:text-white">{c.subjectAlias}</span>,
    },
    {
      key: 'purposeLabel',
      label: 'Purpose Label',
      sortValue: (c) => c.purposeLabel,
      render: (c) => <span>{c.purposeLabel}</span>,
    },
    {
      key: 'consentEntry',
      label: 'Entry',
      sortValue: (c) => c.consentEntry,
      render: (c) => <StatusBadge label={c.consentEntry} />,
    },
    {
      key: 'sourceLabel',
      label: 'Source Label',
      sortValue: (c) => c.sourceLabel,
      render: (c) => <span className="text-xs text-slate-600 dark:text-slate-300">{c.sourceLabel}</span>,
    },
    {
      key: 'version',
      label: 'Version',
      sortValue: (c) => c.version,
      render: (c) => <span className="font-mono text-xs">{c.version}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (c) => c.status,
      render: (c) => <StatusBadge label={c.status} />,
    },
    {
      key: 'timestamp',
      label: 'Recorded At',
      sortValue: (c) => c.timestamp,
      render: (c) => (
        <div className="text-xs tabular-nums whitespace-nowrap">
          <div>{formatDate(c.timestamp)}</div>
          {c.withdrawnDate && (
            <div className="text-[10px] text-rose-600">Withdrawn {formatDate(c.withdrawnDate)}</div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Consent Record Ledger"
        subtitle="Append-only fictional consent change log. Prior entries are preserved as superseded history."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('ledger')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  viewMode === 'ledger'
                    ? 'bg-lavender-100 text-lavender-800 dark:bg-lavender-900/60 dark:text-lavender-200'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Ledger
              </button>
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-lavender-100 text-lavender-800 dark:bg-lavender-900/60 dark:text-lavender-200'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <GitCommitHorizontal className="h-3.5 w-3.5" /> Timeline
              </button>
            </div>
            {canExport && (
              <>
                <Button variant="outline" onClick={() => exportToCSV(exportRows(), 'leo-privacydesk-consents')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportToExcel(exportRows(), 'leo-privacydesk-consents', 'Consent Ledger')}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canAppend && (
              <Button variant="mint" onClick={openAppend}>
                <Plus className="h-3.5 w-3.5" /> Append Entry
              </Button>
            )}
          </>
        }
      />

      <DemoNoticeBanner text="Append-only demonstration consent ledger. This is not a live consent capture platform and stores fictional subject aliases only." />

      <Card>
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference ID, subject alias, purpose, or source..."
              className="pl-8"
            />
          </div>
          <Select value={purposeFilter} onChange={(e) => setPurposeFilter(e.target.value)} className="md:w-52">
            <option value="all">All Purposes</option>
            {dicts.purposeLabels.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="md:w-40">
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Withdrawn">Withdrawn</option>
            <option value="Superseded">Superseded</option>
            <option value="Disputed">Disputed</option>
          </Select>
        </div>

        {viewMode === 'ledger' ? (
          <DataTable
            rows={filtered}
            columns={columns}
            onRowClick={(c) => navigate(`/consents/${c.id}`)}
          />
        ) : (
          <div className="p-5 space-y-4">
            {filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => navigate(`/consents/${c.id}`)}
                className="w-full text-left flex gap-4 group cursor-pointer"
              >
                <div className="flex flex-col items-center">
                  <div
                    className={`h-3 w-3 rounded-full mt-1.5 ${
                      c.status === 'Active'
                        ? 'bg-mint-500'
                        : c.status === 'Withdrawn' || c.status === 'Disputed'
                        ? 'bg-rose-500'
                        : 'bg-slate-400'
                    }`}
                  />
                  <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800 mt-1" />
                </div>
                <div className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 group-hover:border-lavender-400 transition-colors mb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium text-lavender-700 dark:text-lavender-300">
                        {c.refId}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {c.subjectAlias}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{c.version}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge label={c.consentEntry} />
                      <StatusBadge label={c.status} />
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {c.purposeLabel} · <span className="text-slate-400">{c.sourceLabel}</span>
                  </div>
                  {c.note && <p className="text-[11px] text-slate-500 mt-1">{c.note}</p>}
                  <div className="text-[10px] text-slate-400 mt-1.5">
                    {formatDateTime(c.timestamp)}
                    {c.previousEntryId && ' · Linked to prior version'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Append Consent Ledger Entry"
        subtitle="Creates a new immutable-style entry. Linking a prior entry marks the prior entry Superseded."
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Fictional Subject Alias" required error={errors.subjectAlias}>
              <Input
                value={form.subjectAlias}
                onChange={(e) => setForm({ ...form, subjectAlias: e.target.value })}
                placeholder="e.g. Subj-Kaveri-104"
              />
            </Field>
            <Field label="Purpose Label" required error={errors.purposeLabel}>
              <Select
                value={form.purposeLabel}
                onChange={(e) => setForm({ ...form, purposeLabel: e.target.value })}
              >
                {dicts.purposeLabels.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Consent Entry Type" required>
              <Select
                value={form.consentEntry}
                onChange={(e) => {
                  const next = e.target.value as ConsentActionType;
                  setForm({
                    ...form,
                    consentEntry: next,
                    status: next === 'Withdrawn' ? 'Withdrawn' : 'Active',
                  });
                }}
              >
                <option value="Granted">Granted</option>
                <option value="Updated">Updated</option>
                <option value="Re-confirmed">Re-confirmed</option>
                <option value="Restricted">Restricted</option>
                <option value="Withdrawn">Withdrawn</option>
              </Select>
            </Field>
            <Field label="Source Label" required>
              <Select
                value={form.sourceLabel}
                onChange={(e) => setForm({ ...form, sourceLabel: e.target.value })}
              >
                {dicts.sourceLabels.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Timestamp" required error={errors.timestamp}>
              <Input
                type="datetime-local"
                value={form.timestamp}
                onChange={(e) => setForm({ ...form, timestamp: e.target.value })}
              />
            </Field>
            <Field label="Version" required error={errors.version}>
              <Input
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder="v1.0"
              />
            </Field>
            <Field label="Supersede Prior Entry (Optional)">
              <Select
                value={form.previousEntryId}
                onChange={(e) => setForm({ ...form, previousEntryId: e.target.value })}
              >
                <option value="">None (New chain)</option>
                {consents
                  .filter((c) => c.status === 'Active')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.refId} — {c.subjectAlias} ({c.purposeLabel})
                    </option>
                  ))}
              </Select>
            </Field>
            {form.consentEntry === 'Withdrawn' && (
              <Field label="Withdrawn Date">
                <Input
                  type="date"
                  value={form.withdrawnDate}
                  onChange={(e) => setForm({ ...form, withdrawnDate: e.target.value })}
                />
              </Field>
            )}
          </div>
          <Field label="Linked Inventory Category (Optional)">
            <Select
              value={form.inventoryRefIds[0] ?? ''}
              onChange={(e) =>
                setForm({ ...form, inventoryRefIds: e.target.value ? [e.target.value] : [] })
              }
            >
              <option value="">None</option>
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.refId} — {i.recordCategory}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Ledger Note">
            <Textarea
              rows={2}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Optional context for this append-only demo entry."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="mint">
              Append to Ledger
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
