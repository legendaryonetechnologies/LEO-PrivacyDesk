export type UserRole =
  | 'admin'
  | 'privacy_coordinator'
  | 'department_owner'
  | 'reviewer'
  | 'support_staff';

export type InventoryStatus = 'Active' | 'Under Review' | 'Deprecated' | 'Archived';
export type ConsentStatus = 'Active' | 'Withdrawn' | 'Superseded' | 'Disputed';
export type ConsentActionType = 'Granted' | 'Updated' | 'Withdrawn' | 'Re-confirmed' | 'Restricted';

export type RequestStage =
  | 'Intake'
  | 'Owner Assigned'
  | 'Search In Progress'
  | 'Draft Review'
  | 'Approved for Demo Close'
  | 'Closed'
  | 'On Hold'
  | 'Rejected';

export type VerificationStatus =
  | 'Not Recorded'
  | 'Staff Attested (Demo)'
  | 'Follow-up Noted'
  | 'Escalated';

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Blocked' | 'Cancelled';
export type ApprovalDecision = 'Pending Review' | 'Approved' | 'Changes Requested' | 'Rejected';
export type SendingLabel =
  | 'Not Prepared'
  | 'Draft Internal Only'
  | 'Simulated Dispatch Logged'
  | 'Suppressed (Demo Hold)';

export type AuditOutcome = 'Completed' | 'Exception Logged' | 'Reopened' | 'Cancelled' | 'In Progress';

export interface RevisionEntry {
  version: number;
  changedAt: string;
  changedBy: string;
  summary: string;
  snapshot: Record<string, string | number | boolean | null | undefined>;
}

export interface CommentEntry {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  createdAt: string;
}

export interface DepartmentRef {
  id: string;
  code: string;
  name: string;
  location: string;
  leadUserId: string;
  description: string;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentId: string;
  branch: string;
  active: boolean;
}

export interface RequestTypeRule {
  id: string;
  code: string;
  label: string;
  defaultDueDays: number;
  requiresReviewer: boolean;
  description: string;
}

// 01. Data Inventory & Owners
export interface DataInventoryRecord {
  id: string;
  refId: string;
  recordCategory: string;
  systemLabel: string;
  owningDepartmentId: string;
  dataDescription: string;
  retentionLabel: string;
  responsibleUserId: string;
  status: InventoryStatus;
  sensitivityTier: 'Low (Demo)' | 'Standard (Demo)' | 'Restricted (Demo)';
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

// 02. Consent Record Ledger (append-only style)
export interface ConsentLedgerRecord {
  id: string;
  refId: string;
  subjectAlias: string;
  purposeLabel: string;
  consentEntry: ConsentActionType;
  sourceLabel: string;
  timestamp: string;
  version: string;
  withdrawnDate: string | null;
  status: ConsentStatus;
  note: string;
  previousEntryId: string | null;
  inventoryRefIds: string[];
  recordedByUserId: string;
  createdAt: string;
  updatedAt: string;
}

// 03. Request Intake
export interface PrivacyRequestRecord {
  id: string;
  refId: string;
  subjectAlias: string;
  requestTypeId: string;
  intakeDate: string;
  verificationStatus: VerificationStatus;
  configuredDueDate: string;
  assignedOwnerId: string;
  owningDepartmentId: string;
  branch: string;
  status: RequestStage;
  priority: 'Low' | 'Normal' | 'High' | 'Urgent';
  summary: string;
  channel: string;
  ruleSnapshot: {
    typeLabel: string;
    defaultDueDays: number;
    requiresReviewer: boolean;
  };
  linkedInventoryIds: string[];
  linkedConsentIds: string[];
  closedAt: string | null;
  demoOutcomeNote: string;
  archived: boolean;
  comments: CommentEntry[];
  revisions: RevisionEntry[];
  createdAt: string;
  updatedAt: string;
}

// 04. Tasks & Search Log
export interface SearchTaskRecord {
  id: string;
  refId: string;
  requestId: string;
  departmentId: string;
  taskTitle: string;
  recordCategory: string;
  ownerId: string;
  dueDate: string;
  completedDate: string | null;
  findingNote: string;
  inventoryRefId: string | null;
  status: TaskStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

// 05. Review & Response Draft
export interface ReviewDraftRecord {
  id: string;
  refId: string;
  requestId: string;
  draftResponse: string;
  reviewerId: string;
  approvalDecision: ApprovalDecision;
  redactionNote: string;
  version: number;
  sendingLabel: SendingLabel;
  reviewedAt: string | null;
  archived: boolean;
  revisions: RevisionEntry[];
  createdAt: string;
  updatedAt: string;
}

// 06. Audit & Reporting Entry
export interface AuditLogRecord {
  id: string;
  refId: string;
  requestId: string;
  stageChangeLabel: string;
  fromStage: string;
  toStage: string;
  dueDate: string;
  closureRecord: string;
  exceptionReason: string;
  period: string; // e.g. '2026-12'
  exportLabel: string;
  elapsedDays: number;
  outcome: AuditOutcome;
  actorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  module:
    | 'inventory'
    | 'consent'
    | 'requests'
    | 'tasks'
    | 'reviews'
    | 'audit'
    | 'settings'
    | 'system';
  action: string;
  entityRefId: string;
  entityId?: string;
  detail: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'danger';
  createdAt: string;
  read: boolean;
  link?: string;
}

export interface AppDictionaries {
  recordCategories: string[];
  systemLabels: string[];
  retentionLabels: string[];
  purposeLabels: string[];
  sourceLabels: string[];
  intakeChannels: string[];
  branches: string[];
  stageChangeLabels: string[];
}

export interface NumberingSettings {
  inventoryPrefix: string;
  consentPrefix: string;
  requestPrefix: string;
  taskPrefix: string;
  reviewPrefix: string;
  auditPrefix: string;
}

export interface BusinessProfile {
  organizationName: string;
  displayBranch: string;
  address: string;
  city: string;
  state: string;
  contactEmail: string;
  contactPhone: string;
  currency: string;
  dateFormat: string;
  workingHours: string;
  demoDisclaimer: string;
  printFooterNote: string;
}

export interface WorkflowRules {
  defaultWarningDaysBeforeDue: number;
  requireRedactionNoteForApproval: boolean;
  requireAllTasksCompletedBeforeClose: boolean;
  allowSelfReview: boolean;
  demoNoticeText: string;
}

export interface AppSettings {
  profile: BusinessProfile;
  numbering: NumberingSettings;
  dictionaries: AppDictionaries;
  workflowRules: WorkflowRules;
  notificationsEnabled: boolean;
  theme: 'light' | 'dark';
}

export interface DatabaseState {
  schemaVersion: number;
  departments: DepartmentRef[];
  staff: StaffUser[];
  requestTypes: RequestTypeRule[];
  inventory: DataInventoryRecord[];
  consents: ConsentLedgerRecord[];
  requests: PrivacyRequestRecord[];
  tasks: SearchTaskRecord[];
  reviews: ReviewDraftRecord[];
  audits: AuditLogRecord[];
  activity: ActivityEvent[];
  notifications: NotificationItem[];
  settings: AppSettings;
  activeUserId: string;
  activeRole: UserRole;
}
