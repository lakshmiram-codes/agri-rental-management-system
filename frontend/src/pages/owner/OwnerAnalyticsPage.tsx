import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, BarChart3, CalendarCheck, CreditCard, RefreshCw, Tractor } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { SimpleBarChart } from '@/components/dashboard/SimpleBarChart';
import { SimpleLineChart } from '@/components/dashboard/SimpleLineChart';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { ownerService } from '@/services';
import type { ApiError, BackendOwnerAnalyticsResponse, MonthlyMetricPoint } from '@/types';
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

  const [liveAnalytics, setLiveAnalytics] = useState<BackendOwnerAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const loadLiveAnalytics = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await ownerService.getAnalytics();
      setLiveAnalytics(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load owner analytics.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveAnalytics();
    }
  }, [isPreviewMode, user, loadLiveAnalytics]);

  const myEquipment = useMemo(
    () => (isPreviewMode ? equipment.filter((e) => e.ownerId === user?.id) : []),
    [isPreviewMode, equipment, user?.id]
  );
  const myBookings = useMemo(
    () => (isPreviewMode ? bookings.filter((b) => b.ownerId === user?.id) : []),
    [isPreviewMode, bookings, user?.id]
  );
  const myInvoices = useMemo(
    () => (isPreviewMode ? invoices.filter((i) => i.ownerId === user?.id) : []),
    [isPreviewMode, invoices, user?.id]
  );

  const revenueByDate = useMemo<MonthlyMetricPoint[]>(() => {
    if (!isPreviewMode && liveAnalytics) {
      return liveAnalytics.monthlyRevenue.map((p) => ({
        label: p.label,
        value: Number(p.value),
        secondaryValue: p.secondaryValue != null ? Number(p.secondaryValue) : undefined,
      }));
    }
    const grouped = new Map<string, number>();
    myInvoices.forEach((inv) => {
      const key = inv.issueDate.slice(0, 7) || inv.issueDate;
      grouped.set(key, (grouped.get(key) ?? 0) + inv.totalAmount);
    });
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, value]) => ({ label, value }));
  }, [isPreviewMode, liveAnalytics, myInvoices]);

  const bookingsByStatus = useMemo<MonthlyMetricPoint[]>(() => {
    if (!isPreviewMode && liveAnalytics) {
      return Object.entries(liveAnalytics.bookingsByStatus).map(([label, value]) => ({
        label,
        value,
      }));
    }
    const counts = new Map<string, number>();
    myBookings.forEach((bk) => {
      counts.set(bk.status, (counts.get(bk.status) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([label, value]) => ({ label, value }));
  }, [isPreviewMode, liveAnalytics, myBookings]);

  const usageByCategory = useMemo<MonthlyMetricPoint[]>(() => {
    if (!isPreviewMode && liveAnalytics) {
      return liveAnalytics.equipmentUsage.map((p) => ({
        label: p.label,
        value: Number(p.value),
      }));
    }
    const counts = new Map<string, number>();
    myBookings.forEach((bk) => {
      counts.set(bk.equipmentCategory, (counts.get(bk.equipmentCategory) ?? 0) + bk.durationHours);
    });
    return Array.from(counts.entries()).map(([label, value]) => ({ label, value }));
  }, [isPreviewMode, liveAnalytics, myBookings]);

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

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading analytics..." />;
  }

  const totalInvoiced = isPreviewMode
    ? myInvoices.reduce((s, inv) => s + inv.totalAmount, 0)
    : Number(liveAnalytics?.totalInvoicedAmount ?? 0);
  const totalPending = isPreviewMode
    ? myInvoices.reduce((s, inv) => s + inv.pendingAmount, 0)
    : Number(liveAnalytics?.totalOutstandingBalance ?? 0);
  const totalBookingsCount = isPreviewMode
    ? myBookings.length
    : liveAnalytics?.totalBookings ?? 0;
  const activeFleetCount = isPreviewMode
    ? myEquipment.length
    : liveAnalytics?.activeEquipmentCount ?? 0;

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
      header: 'Bookings',
      render: (row) => <span className="font-medium text-slate-900">{row.bookingCount}</span>,
    },
    {
      key: 'rev',
      header: 'Est. Booking Value',
      render: (row) => (
        <span className="font-semibold text-agri-800">{formatCurrency(row.estimatedRevenue)}</span>
      ),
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
        description={
          isPreviewMode
            ? 'Metrics calculated directly from your current sample records.'
            : 'Real business-scoped analytics aggregated directly from PostgreSQL tables.'
        }
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Calculated from Sample Data" showDot={false} />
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
            onClick={() => void loadLiveAnalytics()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Invoiced"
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
          value={totalBookingsCount}
          icon={<CalendarCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title="Active Fleet"
          value={activeFleetCount}
          icon={<Tractor className="h-5 w-5" />}
          tone="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          title="Invoiced Amount by Month"
          description="Monthly invoice totals for your rental business."
        >
          <SimpleLineChart data={revenueByDate} formatValue={(val) => formatCurrency(val)} />
        </SectionCard>

        <SectionCard
          title={isPreviewMode ? 'Booked Hours by Category' : 'Equipment Usage'}
          description="Aggregated usage metrics across your fleet."
        >
          <SimpleBarChart data={usageByCategory} formatValue={(val) => `${val}`} />
        </SectionCard>
      </div>

      <SectionCard
        title="Booking Statistics by Status"
        description="Count of bookings grouped by current status."
      >
        <SimpleBarChart
          data={bookingsByStatus}
          formatValue={(val) => `${val} booking(s)`}
          barColorClass="bg-agri-600 hover:bg-agri-700"
        />
      </SectionCard>

      {isPreviewMode && (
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
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
        <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
        {isPreviewMode
          ? 'All charts reflect browser local preview state only.'
          : liveAnalytics?.note ?? 'Metrics computed from your owner business records.'}
      </p>
    </div>
  );
}
