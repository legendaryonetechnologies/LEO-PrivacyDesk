import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Inbox,
  AlertCircle,
  BookOpenCheck,
  FileCheck2,
  Clock,
  CalendarClock,
  Plus,
  ArrowRight,
  ListChecks,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { usePrivacyStore } from '../store/usePrivacyStore';
import { daysUntil, elapsedDaysBetween, formatDate, formatDateTime, isOverdue } from '../lib/utils';
import { Button, Card, DemoNoticeBanner, PageHeader, Select, StatusBadge } from '../components/ui/Primitives';

const PIE_COLORS = ['#10b981', '#7c3aed', '#f59e0b', '#f43f5e', '#64748b'];

export function DashboardPage() {
  const navigate = useNavigate();

  const requests = usePrivacyStore((s) => s.requests);
  const requestTypes = usePrivacyStore((s) => s.requestTypes);
  const tasks = usePrivacyStore((s) => s.tasks);
  const reviews = usePrivacyStore((s) => s.reviews);
  const consents = usePrivacyStore((s) => s.consents);
  const activity = usePrivacyStore((s) => s.activity);
  const staff = usePrivacyStore((s) => s.staff);
  const branches = usePrivacyStore((s) => s.settings.dictionaries.branches);
  const warningDays = usePrivacyStore((s) => s.settings.workflowRules.defaultWarningDaysBeforeDue);
  const demoNotice = usePrivacyStore((s) => s.settings.workflowRules.demoNoticeText);

  const [branchFilter, setBranchFilter] = useState('all');
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);

  const activeRequests = useMemo(
    () =>
      requests.filter((r) => !r.archived && (branchFilter === 'all' || r.branch === branchFilter)),
    [requests, branchFilter]
  );

  const requestIdSet = useMemo(() => new Set(activeRequests.map((r) => r.id)), [activeRequests]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.archived && (branchFilter === 'all' || requestIdSet.has(t.requestId))),
    [tasks, branchFilter, requestIdSet]
  );

  const activeReviews = useMemo(
    () =>
      reviews.filter((rv) => !rv.archived && (branchFilter === 'all' || requestIdSet.has(rv.requestId))),
    [reviews, branchFilter, requestIdSet]
  );

  // KPI calculations (all derived locally)
  const openRequests = activeRequests.filter((r) => r.status !== 'Closed' && r.status !== 'Rejected');
  const overdueRequests = openRequests.filter((r) =>
    isOverdue(r.configuredDueDate, ['Closed', 'Rejected'], r.status)
  );
  const overdueTasks = activeTasks.filter((t) =>
    isOverdue(t.dueDate, ['Completed', 'Cancelled'], t.status)
  );
  const dueSoonRequests = openRequests.filter((r) => {
    const d = daysUntil(r.configuredDueDate);
    return d !== null && d >= 0 && d <= warningDays;
  });
  const pendingReviews = activeReviews.filter((rv) => rv.approvalDecision === 'Pending Review');
  const closedRequests = activeRequests.filter((r) => r.status === 'Closed' && r.closedAt);
  const avgCompletionDays = useMemo(() => {
    if (closedRequests.length === 0) return 0;
    const total = closedRequests.reduce(
      (sum, r) => sum + elapsedDaysBetween(r.intakeDate, r.closedAt),
      0
    );
    return Math.round((total / closedRequests.length) * 10) / 10;
  }, [closedRequests]);

  const activeConsentCount = consents.filter((c) => c.status === 'Active').length;
  const withdrawnConsentCount = consents.filter((c) => c.status === 'Withdrawn').length;
  const disputedConsentCount = consents.filter((c) => c.status === 'Disputed').length;

  // Chart 1: Requests by type
  const typeChartData = useMemo(
    () =>
      requestTypes.map((rt) => {
        const matching = activeRequests.filter((r) => r.requestTypeId === rt.id);
        return {
          name: rt.code,
          fullName: rt.label,
          Open: matching.filter((r) => r.status !== 'Closed' && r.status !== 'Rejected').length,
          Closed: matching.filter((r) => r.status === 'Closed').length,
        };
      }),
    [requestTypes, activeRequests]
  );

  // Chart 2: Consent status distribution
  const consentChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of consents) {
      counts[c.status] = (counts[c.status] ?? 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [consents]);

  const priorityQueue = useMemo(() => {
    return [...openRequests]
      .sort((a, b) => a.configuredDueDate.localeCompare(b.configuredDueDate))
      .slice(0, 6);
  }, [openRequests]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Privacy Operations Dashboard"
        subtitle="Real-time local metrics derived from your browser-stored requests, tasks, reviews, and consent ledger."
        actions={
          <>
            <Select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-44"
              aria-label="Filter dashboard by branch"
            >
              <option value="all">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
            <Button variant="outline" onClick={() => navigate('/consents')}>
              <BookOpenCheck className="h-3.5 w-3.5" /> Consent Ledger
            </Button>
            <Button onClick={() => navigate('/requests')}>
              <Plus className="h-3.5 w-3.5" /> Request Board
            </Button>
          </>
        }
      />

      <DemoNoticeBanner text={demoNotice} />

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <button
          type="button"
          onClick={() => navigate('/requests')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-lavender-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Open Requests</span>
            <Inbox className="h-4 w-4 text-lavender-600" />
          </div>
          <div className="text-2xl font-semibold tabular-nums mt-2 text-slate-900 dark:text-white">
            {openRequests.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">{activeRequests.length} total tracked</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/requests?overdue=1')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-rose-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Due Soon</span>
            <CalendarClock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-2xl font-semibold tabular-nums mt-2 text-slate-900 dark:text-white">
            {dueSoonRequests.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Within {warningDays}d target</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/tasks')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-rose-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Overdue Items</span>
            <AlertCircle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="text-2xl font-semibold tabular-nums mt-2 text-rose-600 dark:text-rose-400">
            {overdueRequests.length + overdueTasks.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {overdueRequests.length} req · {overdueTasks.length} tasks
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/consents')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-mint-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Consent Ledger</span>
            <BookOpenCheck className="h-4 w-4 text-mint-600" />
          </div>
          <div className="text-2xl font-semibold tabular-nums mt-2 text-slate-900 dark:text-white">
            {consents.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {activeConsentCount} active · {withdrawnConsentCount} withdrawn
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/reviews')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-lavender-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Open Reviews</span>
            <FileCheck2 className="h-4 w-4 text-lavender-600" />
          </div>
          <div className="text-2xl font-semibold tabular-nums mt-2 text-slate-900 dark:text-white">
            {pendingReviews.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Awaiting sign-off</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/reports')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-mint-400 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-medium">Avg Completion</span>
            <Clock className="h-4 w-4 text-mint-600" />
          </div>
          <div className="text-2xl font-semibold tabular-nums mt-2 text-slate-900 dark:text-white">
            {avgCompletionDays}d
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            From {closedRequests.length} closed request(s)
          </div>
        </button>
      </div>

      {/* Main Split: Priority Request Queue + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2 cols: Priority Queue & Type Chart */}
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Active Request Queue (by Configured Due Date)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Prioritized working list across open lifecycle stages
                </p>
              </div>
              <Link
                to="/requests"
                className="inline-flex items-center gap-1 text-xs font-medium text-lavender-600 hover:text-lavender-700"
              >
                Open board <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {priorityQueue.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No open requests match the selected branch filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3 font-medium">Reference</th>
                      <th className="py-2 pr-3 font-medium">Alias & Type</th>
                      <th className="py-2 pr-3 font-medium">Owner</th>
                      <th className="py-2 pr-3 font-medium">Due</th>
                      <th className="py-2 font-medium">Stage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {priorityQueue.map((r) => {
                      const overdue = isOverdue(r.configuredDueDate, ['Closed', 'Rejected'], r.status);
                      return (
                        <tr
                          key={r.id}
                          onClick={() => navigate(`/requests/${r.id}`)}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="py-2.5 pr-3 font-mono text-lavender-700 dark:text-lavender-300 font-medium whitespace-nowrap">
                            {r.refId}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-slate-900 dark:text-white">
                              {r.subjectAlias}
                            </div>
                            <div className="text-[11px] text-slate-500">{r.ruleSnapshot.typeLabel}</div>
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {staffMap.get(r.assignedOwnerId)?.name ?? '—'}
                          </td>
                          <td
                            className={`py-2.5 pr-3 tabular-nums whitespace-nowrap ${
                              overdue ? 'text-rose-600 font-semibold' : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {formatDate(r.configuredDueDate)}
                          </td>
                          <td className="py-2.5">
                            <StatusBadge label={r.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Requests by Type
                </h2>
                <p className="text-[11px] text-slate-500">Open vs closed counts by configured request code</p>
              </div>
              <Link
                to="/reports"
                className="text-xs font-medium text-lavender-600 hover:underline"
              >
                Full analytics
              </Link>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={typeChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Open" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Closed" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Right Col: Consent Breakdown + Pending Reviews + Activity */}
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Consent Ledger Mix
              </h2>
              {disputedConsentCount > 0 && (
                <StatusBadge label="Disputed" className="text-[10px]" />
              )}
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={consentChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={68}
                    paddingAngle={3}
                  >
                    {consentChartData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1 text-xs">
              {consentChartData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                  />
                  <span className="text-slate-600 dark:text-slate-300 truncate">{d.name}</span>
                  <span className="ml-auto font-semibold tabular-nums">{d.value}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-lavender-600" />
                <h2 className="text-sm font-semibold">Pending Draft Reviews</h2>
              </div>
              <Link to="/reviews" className="text-[11px] text-lavender-600 hover:underline">
                View all
              </Link>
            </div>
            {pendingReviews.length === 0 ? (
              <p className="text-xs text-slate-500">All drafts have been reviewed.</p>
            ) : (
              <div className="space-y-2">
                {pendingReviews.slice(0, 3).map((rv) => (
                  <Link
                    key={rv.id}
                    to={`/reviews/${rv.id}`}
                    className="block rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-lavender-400"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-lavender-700 dark:text-lavender-300">
                        {rv.refId}
                      </span>
                      <StatusBadge label={rv.approvalDecision} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{rv.draftResponse}</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold mb-3">Recent Activity</h2>
            <div className="space-y-3">
              {activity.slice(0, 5).map((evt) => (
                <div key={evt.id} className="border-l-2 border-slate-200 dark:border-slate-700 pl-3">
                  <div className="text-xs font-medium text-slate-900 dark:text-white">
                    {evt.action} ·{' '}
                    <span className="font-mono text-[11px] text-lavender-600">{evt.entityRefId}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{evt.detail}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {evt.actorName} · {formatDateTime(evt.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
