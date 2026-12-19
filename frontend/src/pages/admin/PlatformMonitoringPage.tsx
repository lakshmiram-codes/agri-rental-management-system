import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, Building2, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { SimpleBarChart } from '@/components/dashboard/SimpleBarChart';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { useAppData } from '@/context/AppDataContext';
import { adminService } from '@/services';
import type {
  ApiError,
  MonthlyMetricPoint,
  Owner,
  OwnerApprovalResponse,
  PlatformMonitoringResponse,
} from '@/types';

/**
 * Platform monitoring view — strictly uses non-financial aggregate counts.
 * No private vendor invoices or revenue.
 */
export function PlatformMonitoringPage() {
  const { users, owners, bookings, equipment, isPreviewMode } = useAppData();

  const [monitoring, setMonitoring] = useState<PlatformMonitoringResponse | null>(null);
  const [liveOwners, setLiveOwners] = useState<OwnerApprovalResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const loadLiveMonitoring = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [monRes, approvalsRes] = await Promise.all([
        adminService.getPlatformMonitoring(),
        adminService.getOwnerApprovals(),
      ]);
      setMonitoring(monRes.data);
      setLiveOwners(approvalsRes.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load platform monitoring.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode) {
      void loadLiveMonitoring();
    }
  }, [isPreviewMode, loadLiveMonitoring]);

  const usersByRole = useMemo<MonthlyMetricPoint[]>(() => {
    if (!isPreviewMode && monitoring) {
      return [
        { label: 'Active Users', value: monitoring.activeUsers },
        { label: 'Inactive Users', value: monitoring.inactiveUsers },
        { label: 'Pending Owners', value: monitoring.pendingOwnerApprovals },
      ];
    }
    const map = new Map<string, number>();
    users.forEach((u) => map.set(u.role, (map.get(u.role) ?? 0) + 1));
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
  }, [isPreviewMode, monitoring, users]);

  const operationalSummary = useMemo<MonthlyMetricPoint[]>(() => {
    if (!isPreviewMode && monitoring) {
      return [
        { label: 'Active Bookings', value: monitoring.activeBookings },
        { label: 'Open Breakdowns', value: monitoring.openBreakdowns },
        { label: 'Maintenance Tasks', value: monitoring.activeMaintenanceTasks },
        { label: 'Open Conflicts', value: monitoring.unresolvedConflicts },
        { label: 'Open Shortages', value: monitoring.openShortages },
      ];
    }
    const map = new Map<string, number>();
    bookings.forEach((b) => map.set(b.status, (map.get(b.status) ?? 0) + 1));
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
  }, [isPreviewMode, monitoring, bookings]);

  const activeUsersCount = isPreviewMode
    ? users.filter((u) => u.status === 'ACTIVE').length
    : monitoring?.activeUsers ?? 0;
  const inactiveUsersCount = isPreviewMode
    ? users.filter((u) => u.status === 'INACTIVE').length
    : monitoring?.inactiveUsers ?? 0;

  const businessColumns: DataTableColumn<Owner>[] = [
    {
      key: 'business',
      header: 'Business Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.businessName}</p>
          <p className="text-xs text-slate-500">{row.serviceArea}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Primary Contact',
      render: (row) => <span className="text-xs text-slate-700">{row.fullName}</span>,
    },
    {
      key: 'fleet',
      header: 'Listed Machines',
      render: (row) => {
        const listed = equipment.filter((eq) => eq.ownerId === row.id).length;
        return <span className="text-xs font-medium text-slate-800">{listed} unit(s)</span>;
      },
    },
    {
      key: 'status',
      header: 'Approval / Status',
      render: (row) => <StatusBadge status={row.approvalStatus} />,
    },
  ];

  const liveBusinessColumns: DataTableColumn<OwnerApprovalResponse>[] = [
    {
      key: 'business',
      header: 'Business Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.businessName ?? '—'}</p>
          <p className="text-xs text-slate-500">{row.serviceArea ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Primary Contact',
      render: (row) => (
        <span className="text-xs text-slate-700">
          {row.applicantName} · {row.email}
        </span>
      ),
    },
    {
      key: 'fleet',
      header: 'Est. Fleet',
      render: (row) => (
        <span className="text-xs font-medium text-slate-800">
          {row.fleetSizeEstimate ?? 0} unit(s)
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Approval Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading platform monitoring..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Monitoring"
        description="Operational summaries computed from platform records. Private vendor financials are excluded."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Simulated Metrics" showDot={false} />
          ) : undefined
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
            onClick={() => void loadLiveMonitoring()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Accounts"
          value={activeUsersCount}
          subtitle={`${inactiveUsersCount} inactive`}
          icon={<Users className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Registered Businesses"
          value={isPreviewMode ? owners.length : liveOwners.length}
          subtitle={
            isPreviewMode
              ? 'Rental vendors on platform'
              : `${monitoring?.pendingOwnerApprovals ?? 0} pending approval`
          }
          icon={<Building2 className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title={isPreviewMode ? 'Listed Equipment' : 'Open Breakdowns'}
          value={isPreviewMode ? equipment.length : monitoring?.openBreakdowns ?? 0}
          subtitle={
            isPreviewMode
              ? 'Aggregate catalog count'
              : `${monitoring?.activeMaintenanceTasks ?? 0} active maintenance tasks`
          }
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title={isPreviewMode ? 'Booking Volume' : 'Active Bookings'}
          value={isPreviewMode ? bookings.length : monitoring?.activeBookings ?? 0}
          subtitle={
            isPreviewMode
              ? 'Non-financial count only'
              : `GPS configured: ${monitoring?.gpsConfigured ? 'Yes' : 'No (Text-Only)'}`
          }
          icon={<Activity className="h-5 w-5" />}
          tone="neutral"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          title={isPreviewMode ? 'Accounts by Role (Sample)' : 'Account Status Breakdown'}
          description="Operational account distribution."
        >
          <SimpleBarChart data={usersByRole} formatValue={(val) => `${val} user(s)`} />
        </SectionCard>

        <SectionCard
          title={isPreviewMode ? 'Bookings by Status (Sample)' : 'Live Operational Counters'}
          description="Platform-wide operational counts — no pricing or financial values."
        >
          <SimpleBarChart
            data={operationalSummary}
            formatValue={(val) => `${val}`}
            barColorClass="bg-agri-600 hover:bg-agri-700"
          />
        </SectionCard>
      </div>

      <SectionCard
        title="Registered Rental Businesses"
        description="Non-financial directory view for platform oversight."
        bodyClassName="p-0"
      >
        {isPreviewMode ? (
          <DataTable
            columns={businessColumns}
            data={owners}
            keyExtractor={(row) => row.id}
            emptyTitle="No rental businesses registered"
            className="rounded-none border-0 shadow-none"
          />
        ) : (
          <DataTable
            columns={liveBusinessColumns}
            data={liveOwners}
            keyExtractor={(row) => row.ownerProfileId}
            emptyTitle="No rental businesses registered"
            className="rounded-none border-0 shadow-none"
          />
        )}
      </SectionCard>
    </div>
  );
}
