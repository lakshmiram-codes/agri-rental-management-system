import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  FileText,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { ActivityFeed, type ActivityFeedItem } from '@/components/dashboard/ActivityFeed';
import { useAppData } from '@/context/AppDataContext';
import { adminService } from '@/services';
import type { AdminDashboardResponse, ApiError, BackendAuditLogResponse } from '@/types';

/**
 * Platform-level Admin overview.
 * Strictly excludes private vendor financial records (no invoices, payments, or revenue data).
 */
export function AdminOverviewPage() {
  const { users, owners, bookings, ownerRequests, auditLogs, isPreviewMode } = useAppData();

  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [liveLogs, setLiveLogs] = useState<BackendAuditLogResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const loadLiveAdminOverview = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [dashRes, logsRes] = await Promise.all([
        adminService.getDashboard(),
        adminService.getAuditLogs(0, 5),
      ]);
      setDashboard(dashRes.data);
      setLiveLogs(logsRes.data.items);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode) {
      void loadLiveAdminOverview();
    }
  }, [isPreviewMode, loadLiveAdminOverview]);

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading platform administration..." />;
  }

  const farmerCount = isPreviewMode
    ? users.filter((u) => u.role === 'FARMER').length
    : dashboard?.usersByRole?.FARMER ?? 0;
  const operatorCount = isPreviewMode
    ? users.filter((u) => u.role === 'OPERATOR').length
    : dashboard?.usersByRole?.OPERATOR ?? 0;
  const ownerCount = isPreviewMode
    ? users.filter((u) => u.role === 'OWNER').length
    : dashboard?.usersByRole?.OWNER ?? 0;

  const totalUsersCount = isPreviewMode ? users.length : dashboard?.totalUsers ?? 0;
  const pendingApprovalsCount = isPreviewMode
    ? ownerRequests.filter((r) => r.status === 'PENDING').length
    : dashboard?.pendingOwnerApprovals ?? 0;
  const secondCardTitle = isPreviewMode ? 'Approved Businesses' : 'Active Equipment';
  const secondCardValue = isPreviewMode
    ? owners.filter((o) => o.approvalStatus === 'APPROVED').length
    : dashboard?.activeEquipmentCount ?? 0;
  const secondCardSubtitle = isPreviewMode
    ? 'Registered rental vendors'
    : `${dashboard?.activeUsers ?? 0} active users`;

  const totalBookingsCount = isPreviewMode ? bookings.length : dashboard?.totalBookings ?? 0;

  const recentAuditItems: ActivityFeedItem[] = (isPreviewMode ? auditLogs.slice(0, 5) : liveLogs).map(
    (log) => ({
      id: log.id,
      title: `${log.action.replace(/_/g, ' ')}`,
      description: `${log.actorName} (${log.actorRole}) · ${log.targetEntity}`,
      timestamp: log.createdAt,
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
      badge: <StatusBadge status={log.status} />,
    })
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Administration"
        description="High-level user, rental-business, approval, and platform activity overview. Private vendor financial records are intentionally excluded."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Platform Data" showDot={false} />
          ) : undefined
        }
        actions={
          <Link to="/admin/approvals" className="btn-primary">
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            Review Approvals ({pendingApprovalsCount})
          </Link>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveAdminOverview()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 shadow-card">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
        <p>
          <strong>Governance &amp; privacy boundary:</strong> Admin tools govern accounts, vendor
          approvals, monitoring, and platform settings — private owner invoices, payments, and
          financial analytics are excluded (`financialDataExcluded: true`).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Users"
          value={totalUsersCount}
          subtitle={`${farmerCount} farmers · ${operatorCount} ops · ${ownerCount} owners`}
          icon={<Users className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title={secondCardTitle}
          value={secondCardValue}
          subtitle={secondCardSubtitle}
          icon={<UserCheck className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Pending Approvals"
          value={pendingApprovalsCount}
          subtitle="Owner applications awaiting review"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone={pendingApprovalsCount > 0 ? 'warning' : 'neutral'}
        />
        <StatCard
          title="Platform Bookings"
          value={totalBookingsCount}
          subtitle={
            isPreviewMode
              ? 'Aggregate count only (no financials)'
              : `${dashboard?.activeBookings ?? 0} active · ${dashboard?.openBreakdowns ?? 0} breakdowns`
          }
          icon={<Activity className="h-5 w-5" />}
          tone="info"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard
          title="Recent Platform Audit Activity"
          description="Read-only operational audit events."
          className="lg:col-span-2"
          actions={
            <Link
              to="/admin/audit-logs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 hover:text-agri-800"
            >
              View logs
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          <ActivityFeed items={recentAuditItems} />
        </SectionCard>

        <SectionCard title="Admin Shortcuts" description="Platform controls">
          <div className="space-y-2.5">
            <Link
              to="/admin/users"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-agri-700" aria-hidden="true" />
                User Management
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/admin/approvals"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-agri-700" aria-hidden="true" />
                Owner Approvals
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/admin/monitoring"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <Activity className="h-4 w-4 text-agri-700" aria-hidden="true" />
                Platform Monitoring
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/admin/settings"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 text-agri-700" aria-hidden="true" />
                Platform Settings
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
