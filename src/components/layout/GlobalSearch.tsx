import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Database, BookOpenCheck, Inbox, ListChecks, FileCheck2, ClipboardList, X } from 'lucide-react';
import { usePrivacyStore } from '../../store/usePrivacyStore';

interface SearchResult {
  id: string;
  module: string;
  refId: string;
  title: string;
  subtitle: string;
  href: string;
  icon: typeof Search;
}

export function GlobalSearch({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const inventory = usePrivacyStore((s) => s.inventory);
  const consents = usePrivacyStore((s) => s.consents);
  const requests = usePrivacyStore((s) => s.requests);
  const tasks = usePrivacyStore((s) => s.tasks);
  const reviews = usePrivacyStore((s) => s.reviews);
  const audits = usePrivacyStore((s) => s.audits);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    for (const r of requests) {
      if (
        !q ||
        r.refId.toLowerCase().includes(q) ||
        r.subjectAlias.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      ) {
        list.push({
          id: r.id,
          module: 'Request',
          refId: r.refId,
          title: `${r.subjectAlias} — ${r.ruleSnapshot.typeLabel}`,
          subtitle: `${r.status} · Due ${r.configuredDueDate}`,
          href: `/requests/${r.id}`,
          icon: Inbox,
        });
      }
    }

    for (const c of consents) {
      if (
        !q ||
        c.refId.toLowerCase().includes(q) ||
        c.subjectAlias.toLowerCase().includes(q) ||
        c.purposeLabel.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q)
      ) {
        list.push({
          id: c.id,
          module: 'Consent',
          refId: c.refId,
          title: `${c.subjectAlias} — ${c.purposeLabel}`,
          subtitle: `${c.consentEntry} (${c.version}) · ${c.status}`,
          href: `/consents/${c.id}`,
          icon: BookOpenCheck,
        });
      }
    }

    for (const i of inventory) {
      if (
        !q ||
        i.refId.toLowerCase().includes(q) ||
        i.recordCategory.toLowerCase().includes(q) ||
        i.systemLabel.toLowerCase().includes(q) ||
        i.dataDescription.toLowerCase().includes(q)
      ) {
        list.push({
          id: i.id,
          module: 'Inventory',
          refId: i.refId,
          title: `${i.recordCategory}`,
          subtitle: `${i.systemLabel} · ${i.status}`,
          href: `/inventory/${i.id}`,
          icon: Database,
        });
      }
    }

    for (const t of tasks) {
      if (
        !q ||
        t.refId.toLowerCase().includes(q) ||
        t.taskTitle.toLowerCase().includes(q) ||
        t.recordCategory.toLowerCase().includes(q)
      ) {
        list.push({
          id: t.id,
          module: 'Task',
          refId: t.refId,
          title: t.taskTitle,
          subtitle: `${t.status} · Due ${t.dueDate}`,
          href: `/tasks/${t.id}`,
          icon: ListChecks,
        });
      }
    }

    for (const rv of reviews) {
      if (
        !q ||
        rv.refId.toLowerCase().includes(q) ||
        rv.draftResponse.toLowerCase().includes(q) ||
        rv.approvalDecision.toLowerCase().includes(q)
      ) {
        list.push({
          id: rv.id,
          module: 'Review',
          refId: rv.refId,
          title: `${rv.approvalDecision} (v${rv.version})`,
          subtitle: rv.draftResponse.slice(0, 70),
          href: `/reviews/${rv.id}`,
          icon: FileCheck2,
        });
      }
    }

    for (const a of audits) {
      if (
        !q ||
        a.refId.toLowerCase().includes(q) ||
        a.stageChangeLabel.toLowerCase().includes(q) ||
        a.closureRecord.toLowerCase().includes(q)
      ) {
        list.push({
          id: a.id,
          module: 'Audit',
          refId: a.refId,
          title: a.stageChangeLabel,
          subtitle: `${a.outcome} · ${a.period}`,
          href: `/audit`,
          icon: ClipboardList,
        });
      }
    }

    return list.slice(0, 18);
  }, [query, requests, consents, inventory, tasks, reviews, audits]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-[1px] pt-16 sm:pt-24 px-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search requests, aliases, consent entries, inventory, tasks, reviews..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No records match "{query}".
            </div>
          ) : (
            results.map((r) => {
              const Icon = r.icon;
              return (
                <button
                  key={`${r.module}-${r.id}`}
                  type="button"
                  onClick={() => {
                    navigate(r.href);
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-lavender-50/70 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-lavender-700 dark:text-lavender-300">
                        {r.refId}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        {r.module}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                      {r.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {r.subtitle}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Showing up to 18 matches across all local records</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
}

