import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  FileSpreadsheet,
  LayoutList,
  Kanban,
  AlertCircle,
} from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { requestSchema } from '../lib/validation';
import { exportToCSV, exportToExcel } from '../lib/exports';
import { formatDate, isOverdue, nextRefNumber } from '../lib/utils';
import type { PrivacyRequestRecord, RequestStage, VerificationStatus } from '../types/domain';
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

const BOARD_STAGES: RequestStage[] = [
  'Intake',
  'Owner Assigned',
  'Search In Progress',
  'Draft Review',
  'Approved for Demo Close',
  'Closed',
];

export function RequestsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const requests = usePrivacyStore((s) => s.requests);
  const requestTypes = usePrivacyStore((s) => s.requestTypes);
  const staff = usePrivacyStore((s) => s.staff);
  const departments = usePrivacyStore((s) => s.departments);
  const inventory = usePrivacyStore((s) => s.inventory);
  const consents = usePrivacyStore((s) => s.consents);
  const dicts = usePrivacyStore((s) => s.settings.dictionaries);
  const prefix = usePrivacyStore((s) => s.settings.numbering.requestPrefix);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const createRequest = usePrivacyStore((s) => s.createRequest);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const canCreate = canPerform(activeRole, 'create');
  const canExport = canPerform(activeRole, 'export');

  const initialStatus = searchParams.get('status') ?? 'all';
  const initialType = searchParams.get('type') ?? 'all';
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [typeFilter, setTypeFilter] = useState(initialType);
  const [branchFilter, setBranchFilter] = useState('all');
  const [onlyOverdue, setOnlyOverdue] = useState(searchParams.get('overdue') === '1');
  const [modalOpen, setModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    refId: '',
    subjectAlias: '',
    requestTypeId: requestTypes[0]?.id ?? '',
    intakeDate: new Date().toISOString().slice(0, 10),
    verificationStatus: 'Staff Attested (Demo)' as VerificationStatus,
    configuredDueDate: '',
    assignedOwnerId: staff[0]?.id ?? '',
    owningDepartmentId: departments[0]?.id ?? '',
    branch: dicts.branches[0] ?? '',
    priority: 'Normal' as PrivacyRequestRecord['priority'],
    channel: dicts.intakeChannels[0] ?? '',
    summary: '',
    linkedInventoryId: '',
    linkedConsentId: '',
  });

  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);
  const typeMap = useMemo(() => new Map(requestTypes.map((t) => [t.id, t])), [requestTypes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (r.archived) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (typeFilter !== 'all' && r.requestTypeId !== typeFilter) return false;
      if (branchFilter !== 'all' && r.branch !== branchFilter) return false;
      if (onlyOverdue && !isOverdue(r.configuredDueDate, ['Closed', 'Rejected'], r.status)) {
        return false;
      }
      if (
        q &&
        !r.refId.toLowerCase().includes(q) &&
        !r.subjectAlias.toLowerCase().includes(q) &&
        !r.summary.toLowerCase().includes(q) &&
        !(typeMap.get(r.requestTypeId)?.label.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [requests, search, statusFilter, typeFilter, branchFilter, onlyOverdue, typeMap]);

  const openCreate = () => {
    const today = new Date().toISOString().slice(0, 10);
    const defaultType = requestTypes[0];
    const due = format(addDays(parseISO(today), defaultType?.defaultDueDays ?? 15), 'yyyy-MM-dd');
    setErrors({});
    setForm({
      refId: nextRefNumber(prefix, requests.map((r) => r.refId)),
      subjectAlias: '',
      requestTypeId: defaultType?.id ?? '',
      intakeDate: today,
      verificationStatus: 'Staff Attested (Demo)',
      configuredDueDate: due,
      assignedOwnerId: staff[1]?.id ?? staff[0]?.id ?? '',
      owningDepartmentId: departments[0]?.id ?? '',
      branch: dicts.branches[0] ?? '',
      priority: 'Normal',
      channel: dicts.intakeChannels[0] ?? '',
      summary: '',
      linkedInventoryId: '',
      linkedConsentId: '',
    });
    setModalOpen(true);
  };

  const handleTypeChange = (typeId: string) => {
    const rt = requestTypes.find((t) => t.id === typeId);
    const due =
      rt && form.intakeDate
        ? format(addDays(parseISO(form.intakeDate), rt.defaultDueDays), 'yyyy-MM-dd')
        : form.configuredDueDate;
    setForm({ ...form, requestTypeId: typeId, configuredDueDate: due });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = requestSchema.safeParse(form);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        map[String(i.path[0])] = i.message;
      });
      setErrors(map);
      return;
    }
    const res = createRequest({
      refId: parsed.data.refId,
      subjectAlias: parsed.data.subjectAlias,
      requestTypeId: parsed.data.requestTypeId,
      intakeDate: parsed.data.intakeDate,
      verificationStatus: parsed.data.verificationStatus,
      configuredDueDate: parsed.data.configuredDueDate,
      assignedOwnerId: parsed.data.assignedOwnerId,
      owningDepartmentId: parsed.data.owningDepartmentId,
      branch: parsed.data.branch,
      priority: parsed.data.priority,
      channel: parsed.data.channel,
      summary: parsed.data.summary,
      linkedInventoryIds: form.linkedInventoryId ? [form.linkedInventoryId] : [],
      linkedConsentIds: form.linkedConsentId ? [form.linkedConsentId] : [],
      demoOutcomeNote: '',
    });
    if (!res.ok) {
      setErrors({ refId: res.error ?? 'Failed to register request' });
      return;
    }
    pushToast({
      title: 'Request registered',
      description: `${parsed.data.refId} created and logged to audit trail.`,
      tone: 'success',
    });
    setModalOpen(false);
    if (res.id) navigate(`/requests/${res.id}`);
  };

  const exportRows = () =>
    filtered.map((r) => ({
      'Reference ID': r.refId,
      'Subject Alias': r.subjectAlias,
      'Request Type': typeMap.get(r.requestTypeId)?.label ?? r.ruleSnapshot.typeLabel,
      'Intake Date': r.intakeDate,
      'Verification Status': r.verificationStatus,
      'Configured Due Date': r.configuredDueDate,
      Owner: staffMap.get(r.assignedOwnerId)?.name ?? '',
      Branch: r.branch,
      Priority: r.priority,
      Stage: r.status,
    }));

  const columns: ColumnDef<PrivacyRequestRecord>[] = [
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
      key: 'subjectAlias',
      label: 'Subject Alias',
      sortValue: (r) => r.subjectAlias,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{r.subjectAlias}</div>
          <div className="text-[11px] text-slate-500 line-clamp-1 max-w-xs">{r.summary}</div>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Request Type',
      sortValue: (r) => typeMap.get(r.requestTypeId)?.label ?? r.ruleSnapshot.typeLabel,
      render: (r) => (
        <span className="whitespace-nowrap">
          {typeMap.get(r.requestTypeId)?.label ?? r.ruleSnapshot.typeLabel}
        </span>
      ),
    },
    {
      key: 'intakeDate',
      label: 'Intake Date',
      sortValue: (r) => r.intakeDate,
      render: (r) => <span className="tabular-nums text-xs whitespace-nowrap">{formatDate(r.intakeDate)}</span>,
    },
    {
      key: 'verificationStatus',
      label: 'Verification',
      sortValue: (r) => r.verificationStatus,
      render: (r) => <StatusBadge label={r.verificationStatus} />,
    },
    {
      key: 'configuredDueDate',
      label: 'Configured Due',
      sortValue: (r) => r.configuredDueDate,
      render: (r) => {
        const overdue = isOverdue(r.configuredDueDate, ['Closed', 'Rejected'], r.status);
        return (
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className={`tabular-nums text-xs ${overdue ? 'text-rose-600 font-semibold' : ''}`}>
              {formatDate(r.configuredDueDate)}
            </span>
            {overdue && <AlertCircle className="h-3.5 w-3.5 text-rose-500" />}
          </div>
        );
      },
    },
    {
      key: 'owner',
      label: 'Owner',
      sortValue: (r) => staffMap.get(r.assignedOwnerId)?.name ?? '',
      render: (r) => <span className="whitespace-nowrap">{staffMap.get(r.assignedOwnerId)?.name ?? '—'}</span>,
    },
    {
      key: 'status',
      label: 'Stage',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge label={r.status} />,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Request Intake & Lifecycle"
        subtitle="Track illustrative requests from intake through search, draft review, and demo closure."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  viewMode === 'board'
                    ? 'bg-lavender-100 text-lavender-800 dark:bg-lavender-900/60 dark:text-lavender-200'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" /> Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-lavender-100 text-lavender-800 dark:bg-lavender-900/60 dark:text-lavender-200'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" /> Table
              </button>
            </div>
            {canExport && (
              <>
                <Button variant="outline" onClick={() => exportToCSV(exportRows(), 'leo-privacydesk-requests')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportToExcel(exportRows(), 'leo-privacydesk-requests', 'Requests')}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Register Request
              </Button>
            )}
          </>
        }
      />

      <DemoNoticeBanner text="Due dates and verification labels are staff-configured demonstration values — not real identity verification or statutory legal deadline calculations." />

      <Card>
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference ID, subject alias, type, or summary..."
              className="pl-8"
            />
          </div>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="md:w-48">
            <option value="all">All Request Types</option>
            {requestTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
          <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="md:w-44">
            <option value="all">All Branches</option>
            {dicts.branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="md:w-44">
            <option value="all">All Stages</option>
            {BOARD_STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            <option value="On Hold">On Hold</option>
            <option value="Rejected">Rejected</option>
          </Select>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-2 whitespace-nowrap cursor-pointer">
            <input
              type="checkbox"
              checked={onlyOverdue}
              onChange={(e) => setOnlyOverdue(e.target.checked)}
              className="rounded border-slate-300 text-rose-600"
            />
            Overdue only
          </label>
        </div>

        {viewMode === 'table' ? (
          <DataTable
            rows={filtered}
            columns={columns}
            onRowClick={(r) => navigate(`/requests/${r.id}`)}
          />
        ) : (
          <div className="p-4 overflow-x-auto">
            <div className="grid grid-flow-col auto-cols-[260px] gap-3.5 min-w-max">
              {BOARD_STAGES.map((stage) => {
                const colItems = filtered.filter((r) => r.status === stage);
                return (
                  <div
                    key={stage}
                    className="rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5 flex flex-col"
                  >
                    <div className="flex items-center justify-between px-1 mb-2.5">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {stage}
                      </span>
                      <span className="rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                        {colItems.length}
                      </span>
                    </div>
                    <div className="space-y-2.5 flex-1">
                      {colItems.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-6 text-center text-[11px] text-slate-400">
                          Empty
                        </div>
                      ) : (
                        colItems.map((r) => {
                          const overdue = isOverdue(r.configuredDueDate, ['Closed', 'Rejected'], r.status);
                          const owner = staffMap.get(r.assignedOwnerId);
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => navigate(`/requests/${r.id}`)}
                              className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-xs hover:border-lavender-400 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-mono text-[11px] font-medium text-lavender-700 dark:text-lavender-300">
                                  {r.refId}
                                </span>
                                {overdue && (
                                  <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/60 rounded px-1.5 py-0.5">
                                    Overdue
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 truncate">
                                {r.subjectAlias}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                {typeMap.get(r.requestTypeId)?.label ?? r.ruleSnapshot.typeLabel}
                              </div>
                              <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500">
                                <span className="truncate max-w-[120px]">{owner?.name ?? 'Unassigned'}</span>
                                <span className={`tabular-nums ${overdue ? 'text-rose-600 font-semibold' : ''}`}>
                                  Due {formatDate(r.configuredDueDate, 'dd MMM')}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Register Request Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register Fictional Privacy Request"
        subtitle="Creates a request record and appends the initial audit log entry automatically."
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Request Reference" required error={errors.refId}>
              <Input
                value={form.refId}
                onChange={(e) => setForm({ ...form, refId: e.target.value })}
              />
            </Field>
            <Field label="Fictional Subject Alias" required error={errors.subjectAlias}>
              <Input
                value={form.subjectAlias}
                onChange={(e) => setForm({ ...form, subjectAlias: e.target.value })}
                placeholder="e.g. Subj-Cauvery-108"
              />
            </Field>
            <Field label="Request Type" required error={errors.requestTypeId}>
              <Select
                value={form.requestTypeId}
                onChange={(e) => handleTypeChange(e.target.value)}
              >
                {requestTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} ({t.defaultDueDays}d target)
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Entered Verification Status" required>
              <Select
                value={form.verificationStatus}
                onChange={(e) =>
                  setForm({ ...form, verificationStatus: e.target.value as VerificationStatus })
                }
              >
                <option value="Not Recorded">Not Recorded</option>
                <option value="Staff Attested (Demo)">Staff Attested (Demo)</option>
                <option value="Follow-up Noted">Follow-up Noted</option>
                <option value="Escalated">Escalated</option>
              </Select>
            </Field>
            <Field label="Intake Date" required error={errors.intakeDate}>
              <Input
                type="date"
                value={form.intakeDate}
                onChange={(e) => setForm({ ...form, intakeDate: e.target.value })}
              />
            </Field>
            <Field label="Configured Due Date" required error={errors.configuredDueDate}>
              <Input
                type="date"
                value={form.configuredDueDate}
                onChange={(e) => setForm({ ...form, configuredDueDate: e.target.value })}
              />
            </Field>
            <Field label="Assigned Owner" required>
              <Select
                value={form.assignedOwnerId}
                onChange={(e) => setForm({ ...form, assignedOwnerId: e.target.value })}
              >
                {staff.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Owning Department" required>
              <Select
                value={form.owningDepartmentId}
                onChange={(e) => setForm({ ...form, owningDepartmentId: e.target.value })}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Branch Label">
              <Select
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
              >
                {dicts.branches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority">
              <Select
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as PrivacyRequestRecord['priority'] })
                }
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Link Inventory Category (Optional)">
              <Select
                value={form.linkedInventoryId}
                onChange={(e) => setForm({ ...form, linkedInventoryId: e.target.value })}
              >
                <option value="">None</option>
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.refId} — {i.recordCategory}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Link Consent Entry (Optional)">
              <Select
                value={form.linkedConsentId}
                onChange={(e) => setForm({ ...form, linkedConsentId: e.target.value })}
              >
                <option value="">None</option>
                {consents.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.refId} — {c.subjectAlias}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Request Summary" required error={errors.summary}>
            <Textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Describe the illustrative privacy request scope (fictional data only)."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Register Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
