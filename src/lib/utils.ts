import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatDate(value: string | null | undefined, pattern = 'dd MMM yyyy'): string {
  if (!value) return '—';
  const parsed = parseISO(value);
  if (!isValid(parsed)) {
    const fallback = new Date(value);
    if (!isValid(fallback)) return value;
    return format(fallback, pattern);
  }
  return format(parsed, pattern);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = parseISO(value);
  if (!isValid(parsed)) {
    const fallback = new Date(value);
    if (!isValid(fallback)) return value;
    return format(fallback, 'dd MMM yyyy, HH:mm');
  }
  return format(parsed, 'dd MMM yyyy, HH:mm');
}

export function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return null;
  return differenceInCalendarDays(parsed, new Date());
}

export function elapsedDaysBetween(startStr: string, endStr?: string | null): number {
  const start = parseISO(startStr);
  const end = endStr ? parseISO(endStr) : new Date();
  if (!isValid(start) || !isValid(end)) return 0;
  return Math.max(0, differenceInCalendarDays(end, start));
}

export function isOverdue(dateStr: string | null | undefined, closedStatuses: string[], currentStatus: string): boolean {
  if (!dateStr || closedStatuses.includes(currentStatus)) return false;
  const diff = daysUntil(dateStr);
  return diff !== null && diff < 0;
}

export function nextRefNumber(prefix: string, existingRefs: string[], year = new Date().getFullYear()): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let max = 0;
  for (const ref of existingRefs) {
    const match = ref.match(pattern);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  }
  return `${prefix}-${year}-${String(max + 1).padStart(4, '0')}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
