import type { UserRole } from '../types/domain';

export type PermissionAction =
  | 'read'
  | 'create'
  | 'update'
  | 'approve'
  | 'archive'
  | 'export'
  | 'configure'
  | 'append_consent'
  | 'reset_demo';

export interface RoleMeta {
  role: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeColor: string;
}

export const ROLE_META: Record<UserRole, RoleMeta> = {
  admin: {
    role: 'admin',
    label: 'Administrator (Demo)',
    shortLabel: 'Admin',
    description: 'Full demonstration access across all modules, settings, approvals, and backups.',
    badgeColor: 'bg-lavender-100 text-lavender-800 dark:bg-lavender-900/50 dark:text-lavender-200',
  },
  privacy_coordinator: {
    role: 'privacy_coordinator',
    label: 'Privacy Coordinator',
    shortLabel: 'Coordinator',
    description: 'Registers requests, assigns owners, manages inventory & consent ledger, exports summaries.',
    badgeColor: 'bg-mint-100 text-mint-800 dark:bg-mint-900/50 dark:text-mint-200',
  },
  department_owner: {
    role: 'department_owner',
    label: 'Department Record Owner',
    shortLabel: 'Dept Owner',
    description: 'Maintains assigned department inventory and updates search tasks & finding notes.',
    badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
  },
  reviewer: {
    role: 'reviewer',
    label: 'Draft Reviewer',
    shortLabel: 'Reviewer',
    description: 'Inspects drafts, enters redaction notes, approves or requests revisions, views audit trail.',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  },
  support_staff: {
    role: 'support_staff',
    label: 'Support Staff',
    shortLabel: 'Support',
    description: 'Logs initial fictional requests, records consent entries, and views non-admin summaries.',
    badgeColor: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
  },
};

export const ROLE_LIST: UserRole[] = [
  'admin',
  'privacy_coordinator',
  'department_owner',
  'reviewer',
  'support_staff',
];

const PERMISSION_MATRIX: Record<UserRole, Set<PermissionAction>> = {
  admin: new Set([
    'read',
    'create',
    'update',
    'approve',
    'archive',
    'export',
    'configure',
    'append_consent',
    'reset_demo',
  ]),
  privacy_coordinator: new Set([
    'read',
    'create',
    'update',
    'archive',
    'export',
    'append_consent',
  ]),
  department_owner: new Set(['read', 'create', 'update']),
  reviewer: new Set(['read', 'approve', 'export']),
  support_staff: new Set(['read', 'create', 'append_consent']),
};

export function canPerform(role: UserRole, action: PermissionAction): boolean {
  return PERMISSION_MATRIX[role]?.has(action) ?? false;
}

export function getRolePermissions(role: UserRole): PermissionAction[] {
  return Array.from(PERMISSION_MATRIX[role] ?? []);
}
