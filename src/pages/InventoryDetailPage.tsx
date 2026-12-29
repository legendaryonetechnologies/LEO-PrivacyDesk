import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Archive, RotateCcw, Clock, Inbox, BookOpenCheck, ListChecks } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { formatDate, formatDateTime } from '../lib/utils';
import { Button, Card, EmptyState, PageHeader, StatusBadge } from '../components/ui/Primitives';

export function InventoryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const item = usePrivacyStore((s) => s.inventory.find((i) => i.id === id));
  const departments = usePrivacyStore((s) => s.departments);
  const staff = usePrivacyStore((s) => s.staff);
  const requests = usePrivacyStore((s) => s.requests);
  const consents = usePrivacyStore((s) => s.consents);
  const tasks = usePrivacyStore((s) => s.tasks);
  const activeRole = usePrivacyStore((s) => s.activeRole);
  const toggleArchiveInventory = usePrivacyStore((s) => s.toggleArchiveInventory);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  if (!item) {
    return (
      <EmptyState
        title="Inventory record not found"
        description="The requested inventory item does not exist in local storage."
        action={<Button onClick={() => navigate('/inventory')}>Back to Inventory</Button>}
      />
    );
  }

  const dept = departments.find((d) => d.id === item.owningDepartmentId);
  const owner = staff.find((u) => u.id === item.responsibleUserId);
  const linkedRequests = requests.filter((r) => r.linkedInventoryIds.includes(item.id));
  const linkedConsents = consents.filter((c) => c.inventoryRefIds.includes(item.id));
  const linkedTasks = tasks.filter((t) => t.inventoryRefId === item.id);
  const canArchive = canPerform(activeRole, 'archive');

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/inventory" className="inline-flex items-center gap-1 hover:text-lavender-600">
          <ArrowLeft className="h-3.5 w-3.5" /> Data Inventory
        </Link>
        <span>/</span>
        <span className="font-mono text-slate-700 dark:text-slate-300">{item.refId}</span>
      </div>

      <PageHeader
        title={item.recordCategory}
        subtitle={`${item.systemLabel} · Owned by ${dept?.name ?? '—'}`}
        badge={<StatusBadge label={item.status} />}
        actions={
          canArchive && (
            <Button
              variant="outline"
              onClick={() => {
                toggleArchiveInventory(item.id);
                pushToast({
                  title: item.archived ? 'Record restored' : 'Record archived',
                  tone: 'info',
                });
              }}
            >
              {item.archived ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5" /> Archive
                </>
              )}
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold mb-3">Metadata Summary</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              {item.dataDescription}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs border-t border-slate-100 dark:border-slate-800 pt-4">
              <div>
                <div className="text-slate-400">Reference ID</div>
                <div className="font-mono font-medium mt-0.5">{item.refId}</div>
              </div>
              <div>
                <div className="text-slate-400">Retention Label</div>
                <div className="font-medium mt-0.5">{item.retentionLabel}</div>
              </div>
              <div>
                <div className="text-slate-400">Responsible User</div>
                <div className="font-medium mt-0.5">{owner?.name ?? '—'}</div>
              </div>
              <div>
                <div className="text-slate-400">Department Location</div>
                <div className="font-medium mt-0.5">{dept?.location ?? '—'}</div>
              </div>
              <div>
                <div className="text-slate-400">Sensitivity Tier</div>
                <div className="font-medium mt-0.5">{item.sensitivityTier}</div>
              </div>
              <div>
                <div className="text-slate-400">Last Updated</div>
                <div className="font-medium mt-0.5">{formatDate(item.updatedAt)}</div>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Inbox className="h-4 w-4 text-lavender-600" />
              <h2 className="text-sm font-semibold">Linked Privacy Requests ({linkedRequests.length})</h2>
            </div>
            {linkedRequests.length === 0 ? (
              <p className="text-xs text-slate-500">No requests currently reference this category.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {linkedRequests.map((r) => (
                  <Link
                    key={r.id}
                    to={`/requests/${r.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-2 -mx-2"
                  >
                    <div>
                      <span className="font-mono text-xs text-lavender-700 dark:text-lavender-300 mr-2">
                        {r.refId}
                      </span>
                      <span className="text-xs font-medium">{r.subjectAlias}</span>
                    </div>
                    <StatusBadge label={r.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ListChecks className="h-4 w-4 text-sky-600" />
              <h2 className="text-sm font-semibold">Linked Search Tasks ({linkedTasks.length})</h2>
            </div>
            {linkedTasks.length === 0 ? (
              <p className="text-xs text-slate-500">No search tasks reference this category yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {linkedTasks.map((t) => (
                  <Link
                    key={t.id}
                    to={`/tasks/${t.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-2 -mx-2"
                  >
                    <div>
                      <span className="font-mono text-xs text-slate-500 mr-2">{t.refId}</span>
                      <span className="text-xs font-medium">{t.taskTitle}</span>
                    </div>
                    <StatusBadge label={t.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <BookOpenCheck className="h-4 w-4 text-mint-600" />
              <h2 className="text-sm font-semibold">Consent Entries ({linkedConsents.length})</h2>
            </div>
            {linkedConsents.length === 0 ? (
              <p className="text-xs text-slate-500">No consent ledger entries link to this item.</p>
            ) : (
              <div className="space-y-2">
                {linkedConsents.map((c) => (
                  <Link
                    key={c.id}
                    to={`/consents/${c.id}`}
                    className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-lavender-400"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-lavender-700 dark:text-lavender-300">
                        {c.refId}
                      </span>
                      <StatusBadge label={c.status} />
                    </div>
                    <div className="text-xs font-medium mt-1">{c.subjectAlias}</div>
                    <div className="text-[11px] text-slate-500">{c.purposeLabel}</div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold">Revision History</h2>
            </div>
            <div className="space-y-3">
              {[...item.revisions].reverse().map((rev) => (
                <div
                  key={rev.version}
                  className="border-l-2 border-lavender-300 dark:border-lavender-700 pl-3 py-0.5"
                >
                  <div className="text-xs font-medium text-slate-900 dark:text-white">
                    v{rev.version} · {rev.summary}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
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
