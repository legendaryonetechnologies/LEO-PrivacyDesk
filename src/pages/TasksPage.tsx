import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Download, FileSpreadsheet, AlertCircle } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { taskSchema } from '../lib/validation';
import { exportToCSV, exportToExcel } from '../lib/exports';
import { formatDate, isOverdue } from '../lib/utils';
import type { SearchTaskRecord, TaskStatus } from '../types/domain';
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

export function TasksPage() {
  const navigate = useNavigate();

  const tasks = usePrivacyStore((s) => s.tasks);
  const requests = usePrivacyStore((s) => s.requests);
  const departments = usePrivacyStore((s) => s.departments);
  const staff = usePrivacyStore((s) => s.staff);
  const inventory = usePrivacyStore((s) => s.inventory);
  const dicts = usePrivacyStore((s) => s.settings.dictionaries);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const createTask = usePrivacyStore((s) => s.createTask);
  const updateTask = usePrivacyStore((s) => s.updateTask);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const canCreate = canPerform(activeRole, 'create');
  const canUpdate = canPerform(activeRole, 'update');
  const canExport = canPerform(activeRole, 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    requestId: requests[0]?.id ?? '',
    departmentId: departments[0]?.id ?? '',
    taskTitle: '',
    recordCategory: dicts.recordCategories[0] ?? '',
    ownerId: staff[0]?.id ?? '',
    dueDate: new Date().toISOString().slice(0, 10),
    findingNote: '',
    inventoryRefId: '',
    status: 'Pending' as TaskStatus,
  });

  const reqMap = useMemo(() => new Map(requests.map((r) => [r.id, r])), [requests]);
  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.archived) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (deptFilter !== 'all' && t.departmentId !== deptFilter) return false;
      if (
        q &&
        !t.refId.toLowerCase().includes(q) &&
        !t.taskTitle.toLowerCase().includes(q) &&
        !t.recordCategory.toLowerCase().includes(q) &&
        !(reqMap.get(t.requestId)?.refId.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, search, statusFilter, deptFilter, reqMap]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = taskSchema.safeParse({
      ...form,
      inventoryRefId: form.inventoryRefId || null,
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        map[String(i.path[0])] = i.message;
      });
      setErrors(map);
      return;
    }
    const res = createTask({
      ...parsed.data,
      inventoryRefId: parsed.data.inventoryRefId ?? null,
    });
    if (!res.ok) {
      pushToast({ title: 'Could not create task', description: res.error, tone: 'error' });
      return;
    }
    pushToast({ title: 'Search task created', description: parsed.data.taskTitle, tone: 'success' });
    setModalOpen(false);
  };

  const exportRows = () =>
    filtered.map((t) => ({
      'Task Ref': t.refId,
      Request: reqMap.get(t.requestId)?.refId ?? '',
      Department: deptMap.get(t.departmentId)?.name ?? '',
      Task: t.taskTitle,
      Category: t.recordCategory,
      Owner: staffMap.get(t.ownerId)?.name ?? '',
      'Due Date': t.dueDate,
      Status: t.status,
      'Finding Note': t.findingNote,
    }));

  const columns: ColumnDef<SearchTaskRecord>[] = [
    {
      key: 'refId',
      label: 'Reference',
      sortValue: (t) => t.refId,
      render: (t) => (
        <span className="font-mono text-xs font-medium text-lavender-700 dark:text-lavender-300">
          {t.refId}
        </span>
      ),
    },
    {
      key: 'request',
      label: 'Request',
      sortValue: (t) => reqMap.get(t.requestId)?.refId ?? '',
      render: (t) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {reqMap.get(t.requestId)?.refId ?? '—'}
        </span>
      ),
    },
    {
      key: 'taskTitle',
      label: 'Search Task',
      sortValue: (t) => t.taskTitle,
      render: (t) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{t.taskTitle}</div>
          <div className="text-[11px] text-slate-500 line-clamp-1 max-w-xs">{t.findingNote}</div>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      sortValue: (t) => deptMap.get(t.departmentId)?.name ?? '',
      render: (t) => <span>{deptMap.get(t.departmentId)?.name ?? '—'}</span>,
    },
    {
      key: 'owner',
      label: 'Owner',
      sortValue: (t) => staffMap.get(t.ownerId)?.name ?? '',
      render: (t) => <span className="whitespace-nowrap">{staffMap.get(t.ownerId)?.name ?? '—'}</span>,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortValue: (t) => t.dueDate,
      render: (t) => {
        const overdue = isOverdue(t.dueDate, ['Completed', 'Cancelled'], t.status);
        return (
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className={`tabular-nums text-xs ${overdue ? 'text-rose-600 font-semibold' : ''}`}>
              {formatDate(t.dueDate)}
            </span>
            {overdue && <AlertCircle className="h-3.5 w-3.5 text-rose-500" />}
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (t) => t.status,
      render: (t) =>
        canUpdate ? (
          <select
            value={t.status}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              updateTask(t.id, { status: e.target.value as TaskStatus });
              pushToast({ title: `Task marked ${e.target.value}`, description: t.refId, tone: 'info' });
            }}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium cursor-pointer"
          >
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Blocked">Blocked</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        ) : (
          <StatusBadge label={t.status} />
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tasks & Search Log"
        subtitle="Track simulated department searches and response contributions linked to intake requests."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" onClick={() => exportToCSV(exportRows(), 'leo-privacydesk-tasks')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportToExcel(exportRows(), 'leo-privacydesk-tasks', 'Search Tasks')}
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
                    departmentId: departments[0]?.id ?? '',
                    taskTitle: '',
                    recordCategory: dicts.recordCategories[0] ?? '',
                    ownerId: staff[0]?.id ?? '',
                    dueDate: new Date().toISOString().slice(0, 10),
                    findingNote: '',
                    inventoryRefId: '',
                    status: 'Pending',
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Task
              </Button>
            )}
          </>
        }
      />

      <DemoNoticeBanner text="Tracks simulated searches and manual finding notes only. No external systems are queried and no real personal data is retrieved." />

      <Card>
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task ref, request ref, title, or category..."
              className="pl-8"
            />
          </div>
          <Select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="md:w-48">
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="md:w-40">
            <option value="all">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Blocked">Blocked</option>
            <option value="Cancelled">Cancelled</option>
          </Select>
        </div>

        <DataTable rows={filtered} columns={columns} onRowClick={(t) => navigate(`/tasks/${t.id}`)} />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Search Task">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Linked Request" required error={errors.requestId}>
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
            <Field label="Department" required>
              <Select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Record Category" required>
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
            <Field label="Owner" required>
              <Select
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
              >
                {staff.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due Date" required>
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </Field>
            <Field label="Inventory Link (Optional)">
              <Select
                value={form.inventoryRefId}
                onChange={(e) => setForm({ ...form, inventoryRefId: e.target.value })}
              >
                <option value="">None</option>
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.refId} — {i.recordCategory}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Task Description" required error={errors.taskTitle}>
            <Input
              value={form.taskTitle}
              onChange={(e) => setForm({ ...form, taskTitle: e.target.value })}
              placeholder="e.g. Check DeskFlow tickets for alias references"
            />
          </Field>
          <Field label="Finding Note">
            <Textarea
              rows={3}
              value={form.findingNote}
              onChange={(e) => setForm({ ...form, findingNote: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
