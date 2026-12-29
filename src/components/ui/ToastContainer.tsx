import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { usePrivacyStore } from '../../store/usePrivacyStore';
import { cn } from '../../lib/utils';

export function ToastContainer() {
  const toasts = usePrivacyStore((s) => s.toasts);
  const dismissToast = usePrivacyStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 no-print">
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'error'
            ? XCircle
            : t.tone === 'warning'
            ? AlertTriangle
            : Info;
        const colors = {
          success: 'border-mint-200 bg-white text-slate-900 dark:bg-slate-900 dark:border-mint-800 dark:text-white',
          error: 'border-rose-200 bg-white text-slate-900 dark:bg-slate-900 dark:border-rose-800 dark:text-white',
          warning: 'border-amber-200 bg-white text-slate-900 dark:bg-slate-900 dark:border-amber-800 dark:text-white',
          info: 'border-lavender-200 bg-white text-slate-900 dark:bg-slate-900 dark:border-lavender-800 dark:text-white',
        }[t.tone];
        const iconColor = {
          success: 'text-mint-600',
          error: 'text-rose-600',
          warning: 'text-amber-600',
          info: 'text-lavender-600',
        }[t.tone];

        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              'flex items-start gap-2.5 rounded-xl border p-3 shadow-lg',
              colors
            )}
          >
            <Icon className={cn('h-4 w-4 shrink-0 mt-0.5', iconColor)} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold">{t.title}</div>
              {t.description && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

