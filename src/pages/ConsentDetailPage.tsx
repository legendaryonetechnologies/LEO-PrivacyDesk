import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Database, GitBranch } from 'lucide-react';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { formatDate, formatDateTime } from '../lib/utils';
import { Button, Card, EmptyState, PageHeader, StatusBadge, Textarea } from '../components/ui/Primitives';

export function ConsentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const consents = usePrivacyStore((s) => s.consents);
  const inventory = usePrivacyStore((s) => s.inventory);
  const staff = usePrivacyStore((s) => s.staff);
  const markConsentDisputed = usePrivacyStore((s) => s.markConsentDisputed);
  const pushToast = usePrivacyStore((s) => s.pushToast);

  const entry = consents.find((c) => c.id === id);
  const [disputeNote, setDisputeNote] = useState('');

  if (!entry) {
    return (
      <EmptyState
        title="Consent entry not found"
        description="The requested ledger entry does not exist."
        action={<Button onClick={() => navigate('/consents')}>Back to Consent Ledger</Button>}
      />
    );
  }

  const chain = consents
    .filter((c) => c.subjectAlias === entry.subjectAlias && c.purposeLabel === entry.purposeLabel)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const linkedInventory = inventory.filter((i) => entry.inventoryRefIds.includes(i.id));
  const recorder = staff.find((u) => u.id === entry.recordedByUserId);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/consents" className="inline-flex items-center gap-1 hover:text-lavender-600">
          <ArrowLeft className="h-3.5 w-3.5" /> Consent Ledger
        </Link>
        <span>/</span>
        <span className="font-mono text-slate-700 dark:text-slate-300">{entry.refId}</span>
      </div>

      <PageHeader
        title={`${entry.subjectAlias} — ${entry.purposeLabel}`}
        subtitle={`Entry ${entry.refId} · ${entry.version} · Recorded ${formatDateTime(entry.timestamp)}`}
        badge={
          <div className="flex items-center gap-1.5">
            <StatusBadge label={entry.consentEntry} />
            <StatusBadge label={entry.status} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold mb-3">Ledger Entry Details</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="text-slate-400">Reference ID</div>
                <div className="font-mono font-medium mt-0.5">{entry.refId}</div>
              </div>
              <div>
                <div className="text-slate-400">Subject Alias</div>
                <div className="font-medium mt-0.5">{entry.subjectAlias}</div>
              </div>
              <div>
                <div className="text-slate-400">Source Label</div>
                <div className="font-medium mt-0.5">{entry.sourceLabel}</div>
              </div>
              <div>
                <div className="text-slate-400">Version</div>
                <div className="font-mono font-medium mt-0.5">{entry.version}</div>
              </div>
              <div>
                <div className="text-slate-400">Withdrawn Date</div>
                <div className="font-medium mt-0.5">{formatDate(entry.withdrawnDate)}</div>
              </div>
              <div>
                <div className="text-slate-400">Recorded By</div>
                <div className="font-medium mt-0.5">{recorder?.name ?? '—'}</div>
              </div>
            </div>
            {entry.note && (
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-400 mb-1">Note</div>
                <p className="text-sm text-slate-700 dark:text-slate-200">{entry.note}</p>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <GitBranch className="h-4 w-4 text-lavender-600" />
              <h2 className="text-sm font-semibold">Append-Only Version Chain ({chain.length})</h2>
            </div>
            <div className="space-y-3">
              {chain.map((c) => (
                <Link
                  key={c.id}
                  to={`/consents/${c.id}`}
                  className={`block rounded-lg border p-3 transition-colors ${
                    c.id === entry.id
                      ? 'border-lavender-400 bg-lavender-50/40 dark:bg-lavender-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium text-lavender-700 dark:text-lavender-300">
                        {c.refId}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">{c.version}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge label={c.consentEntry} />
                      <StatusBadge label={c.status} />
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {formatDateTime(c.timestamp)} · {c.sourceLabel}
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Database className="h-4 w-4 text-mint-600" />
              <h2 className="text-sm font-semibold">Linked Inventory ({linkedInventory.length})</h2>
            </div>
            {linkedInventory.length === 0 ? (
              <p className="text-xs text-slate-500">No inventory categories linked.</p>
            ) : (
              <div className="space-y-2">
                {linkedInventory.map((i) => (
                  <Link
                    key={i.id}
                    to={`/inventory/${i.id}`}
                    className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-lavender-400"
                  >
                    <div className="font-mono text-[11px] text-lavender-700 dark:text-lavender-300">
                      {i.refId}
                    </div>
                    <div className="text-xs font-medium">{i.recordCategory}</div>
                    <div className="text-[11px] text-slate-500">{i.systemLabel}</div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {entry.status !== 'Disputed' && (
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-semibold">Flag Disputed</h2>
              </div>
              <p className="text-[11px] text-slate-500 mb-3">
                Mark this fictional entry for coordinator follow-up without deleting history.
              </p>
              <Textarea
                rows={2}
                value={disputeNote}
                onChange={(e) => setDisputeNote(e.target.value)}
                placeholder="Reason for flagging this entry..."
                className="mb-2"
              />
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => {
                  markConsentDisputed(entry.id, disputeNote);
                  setDisputeNote('');
                  pushToast({ title: 'Entry flagged disputed', description: entry.refId, tone: 'warning' });
                }}
              >
                Flag for Follow-up
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
