import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Upload,
  Archive,
  RotateCcw,
  FileSpreadsheet,
  Pencil,
  Eye,
} from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { inventorySchema } from '../lib/validation';
import { exportToCSV, exportToExcel, parseSpreadsheetFile } from '../lib/exports';
import { formatDate, nextRefNumber } from '../lib/utils';
import type { DataInventoryRecord, InventoryStatus } from '../types/domain';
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

export function InventoryPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const inventory = usePrivacyStore((s) => s.inventory);
  const departments = usePrivacyStore((s) => s.departments);
  const staff = usePrivacyStore((s) => s.staff);
  const dicts = usePrivacyStore((s) => s.settings.dictionaries);
  const prefix = usePrivacyStore((s) => s.settings.numbering.inventoryPrefix);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const createInventory = usePrivacyStore((s) => s.createInventory);
  const updateInventory = usePrivacyStore((s) => s.updateInventory);
  const toggleArchiveInventory = usePrivacyStore((s) => s.toggleArchiveInventory);
  const bulkImportInventory = usePrivacyStore((s) => s.bulkImportInventory);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const canCreate = canPerform(activeRole, 'create');
  const canUpdate = canPerform(activeRole, 'update');
  const canArchive = canPerform(activeRole, 'archive');
  const canExport = canPerform(activeRole, 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DataInventoryRecord | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    refId: '',
    recordCategory: '',
    systemLabel: '',
    owningDepartmentId: '',
    dataDescription: '',
    retentionLabel: '',
    responsibleUserId: '',
    status: 'Active' as InventoryStatus,
    sensitivityTier: 'Standard (Demo)' as DataInventoryRecord['sensitivityTier'],
  });

  // Import preview state
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    rows: Record<string, string>[];
    headers: string[];
  } | null>(null);

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((r) => {
      if (!showArchived && r.archived) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (deptFilter !== 'all' && r.owningDepartmentId !== deptFilter) return false;
      if (
        q &&
        !r.refId.toLowerCase().includes(q) &&
        !r.recordCategory.toLowerCase().includes(q) &&
        !r.systemLabel.toLowerCase().includes(q) &&
        !r.dataDescription.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [inventory, search, statusFilter, deptFilter, showArchived]);

  const openCreate = () => {
    setEditing(null);
    setErrors({});
    setForm({
      refId: nextRefNumber(prefix, inventory.map((i) => i.refId)),
      recordCategory: dicts.recordCategories[0] ?? '',
      systemLabel: dicts.systemLabels[0] ?? '',
      owningDepartmentId: departments[0]?.id ?? '',
      dataDescription: '',
      retentionLabel: dicts.retentionLabels[0] ?? '',
      responsibleUserId: staff[0]?.id ?? '',
      status: 'Active',
      sensitivityTier: 'Standard (Demo)',
    });
    setModalOpen(true);
  };

  const openEdit = (rec: DataInventoryRecord) => {
    setEditing(rec);
    setErrors({});
    setForm({
      refId: rec.refId,
      recordCategory: rec.recordCategory,
      systemLabel: rec.systemLabel,
      owningDepartmentId: rec.owningDepartmentId,
      dataDescription: rec.dataDescription,
      retentionLabel: rec.retentionLabel,
      responsibleUserId: rec.responsibleUserId,
      status: rec.status,
      sensitivityTier: rec.sensitivityTier,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = inventorySchema.safeParse(form);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        map[String(i.path[0])] = i.message;
      });
      setErrors(map);
      return;
    }
    const res = editing
      ? updateInventory(editing.id, parsed.data, 'Edited via inventory form')
      : createInventory(parsed.data);
    if (!res.ok) {
      setErrors({ refId: res.error ?? 'Could not save record' });
      return;
    }
    pushToast({
      title: editing ? 'Inventory record updated' : 'Inventory record created',
      description: `${parsed.data.refId} · ${parsed.data.recordCategory}`,
      tone: 'success',
    });
    setModalOpen(false);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      setImportPreview(parsed);
      setImportOpen(true);
    } catch (err) {
      pushToast({
        title: 'Import parse error',
        description: err instanceof Error ? err.message : 'Unable to read spreadsheet.',
        tone: 'error',
      });
    } finally {
      e.target.value = '';
    }
  };

  const confirmImport = () => {
    if (!importPreview) return;
    const mapped = importPreview.rows.map((r) => ({
      refId: r.refId || r['Reference ID'] || '',
      recordCategory: r.recordCategory || r['Record Category'] || r.category || '',
      systemLabel: r.systemLabel || r['System Label'] || r.system || '',
      owningDepartmentId:
        departments.find(
          (d) =>
            d.name.toLowerCase() === (r.department || r['Department'] || '').toLowerCase() ||
            d.code.toLowerCase() === (r.department || '').toLowerCase()
        )?.id ?? departments[0].id,
      dataDescription: r.dataDescription || r['Description'] || r.description || '',
      retentionLabel: r.retentionLabel || r['Retention Label'] || dicts.retentionLabels[0],
      responsibleUserId: staff[0].id,
    }));
    const result = bulkImportInventory(mapped);
    pushToast({
      title: `Imported ${result.added} inventory item(s)`,
      description: result.skipped > 0 ? `Skipped ${result.skipped} row(s).` : undefined,
      tone: result.added > 0 ? 'success' : 'warning',
    });
    setImportOpen(false);
    setImportPreview(null);
  };

  const exportRows = () =>
    filtered.map((r) => ({
      'Reference ID': r.refId,
      'Record Category': r.recordCategory,
      'System Label': r.systemLabel,
      Department: deptMap.get(r.owningDepartmentId)?.name ?? r.owningDepartmentId,
      Description: r.dataDescription,
      'Retention Label': r.retentionLabel,
      'Responsible User': staffMap.get(r.responsibleUserId)?.name ?? r.responsibleUserId,
      Status: r.status,
      Updated: formatDate(r.updatedAt),
    }));

  const columns: ColumnDef<DataInventoryRecord>[] = [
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
      key: 'recordCategory',
      label: 'Record Category',
      sortValue: (r) => r.recordCategory,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{r.recordCategory}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 max-w-xs">
            {r.dataDescription}
          </div>
        </div>
      ),
    },
    {
      key: 'systemLabel',
      label: 'System Label',
      sortValue: (r) => r.systemLabel,
      render: (r) => <span className="whitespace-nowrap">{r.systemLabel}</span>,
    },
    {
      key: 'dept',
      label: 'Owning Dept',
      sortValue: (r) => deptMap.get(r.owningDepartmentId)?.name ?? '',
      render: (r) => <span>{deptMap.get(r.owningDepartmentId)?.name ?? '—'}</span>,
    },
    {
      key: 'retentionLabel',
      label: 'Retention Label',
      sortValue: (r) => r.retentionLabel,
      render: (r) => <span className="text-xs text-slate-600 dark:text-slate-300">{r.retentionLabel}</span>,
    },
    {
      key: 'owner',
      label: 'Responsible User',
      sortValue: (r) => staffMap.get(r.responsibleUserId)?.name ?? '',
      render: (r) => <span className="whitespace-nowrap">{staffMap.get(r.responsibleUserId)?.name ?? '—'}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge label={r.status} />,
    },
    {
      key: 'updatedAt',
      label: 'Updated',
      sortValue: (r) => r.updatedAt,
      render: (r) => <span className="tabular-nums text-xs whitespace-nowrap">{formatDate(r.updatedAt)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="View details"
            onClick={() => navigate(`/inventory/${r.id}`)}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          {canUpdate && (
            <button
              type="button"
              title="Edit record"
              onClick={() => openEdit(r)}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {canArchive && (
            <button
              type="button"
              title={r.archived ? 'Restore' : 'Archive'}
              onClick={() => {
                toggleArchiveInventory(r.id);
                pushToast({
                  title: r.archived ? 'Record restored' : 'Record archived',
                  description: r.refId,
                  tone: 'info',
                });
              }}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
            >
              {r.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Data Inventory & Owners"
        subtitle="Catalog fictional record categories, systems, and staff-configured retention labels."
        actions={
          <>
            {canCreate && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <Button variant="outline" onClick={() => fileRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5" /> Import CSV/Excel
                </Button>
              </>
            )}
            {canExport && (
              <>
                <Button
                  variant="outline"
                  onClick={() => exportToCSV(exportRows(), 'leo-privacydesk-inventory')}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportToExcel(exportRows(), 'leo-privacydesk-inventory', 'Inventory')}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {canCreate && (
              <Button onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add Category
              </Button>
            )}
          </>
        }
      />

      <DemoNoticeBanner text="Inventory stores fictional category metadata only. Do not enter real personal records. Retention labels are staff-configured demo strings, not compliance advice." />

      <Card>
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference ID, category, system, or description..."
              className="pl-8"
            />
          </div>
          <Select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="md:w-48"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="md:w-40"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Under Review">Under Review</option>
            <option value="Deprecated">Deprecated</option>
            <option value="Archived">Archived</option>
          </Select>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-2 whitespace-nowrap cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-slate-300 text-lavender-600"
            />
            Show archived
          </label>
        </div>

        <DataTable
          rows={filtered}
          columns={columns}
          onRowClick={(r) => navigate(`/inventory/${r.id}`)}
        />
      </Card>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.refId}` : 'Register Data Inventory Category'}
        subtitle="Fictional metadata record — no real personal data."
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Reference ID" required error={errors.refId}>
              <Input
                value={form.refId}
                onChange={(e) => setForm({ ...form, refId: e.target.value })}
              />
            </Field>
            <Field label="Record Category" required error={errors.recordCategory}>
              <Select
                value={form.recordCategory}
                onChange={(e) => setForm({ ...form, recordCategory: e.target.value })}
              >
                {dicts.recordCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="System Label" required error={errors.systemLabel}>
              <Select
                value={form.systemLabel}
                onChange={(e) => setForm({ ...form, systemLabel: e.target.value })}
              >
                {dicts.systemLabels.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Owning Department" required error={errors.owningDepartmentId}>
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
            <Field label="Retention Label (Configured)" required error={errors.retentionLabel}>
              <Select
                value={form.retentionLabel}
                onChange={(e) => setForm({ ...form, retentionLabel: e.target.value })}
              >
                {dicts.retentionLabels.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Responsible User" required error={errors.responsibleUserId}>
              <Select
                value={form.responsibleUserId}
                onChange={(e) => setForm({ ...form, responsibleUserId: e.target.value })}
              >
                {staff.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status" required>
              <Select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as InventoryStatus })}
              >
                <option value="Active">Active</option>
                <option value="Under Review">Under Review</option>
                <option value="Deprecated">Deprecated</option>
                <option value="Archived">Archived</option>
              </Select>
            </Field>
            <Field label="Sensitivity Tier (Demo)">
              <Select
                value={form.sensitivityTier}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sensitivityTier: e.target.value as DataInventoryRecord['sensitivityTier'],
                  })
                }
              >
                <option value="Low (Demo)">Low (Demo)</option>
                <option value="Standard (Demo)">Standard (Demo)</option>
                <option value="Restricted (Demo)">Restricted (Demo)</option>
              </Select>
            </Field>
          </div>
          <Field label="Data Description" required error={errors.dataDescription}>
            <Textarea
              rows={3}
              value={form.dataDescription}
              onChange={(e) => setForm({ ...form, dataDescription: e.target.value })}
              placeholder="Describe the illustrative category fields stored (never include real personal data)."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Create Category'}</Button>
          </div>
        </form>
      </Modal>

      {/* Import Preview Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Preview Local Import"
        subtitle="Review detected rows before adding them to the local inventory."
        size="xl"
      >
        {importPreview && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Detected <strong>{importPreview.rows.length}</strong> rows with columns:{' '}
              <span className="font-mono">{importPreview.headers.join(', ')}</span>
            </p>
            <div className="overflow-x-auto max-h-64 border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {importPreview.headers.map((h) => (
                      <th key={h} className="px-2.5 py-2 text-left font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importPreview.rows.slice(0, 10).map((row, idx) => (
                    <tr key={idx}>
                      {importPreview.headers.map((h) => (
                        <td key={h} className="px-2.5 py-1.5">
                          {row[h]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setImportOpen(false)}>
                Cancel
              </Button>
              <Button variant="mint" onClick={confirmImport}>
                Import {importPreview.rows.length} Row(s)
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
