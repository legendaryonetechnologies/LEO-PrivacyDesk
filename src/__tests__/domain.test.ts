import { describe, expect, it } from 'vitest';
import { canPerform } from '../lib/permissions';
import { elapsedDaysBetween, isOverdue, nextRefNumber } from '../lib/utils';
import { requestSchema, validateBackupIntegrity } from '../lib/validation';
import { createSeedDatabase } from '../data/seedData';

describe('LEO PrivacyDesk domain helpers', () => {
  it('generates sequential reference numbers with custom prefixes', () => {
    const refs = ['REQ-2026-0001', 'REQ-2026-0009', 'REQ-2026-0003'];
    expect(nextRefNumber('REQ', refs, 2026)).toBe('REQ-2026-0010');
    expect(nextRefNumber('INV', [], 2026)).toBe('INV-2026-0001');
  });

  it('enforces simulated role permissions consistently', () => {
    expect(canPerform('admin', 'reset_demo')).toBe(true);
    expect(canPerform('reviewer', 'approve')).toBe(true);
    expect(canPerform('reviewer', 'configure')).toBe(false);
    expect(canPerform('support_staff', 'append_consent')).toBe(true);
    expect(canPerform('support_staff', 'approve')).toBe(false);
  });

  it('validates request due date cannot precede intake date', () => {
    const bad = requestSchema.safeParse({
      refId: 'REQ-2026-0099',
      subjectAlias: 'Subj-Test-001',
      requestTypeId: 'rt_access',
      intakeDate: '2026-12-20',
      verificationStatus: 'Staff Attested (Demo)',
      configuredDueDate: '2026-12-10',
      assignedOwnerId: 'usr_divya',
      owningDepartmentId: 'dept_cx',
      branch: 'Chennai HQ (Guindy)',
      priority: 'Normal',
      channel: 'Demo Support Portal',
      summary: 'Synthetic validation check request summary.',
    });
    expect(bad.success).toBe(false);
  });

  it('validates seed database backup integrity with zero errors', () => {
    const seed = createSeedDatabase();
    const errors = validateBackupIntegrity(seed as unknown as Record<string, unknown>);
    expect(errors).toEqual([]);
  });

  it('rejects backup JSON with broken foreign key links', () => {
    const seed = createSeedDatabase();
    seed.tasks[0].requestId = 'req_nonexistent';
    const errors = validateBackupIntegrity(seed as unknown as Record<string, unknown>);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toContain('missing request ID');
  });

  it('calculates elapsed days and overdue state accurately', () => {
    expect(elapsedDaysBetween('2026-12-01', '2026-12-14')).toBe(13);
    expect(isOverdue('2020-01-01', ['Closed', 'Rejected'], 'Search In Progress')).toBe(true);
    expect(isOverdue('2020-01-01', ['Closed', 'Rejected'], 'Closed')).toBe(false);
  });
});

