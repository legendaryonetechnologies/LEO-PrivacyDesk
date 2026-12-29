import React, { useState } from 'react';
import { X, AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '../../lib/utils';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {!imgFailed ? (
        <img
          src="/logo.png"
          alt="Legendary One"
          onError={() => setImgFailed(true)}
          className="h-8 w-8 rounded-lg object-contain bg-white p-0.5 border border-slate-200 dark:border-slate-700 shrink-0"
        />
      ) : (
        <div className="h-8 w-8 rounded-lg bg-slate-900 dark:bg-lavender-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
          LO
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="font-semibold text-sm tracking-tight text-slate-900 dark:text-white truncate">
            LEO PrivacyDesk
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            Powered by Legendary One
          </div>
        </div>
      )}
    </div>
  );
}

export function PrintHeaderFooter({
  title,
  subtitle,
  orgName,
  footerNote,
}: {
  title: string;
  subtitle?: string;
  orgName: string;
  footerNote: string;
}) {
  return (
    <div className="print-only mb-6 border-b border-slate-300 pb-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Legendary One" className="h-10 w-10 object-contain" />
          <div>
            <h1 className="text-lg font-bold text-slate-900">{title}</h1>
            <p className="text-xs text-slate-600">{subtitle ?? orgName}</p>
          </div>
        </div>
        <div className="text-right text-[10px] text-slate-500">
          <div className="font-semibold text-slate-800">LEO PrivacyDesk</div>
          <div>Generated: {new Date().toLocaleString()}</div>
          <div>{footerNote}</div>
        </div>
      </div>
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  // Mint positive / active / approved / closed
  Active: 'bg-mint-100 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-200 dark:border-mint-800',
  Approved: 'bg-mint-100 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-200 dark:border-mint-800',
  'Approved for Demo Close':
    'bg-mint-100 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-200 dark:border-mint-800',
  Completed: 'bg-mint-100 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-200 dark:border-mint-800',
  Closed: 'bg-mint-100 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-200 dark:border-mint-800',
  Granted: 'bg-mint-100 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-200 dark:border-mint-800',
  'Re-confirmed': 'bg-mint-100 text-mint-800 border-mint-200 dark:bg-mint-900/40 dark:text-mint-200 dark:border-mint-800',
  'Staff Attested (Demo)':
    'bg-mint-50 text-mint-700 border-mint-200 dark:bg-mint-900/30 dark:text-mint-300 dark:border-mint-800',
  'Simulated Dispatch Logged':
    'bg-mint-50 text-mint-700 border-mint-200 dark:bg-mint-900/30 dark:text-mint-300 dark:border-mint-800',

  // Lavender workflow / review / progress
  'Draft Review':
    'bg-lavender-100 text-lavender-800 border-lavender-200 dark:bg-lavender-900/40 dark:text-lavender-200 dark:border-lavender-800',
  'Owner Assigned':
    'bg-lavender-50 text-lavender-700 border-lavender-200 dark:bg-lavender-900/30 dark:text-lavender-300 dark:border-lavender-800',
  'Search In Progress':
    'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-800',
  'In Progress':
    'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-800',
  Updated:
    'bg-lavender-100 text-lavender-800 border-lavender-200 dark:bg-lavender-900/40 dark:text-lavender-200 dark:border-lavender-800',
  Intake:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
  'Pending Review':
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800',
  Pending:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800',
  'Under Review':
    'bg-lavender-100 text-lavender-800 border-lavender-200 dark:bg-lavender-900/40 dark:text-lavender-200 dark:border-lavender-800',
  'Changes Requested':
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800',
  'On Hold':
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800',
  'Exception Logged':
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800',
  Restricted:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800',

  // Rose / negative / blocked / withdrawn / disputed
  Rejected: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-800',
  Blocked: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-800',
  Disputed: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-800',
  Withdrawn: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800',
  Overdue: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-800',
  Urgent: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-800',
  High: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800',
  Escalated: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:border-rose-800',

  // Slate neutral
  Superseded:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  Deprecated:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  Archived:
    'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  Cancelled:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
};

export function StatusBadge({ label, className }: { label: string; className?: string }) {
  const style =
    STATUS_STYLES[label] ??
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        style,
        className
      )}
    >
      {label}
    </span>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'mint' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'xs' | 'sm' | 'md';
}

export function Button({
  variant = 'primary',
  size = 'sm',
  className,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-lavender-600 text-white hover:bg-lavender-700 focus-visible:ring-lavender-500 dark:bg-lavender-600 dark:hover:bg-lavender-500',
    mint:
      'bg-mint-600 text-white hover:bg-mint-700 focus-visible:ring-mint-500 dark:bg-mint-600 dark:hover:bg-mint-500',
    secondary:
      'bg-slate-900 text-white hover:bg-slate-800 focus-visible:ring-slate-500 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white',
    outline:
      'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
    ghost:
      'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-500',
  };
  const sizes = {
    xs: 'px-2 py-1 text-xs rounded-md gap-1',
    sm: 'px-3 py-1.5 text-xs font-medium rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm font-medium rounded-lg gap-2',
  };
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
        variants[variant],
        sizes[size],
        className
      )}
    />
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 print-card',
        className
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5 no-print">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-lavender-500 focus:outline-none focus:ring-2 focus:ring-lavender-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100',
        props.className
      )}
    />
  );
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-lavender-500 focus:outline-none focus:ring-2 focus:ring-lavender-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100',
        props.className
      )}
    />
  );
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cn(
        'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-lavender-500 focus:outline-none focus:ring-2 focus:ring-lavender-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100',
        props.className
      )}
    />
  );
}

export function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
      {!error && hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  if (!open) return null;
  const maxW = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }[size];
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'w-full rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 max-h-[90vh] flex flex-col',
          maxW
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'warning',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: 'danger' | 'warning' | 'info';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  const Icon =
    tone === 'danger' ? ShieldAlert : tone === 'warning' ? AlertTriangle : Info;
  const iconColor =
    tone === 'danger'
      ? 'text-rose-600 bg-rose-50 dark:bg-rose-900/30'
      : tone === 'warning'
      ? 'text-amber-600 bg-amber-50 dark:bg-amber-900/30'
      : 'text-lavender-600 bg-lavender-50 dark:bg-lavender-900/30';
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <div className="flex gap-3">
        <div className={cn('h-10 w-10 rounded-full flex items-center justify-center shrink-0', iconColor)}>
          <Icon className="h-5 w-5" />
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
      </div>
      <div className="flex justify-end gap-2 mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
        {icon ?? <CheckCircle2 className="h-6 w-6" />}
      </div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DemoNoticeBanner({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-lavender-200 bg-lavender-50/70 px-3 py-2 text-xs text-lavender-900 dark:border-lavender-800/60 dark:bg-lavender-950/40 dark:text-lavender-200 no-print">
      <Info className="h-4 w-4 shrink-0 mt-0.5 text-lavender-600 dark:text-lavender-400" />
      <span>{text}</span>
    </div>
  );
}

