import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { canPerform } from '../lib/permissions';
import { exportToCSV, exportToExcel } from '../lib/exports';
import { elapsedDaysBetween, isOverdue } from '../lib/utils';
import {
  Button,
  Card,
  DemoNoticeBanner,
  PageHeader,
  PrintHeaderFooter,
  Select,
  StatusBadge,
} from '../components/ui/Primitives';

export function ReportsPage() {
  const requests = usePrivacyStore((s) => s.requests);
  const requestTypes = usePrivacyStore((s) => s.requestTypes);
  const departments = usePrivacyStore((s) => s.departments);
  const tasks = usePrivacyStore((s) => s.tasks);
  const consents = usePrivacyStore((s) => s.consents);
  const profile = usePrivacyStore((s) => s.settings.profile);
  const activeRole = usePrivacyStore((s) => s.activeRole);

  const canExport = canPerform(activeRole, 'export');
  const [branchFilter, setBranchFilter] = useState('all');
  const branches = usePrivacyStore((s) => s.settings.dictionaries.branches);

  const scopedRequests = useMemo(
    () =>
      requests.filter((r) => !r.archived && (branchFilter === 'all' || r.branch === branchFilter)),
    [requests, branchFilter]
  );

  const typeSummary = useMemo(() => {
    return requestTypes.map((rt) => {
      const subset = scopedRequests.filter((r) => r.requestTypeId === rt.id);
      const closed = subset.filter((r) => r.status === 'Closed' && r.closedAt);
      const overdue = subset.filter((r) =>
        isOverdue(r.configuredDueDate, ['Closed', 'Rejected'], r.status)
      );
      const avgDays =
        closed.length > 0
          ? Math.round(
              (closed.reduce((s, r) => s + elapsedDaysBetween(r.intakeDate, r.closedAt), 0) /
                closed.length) *
                10
            ) / 10
          : 0;
      return {
        Type: rt.label,
        Code: rt.code,
        Total: subset.length,
        Open: subset.filter((r) => r.status !== 'Closed' && r.status !== 'Rejected').length,
        Closed: closed.length,
        Overdue: overdue.length,
        'Avg Turnaround (d)': avgDays,
      };
    });
  }, [requestTypes, scopedRequests]);

  const deptWorkload = useMemo(() => {
    return departments.map((d) => {
      const dt = tasks.filter((t) => !t.archived && t.departmentId === d.id);
      return {
        name: d.code,
        department: d.name,
        Completed: dt.filter((t) => t.status === 'Completed').length,
        Open: dt.filter((t) => t.status === 'Pending' || t.status === 'In Progress').length,
        Blocked: dt.filter((t) => t.status === 'Blocked').length,
      };
    });
  }, [departments, tasks]);

  const consentPurposeMix = useMemo(() => {
    const map = new Map<string, { purpose: string; Active: number; Withdrawn: number; Disputed: number }>();
    for (const c of consents) {
      const entry = map.get(c.purposeLabel) ?? {
        purpose: c.purposeLabel,
        Active: 0,
        Withdrawn: 0,
        Disputed: 0,
      };
      if (c.status === 'Active') entry.Active++;
      if (c.status === 'Withdrawn') entry.Withdrawn++;
      if (c.status === 'Disputed') entry.Disputed++;
      map.set(c.purposeLabel, entry);
    }
    return Array.from(map.values());
  }, [consents]);

  return (
    <div className="space-y-5">
      <PrintHeaderFooter
        title="Privacy Operations Analytics Report"
        subtitle={`${profile.organizationName} · Branch Scope: ${branchFilter === 'all' ? 'All Branches' : branchFilter}`}
        orgName={profile.organizationName}
        footerNote={profile.printFooterNote}
      />

      <PageHeader
        title="Reports & Analytics"
        subtitle="Consistent operational rollups computed strictly from the same filtered local dataset."
        actions={
          <>
            <Select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-44 no-print"
            >
              <option value="all">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
            {canExport && (
              <>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print PDF
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportToCSV(typeSummary, 'leo-privacydesk-report-by-type')}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    exportToExcel(typeSummary, 'leo-privacydesk-report-by-type', 'By Type')
                  }
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
          </>
        }
      />

      <DemoNoticeBanner text="All figures are deterministic local arithmetic on synthetic demo data — not official compliance reporting." />

      {/* Summary Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold">Requests Breakdown & Turnaround by Type</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/70 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Request Type</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3 text-right">Open</th>
                <th className="py-2.5 px-3 text-right">Closed</th>
                <th className="py-2.5 px-3 text-right">Overdue</th>
                <th className="py-2.5 px-4 text-right">Avg Turnaround</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {typeSummary.map((row) => (
                <tr key={row.Code}>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                    <span className="font-mono text-[11px] text-lavender-600 mr-2">{row.Code}</span>
                    {row.Type}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{row.Total}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{row.Open}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-mint-700 dark:text-mint-400">
                    {row.Closed}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-rose-600">
                    {row.Overdue}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {row['Avg Turnaround (d)']}d
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="text-sm font-semibold mb-1">Department Search Task Workload</h2>
          <p className="text-[11px] text-slate-500 mb-3">Open, completed, and blocked task counts</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptWorkload} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                <Bar dataKey="Completed" stackId="a" fill="#10b981" />
                <Bar dataKey="Open" stackId="a" fill="#7c3aed" />
                <Bar dataKey="Blocked" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold mb-1">Consent Status by Purpose</h2>
          <p className="text-[11px] text-slate-500 mb-3">Active, withdrawn, and disputed ledger entries</p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {consentPurposeMix.map((item) => (
              <div key={item.purpose} className="flex items-center justify-between py-2.5 gap-2">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {item.purpose}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge label={`Active: ${item.Active}`} className="bg-mint-50 text-mint-700 border-mint-200" />
                  <StatusBadge label={`Withdrawn: ${item.Withdrawn}`} className="bg-rose-50 text-rose-700 border-rose-200" />
                  {item.Disputed > 0 && (
                    <StatusBadge label={`Disputed: ${item.Disputed}`} className="bg-amber-50 text-amber-700 border-amber-200" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
