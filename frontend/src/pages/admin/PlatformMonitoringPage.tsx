import { useMemo } from 'react';
import { Activity, Building2, ShieldCheck, Users } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { SimpleBarChart } from '@/components/dashboard/SimpleBarChart';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { useAppData } from '@/context/AppDataContext';
import type { MonthlyMetricPoint, Owner } from '@/types';

/**
 * Platform monitoring view — strictly uses non-financial aggregate counts
 * computed from available sample records. No private vendor invoices or revenue.
 */
export function PlatformMonitoringPage() {
  const { users, owners, bookings, equipment, isPreviewMode } = useAppData();

  const usersByRole = useMemo<MonthlyMetricPoint[]>(() => {
    const map = new Map<string, number>();
    users.forEach((u) => map.set(u.role, (map.get(u.role) ?? 0) + 1));
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
  }, [users]);

  const bookingsByStatus = useMemo<MonthlyMetricPoint[]>(() => {
    const map = new Map<string, number>();
    bookings.forEach((b) => map.set(b.status, (map.get(b.status) ?? 0) + 1));
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
  }, [bookings]);

  const activeUsersCount = users.filter((u) => u.status === 'ACTIVE').length;
  const inactiveUsersCount = users.filter((u) => u.status === 'INACTIVE').length;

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Monitoring"
        description="Operational summaries computed from available sample records. Private vendor financials are excluded."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Simulated Metrics" showDot={false} /> : undefined}
      />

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
          value={owners.length}
          subtitle="Rental vendors on platform"
          icon={<Building2 className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Listed Equipment"
          value={equipment.length}
          subtitle="Aggregate catalog count"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title="Booking Volume"
          value={bookings.length}
          subtitle="Non-financial count only"
          icon={<Activity className="h-5 w-5" />}
          tone="neutral"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          title="Accounts by Role (Sample)"
          description="Distribution of current sample user records."
        >
          <SimpleBarChart data={usersByRole} formatValue={(val) => `${val} user(s)`} />
        </SectionCard>

        <SectionCard
          title="Bookings by Status (Sample)"
          description="Platform-wide operational counts — no pricing or financial values."
        >
          <SimpleBarChart
            data={bookingsByStatus}
            formatValue={(val) => `${val} booking(s)`}
            barColorClass="bg-agri-600 hover:bg-agri-700"
          />
        </SectionCard>
      </div>

      <SectionCard
        title="Registered Rental Businesses"
        description="Non-financial directory view for platform oversight."
        bodyClassName="p-0"
      >
        <DataTable
          columns={businessColumns}
          data={owners}
          keyExtractor={(row) => row.id}
          emptyTitle="No rental businesses registered"
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>
    </div>
  );
}
