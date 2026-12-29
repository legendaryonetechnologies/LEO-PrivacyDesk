import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { formatDate } from '../lib/utils';
import type { TaskStatus } from '../types/domain';
import {
  Button,
  Card,
  EmptyState,
  Field,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../components/ui/Primitives';

export function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const task = usePrivacyStore((s) => s.tasks.find((t) => t.id === id));
  const request = usePrivacyStore((s) => s.requests.find((r) => r.id === task?.requestId));
  const dept = usePrivacyStore((s) => s.departments.find((d) => d.id === task?.departmentId));
  const owner = usePrivacyStore((s) => s.staff.find((u) => u.id === task?.ownerId));
  const inv = usePrivacyStore((s) => s.inventory.find((i) => i.id === task?.inventoryRefId));
  const updateTask = usePrivacyStore((s) => s.updateTask);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'Pending');
  const [findingNote, setFindingNote] = useState(task?.findingNote ?? '');

  if (!task) {
    return (
      <EmptyState
        title="Task not found"
        description="This search task record could not be found."
        action={<Button onClick={() => navigate('/tasks')}>Back to Tasks</Button>}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/tasks" className="inline-flex items-center gap-1 hover:text-lavender-600">
          <ArrowLeft className="h-3.5 w-3.5" /> Tasks & Search Log
        </Link>
        <span>/</span>
        <span className="font-mono text-slate-700 dark:text-slate-300">{task.refId}</span>
      </div>

      <PageHeader
        title={task.taskTitle}
        subtitle={`${task.refId} · ${dept?.name ?? '—'} · Owner ${owner?.name ?? '—'}`}
        badge={<StatusBadge label={task.status} />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <h2 className="text-sm font-semibold">Update Simulated Search Finding</h2>
          <Field label="Task Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Blocked">Blocked</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          </Field>
          <Field label="Finding Note (Fictional / Internal Only)">
            <Textarea
              rows={5}
              value={findingNote}
              onChange={(e) => setFindingNote(e.target.value)}
              placeholder="Document synthetic findings or blocker notes..."
            />
          </Field>
          <div className="flex justify-end">
            <Button
              onClick={() => {
                updateTask(task.id, { status, findingNote });
                pushToast({ title: 'Task saved', description: `${task.refId} updated.`, tone: 'success' });
              }}
            >
              <Save className="h-3.5 w-3.5" /> Save Task Update
            </Button>
          </div>
        </Card>

        <Card className="p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold">Linked Context</h2>
          <div>
            <div className="text-slate-400">Due Date</div>
            <div className="font-medium mt-0.5">{formatDate(task.dueDate)}</div>
          </div>
          <div>
            <div className="text-slate-400">Completed Date</div>
            <div className="font-medium mt-0.5">{formatDate(task.completedDate)}</div>
          </div>
          <div>
            <div className="text-slate-400">Record Category</div>
            <div className="font-medium mt-0.5">{task.recordCategory}</div>
          </div>
          {request && (
            <Link
              to={`/requests/${request.id}`}
              className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-lavender-400 mt-2"
            >
              <div className="text-[10px] text-lavender-600 font-mono">{request.refId}</div>
              <div className="font-medium">{request.subjectAlias}</div>
              <div className="mt-1">
                <StatusBadge label={request.status} />
              </div>
            </Link>
          )}
          {inv && (
            <Link
              to={`/inventory/${inv.id}`}
              className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-mint-400"
            >
              <div className="text-[10px] text-mint-600 font-mono">{inv.refId}</div>
              <div className="font-medium">{inv.recordCategory}</div>
            </Link>
          )}
        </Card>
      </div>
    </div>
  );
}
