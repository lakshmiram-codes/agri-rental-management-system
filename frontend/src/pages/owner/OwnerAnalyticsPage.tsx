import { useMemo } from 'react';
import { BarChart3, CalendarCheck, CreditCard, Tractor } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { SimpleBarChart } from '@/components/dashboard/SimpleBarChart';
import { SimpleLineChart } from '@/components/dashboard/SimpleLineChart';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import type { MonthlyMetricPoint } from '@/types';
import { formatCurrency } from '@/utils/format';

interface EquipmentPerfRow {
  id: string;
  name: string;
  category: string;
  bookingCount: number;
  estimatedRevenue: number;
  availability: string;
}

export function OwnerAnalyticsPage() {
  const { user } = useAuth();
  const { equipment, bookings, invoices, isPreviewMode } = useAppData();

  // Strictly business-isolated & computed directly from available sample records
  const myEquipment = useMemo(
    () => equipment.filter((e) => e.ownerId === user?.id),
    [equipment, user?.id]
  );
  const myBookings = useMemo(
    () => bookings.filter((b) => b.ownerId === user?.id),
    [bookings, user?.id]
  );
  const myInvoices = useMemo(
    () => invoices.filter((i) => i.ownerId === user?.id),
    [invoices, user?.id]
  );

  const revenueByDate = useMemo<MonthlyMetricPoint[]>(() => {
    const grouped = new Map<string, number>();
    myInvoices.forEach((inv) => {
      const key = inv.issueDate.slice(0, 7) || inv.issueDate;
      grouped.set(key, (grouped.get(key) ?? 0) + inv.totalAmount);
    });
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, value]) => ({ label, value }));
  }, [myInvoices]);

  const bookingsByStatus = useMemo<MonthlyMetricPoint[]>(() => {
    const counts = new Map<string, number>();
    myBookings.forEach((bk) => {
      counts.set(bk.status, (counts.get(bk.status) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([label, value]) => ({ label, value }));
  }, [myBookings]);

  const usageByCategory = useMemo<MonthlyMetricPoint[]>(() => {
    const counts = new Map<string, number>();
    myBookings.forEach((bk) => {
      counts.set(bk.equipmentCategory, (counts.get(bk.equipmentCategory) ?? 0) + bk.durationHours);
    });
    return Array.from(counts.entries()).map(([label, value]) => ({ label, value }));
  }, [myBookings]);

  const perfRows = useMemo<EquipmentPerfRow[]>(
    () =>
      myEquipment.map((eq) => {
        const eqBookings = myBookings.filter((b) => b.equipmentId === eq.id);
        return {
          id: eq.id,
          name: eq.name,
          category: eq.category,
          bookingCount: eqBookings.length,
          estimatedRevenue: eqBookings.reduce((s, b) => s + b.estimatedCost, 0),
          availability: eq.availability,
        };
      }),
    [myEquipment, myBookings]
  );

  if (!user) return null;

  const totalInvoiced = myInvoices.reduce((s, inv) => s + inv.totalAmount, 0);
  const totalPending = myInvoices.reduce((s, inv) => s + inv.pendingAmount, 0);

  const perfColumns: DataTableColumn<EquipmentPerfRow>[] = [
    {
      key: 'name',
      header: 'Equipment',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'count',
      header: 'Sample Bookings',
      render: (row) => <span className="font-medium text-slate-900">{row.bookingCount}</span>,
    },
    {
      key: 'rev',
      header: 'Est. Booking Value',
      render: (row) => <span className="font-semibold text-agri-800">{formatCurrency(row.estimatedRevenue)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.availability} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Metrics calculated directly from your current sample bookings, equipment, and invoices — no invented live business numbers."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Calculated from Sample Data" showDot={false} /> : undefined}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Sample Invoiced Total"
          value={formatCurrency(totalInvoiced)}
          icon={<CreditCard className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Pending Payments"
          value={formatCurrency(totalPending)}
          icon={<CreditCard className="h-5 w-5" />}
          tone={totalPending > 0 ? 'warning' : 'success'}
        />
        <StatCard
          title="Total Bookings"
          value={myBookings.length}
          icon={<CalendarCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title="Fleet Units"
          value={myEquipment.length}
          icon={<Tractor className="h-5 w-5" />}
          tone="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          title="Invoiced Amount by Month (Sample)"
          description="Aggregated from your current sample invoice dates."
        >
          <SimpleLineChart
            data={revenueByDate}
            formatValue={(val) => formatCurrency(val)}
          />
        </SectionCard>

        <SectionCard
          title="Booked Hours by Category (Sample)"
          description="Total scheduled hours across your sample bookings."
        >
          <SimpleBarChart
            data={usageByCategory}
            formatValue={(val) => `${val} hrs`}
          />
        </SectionCard>
      </div>

      <SectionCard
        title="Booking Statistics by Status"
        description="Count of sample bookings grouped by current status."
      >
        <SimpleBarChart
          data={bookingsByStatus}
          formatValue={(val) => `${val} booking(s)`}
          barColorClass="bg-agri-600 hover:bg-agri-700"
        />
      </SectionCard>

      <SectionCard
        title="Equipment Performance Summary"
        description="Live rollup from your sample equipment and bookings."
        bodyClassName="p-0"
      >
        <DataTable
          columns={perfColumns}
          data={perfRows}
          keyExtractor={(row) => row.id}
          emptyTitle="No fleet data available"
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
        <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
        All charts reflect browser local preview state only and will read from Spring Boot analytics APIs once connected.
      </p>
    </div>
  );
}
