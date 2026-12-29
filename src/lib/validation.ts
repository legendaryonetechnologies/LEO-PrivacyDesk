import { z } from 'zod';

export const inventorySchema = z.object({
  refId: z.string().trim().min(3, 'Reference ID is required'),
  recordCategory: z.string().trim().min(1, 'Record category is required'),
  systemLabel: z.string().trim().min(1, 'System label is required'),
  owningDepartmentId: z.string().trim().min(1, 'Owning department is required'),
  dataDescription: z.string().trim().min(10, 'Provide a concise description (min 10 characters)'),
  retentionLabel: z.string().trim().min(1, 'Retention label is required'),
  responsibleUserId: z.string().trim().min(1, 'Responsible user is required'),
  status: z.enum(['Active', 'Under Review', 'Deprecated', 'Archived']),
  sensitivityTier: z.enum(['Low (Demo)', 'Standard (Demo)', 'Restricted (Demo)']),
});

export const consentSchema = z.object({
  subjectAlias: z.string().trim().min(3, 'Fictional subject alias is required'),
  purposeLabel: z.string().trim().min(1, 'Purpose label is required'),
  consentEntry: z.enum(['Granted', 'Updated', 'Withdrawn', 'Re-confirmed', 'Restricted']),
  sourceLabel: z.string().trim().min(1, 'Source label is required'),
  timestamp: z.string().trim().min(1, 'Timestamp is required'),
  version: z.string().trim().min(1, 'Version label is required'),
  withdrawnDate: z.string().nullable().optional(),
  status: z.enum(['Active', 'Withdrawn', 'Superseded', 'Disputed']),
  note: z.string().trim().max(500, 'Keep note under 500 characters').optional().default(''),
});

export const requestSchema = z.object({
  refId: z.string().trim().min(3, 'Reference ID is required'),
  subjectAlias: z.string().trim().min(3, 'Fictional subject alias is required'),
  requestTypeId: z.string().trim().min(1, 'Request type is required'),
  intakeDate: z.string().trim().min(1, 'Intake date is required'),
  verificationStatus: z.enum([
    'Not Recorded',
    'Staff Attested (Demo)',
    'Follow-up Noted',
    'Escalated',
  ]),
  configuredDueDate: z.string().trim().min(1, 'Configured due date is required'),
  assignedOwnerId: z.string().trim().min(1, 'Assigned owner is required'),
  owningDepartmentId: z.string().trim().min(1, 'Owning department is required'),
  branch: z.string().trim().min(1, 'Branch is required'),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']),
  channel: z.string().trim().min(1, 'Channel is required'),
  summary: z.string().trim().min(10, 'Provide a short request summary (min 10 characters)'),
}).refine((val) => val.configuredDueDate >= val.intakeDate, {
  message: 'Configured due date cannot be earlier than the intake date',
  path: ['configuredDueDate'],
});

export const taskSchema = z.object({
  requestId: z.string().trim().min(1, 'Linked request is required'),
  departmentId: z.string().trim().min(1, 'Department is required'),
  taskTitle: z.string().trim().min(4, 'Task description is required'),
  recordCategory: z.string().trim().min(1, 'Record category is required'),
  ownerId: z.string().trim().min(1, 'Task owner is required'),
  dueDate: z.string().trim().min(1, 'Due date is required'),
  findingNote: z.string().trim().max(1000).optional().default(''),
  status: z.enum(['Pending', 'In Progress', 'Completed', 'Blocked', 'Cancelled']),
  inventoryRefId: z.string().nullable().optional(),
});

export const reviewSchema = z.object({
  requestId: z.string().trim().min(1, 'Linked request is required'),
  draftResponse: z.string().trim().min(15, 'Draft response must be at least 15 characters'),
  reviewerId: z.string().trim().min(1, 'Reviewer is required'),
  approvalDecision: z.enum(['Pending Review', 'Approved', 'Changes Requested', 'Rejected']),
  redactionNote: z.string().trim().max(600).optional().default(''),
  sendingLabel: z.enum([
    'Not Prepared',
    'Draft Internal Only',
    'Simulated Dispatch Logged',
    'Suppressed (Demo Hold)',
  ]),
});

export const backupDatabaseSchema = z.object({
  schemaVersion: z.number().int().min(1),
  departments: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  staff: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  requestTypes: z.array(z.object({ id: z.string(), label: z.string() }).passthrough()),
  inventory: z.array(z.object({ id: z.string(), refId: z.string() }).passthrough()),
  consents: z.array(z.object({ id: z.string(), refId: z.string() }).passthrough()),
  requests: z.array(z.object({ id: z.string(), refId: z.string() }).passthrough()),
  tasks: z.array(z.object({ id: z.string(), refId: z.string() }).passthrough()),
  reviews: z.array(z.object({ id: z.string(), refId: z.string() }).passthrough()),
  audits: z.array(z.object({ id: z.string(), refId: z.string() }).passthrough()),
  settings: z.object({
    profile: z.object({ organizationName: z.string() }).passthrough(),
    numbering: z.object({ requestPrefix: z.string() }).passthrough(),
    dictionaries: z.object({ recordCategories: z.array(z.string()) }).passthrough(),
    workflowRules: z.object({ defaultWarningDaysBeforeDue: z.number() }).passthrough(),
    theme: z.enum(['light', 'dark']),
  }).passthrough(),
}).passthrough();

export function validateBackupIntegrity(data: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const parsed = backupDatabaseSchema.safeParse(data);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`);
  }
  const db = parsed.data;
  const reqIds = new Set(db.requests.map((r) => r.id));
  const deptIds = new Set(db.departments.map((d) => d.id));

  for (const t of db.tasks) {
    const reqId = (t as Record<string, unknown>).requestId;
    if (typeof reqId === 'string' && !reqIds.has(reqId)) {
      errors.push(`Task ${t.refId} references missing request ID "${reqId}".`);
    }
  }
  for (const r of db.reviews) {
    const reqId = (r as Record<string, unknown>).requestId;
    if (typeof reqId === 'string' && !reqIds.has(reqId)) {
      errors.push(`Review ${r.refId} references missing request ID "${reqId}".`);
    }
  }
  for (const inv of db.inventory) {
    const dId = (inv as Record<string, unknown>).owningDepartmentId;
    if (typeof dId === 'string' && !deptIds.has(dId)) {
      errors.push(`Inventory ${inv.refId} references missing department ID "${dId}".`);
    }
  }
  return errors;
}
