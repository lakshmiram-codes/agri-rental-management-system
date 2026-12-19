import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CreditCard,
  RefreshCw,
  ShieldAlert,
  Tractor,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { ActivityFeed, type ActivityFeedItem } from '@/components/dashboard/ActivityFeed';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { bookingService, equipmentService, ownerService } from '@/services';
import type {
  ApiError,
  BackendBookingConflictResponse,
  BackendBookingResponse,
  BackendEquipmentResponse,
  BackendOwnerAnalyticsResponse,
  BackendShortageAlertResponse,
  BreakdownDetailResponse,
  OwnerBusinessResponse,
} from '@/types';
import { formatCurrency, formatDate } from '@/utils/format';

export function OwnerOverviewPage() {
  const { user } = useAuth();
  const {
    equipment,
    bookings,
    invoices,
    breakdowns,
    conflicts,
    shortages,
    owners,
    isPreviewMode,
  } = useAppData();

  const [business, setBusiness] = useState<OwnerBusinessResponse | null>(null);
  const [liveEquipment, setLiveEquipment] = useState<BackendEquipmentResponse[]>([]);
  const [liveBookings, setLiveBookings] = useState<BackendBookingResponse[]>([]);
  const [liveAnalytics, setLiveAnalytics] = useState<BackendOwnerAnalyticsResponse | null>(null);
  const [liveBreakdowns, setLiveBreakdowns] = useState<BreakdownDetailResponse[]>([]);
  const [liveConflicts, setLiveConflicts] = useState<BackendBookingConflictResponse[]>([]);
  const [liveShortages, setLiveShortages] = useState<BackendShortageAlertResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const loadLiveOverview = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [bizRes, eqRes, bkRes, analyticsRes, brRes, cfRes, shRes] = await Promise.all([
        ownerService.getBusiness(),
        equipmentService.getOwnerEquipment(),
        bookingService.getOwnerBookings({ page: 0, size: 10 }),
        ownerService.getAnalytics(),
        ownerService.getBreakdowns(),
        ownerService.getConflicts(),
        ownerService.getShortages(),
      ]);
      setBusiness(bizRes.data);
      setLiveEquipment(eqRes.data);
      setLiveBookings(bkRes.data.items);
      setLiveAnalytics(analyticsRes.data);
      setLiveBreakdowns(brRes.data.filter((b) => b.status !== 'RESOLVED' && b.status !== 'CLOSED'));
      setLiveConflicts(cfRes.data.filter((c) => c.status !== 'RESOLVED'));
      setLiveShortages(shRes.data.filter((s) => s.status !== 'RESOLVED'));
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load owner overview.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveOverview();
    }
  }, [isPreviewMode, user, loadLiveOverview]);

  if (!user) return null;

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading owner portal..." />;
  }

  const ownerRecord = isPreviewMode ? owners.find((o) => o.id === user.id) : null;
  const myEquipment = isPreviewMode ? equipment.filter((e) => e.ownerId === user.id) : [];
  const myBookings = isPreviewMode ? bookings.filter((b) => b.ownerId === user.id) : [];
  const myInvoices = isPreviewMode ? invoices.filter((i) => i.ownerId === user.id) : [];

  const openBreakdownsCount = isPreviewMode
    ? breakdowns.filter((br) => br.ownerId === user.id && br.status !== 'RESOLVED').length
    : liveBreakdowns.length;
  const openConflictsCount = isPreviewMode
    ? conflicts.filter((c) => c.ownerId === user.id && c.status !== 'RESOLVED').length
    : liveConflicts.length;
  const openShortagesCount = isPreviewMode
    ? shortages.filter((s) => s.ownerId === user.id && s.status !== 'RESOLVED').length
    : liveShortages.length;

  const totalFleetCount = isPreviewMode ? myEquipment.length : liveEquipment.length;
  const availableEquipmentCount = isPreviewMode
    ? myEquipment.filter((e) => e.availability === 'AVAILABLE' && e.quantityAvailable > 0).length
    : liveEquipment.filter((e) => e.availability === 'AVAILABLE' && e.quantityAvailable > 0).length;

  const activeBookingsCount = isPreviewMode
    ? myBookings.filter((b) => ['APPROVED', 'SCHEDULED', 'IN_PROGRESS'].includes(b.status)).length
    : (liveAnalytics?.bookingsByStatus?.APPROVED ?? 0) +
      (liveAnalytics?.bookingsByStatus?.SCHEDULED ?? 0) +
      (liveAnalytics?.bookingsByStatus?.ASSIGNED ?? 0) +
      (liveAnalytics?.bookingsByStatus?.IN_PROGRESS ?? 0);

  const pendingRequestsCount = isPreviewMode
    ? myBookings.filter((b) => b.status === 'PENDING').length
    : liveAnalytics?.bookingsByStatus?.PENDING ?? 0;

  const totalRevenuePaid = isPreviewMode
    ? myInvoices.reduce((s, inv) => s + inv.paidAmount, 0)
    : Number(liveAnalytics?.totalPaymentsReceived ?? 0);

  const totalOutstanding = isPreviewMode
    ? myInvoices.reduce((s, inv) => s + inv.pendingAmount, 0)
    : Number(liveAnalytics?.totalOutstandingBalance ?? 0);

  const recentFeed: ActivityFeedItem[] = isPreviewMode
    ? myBookings.slice(0, 5).map((bk) => ({
        id: bk.id,
        title: `${bk.equipmentName} — ${bk.id}`,
        description: `${bk.farmerName} · ${formatDate(bk.scheduledDate)} · ${formatCurrency(bk.estimatedCost)}`,
        timestamp: bk.updatedAt,
        icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
        badge: <StatusBadge status={bk.status} />,
      }))
    : liveBookings.slice(0, 5).map((bk) => ({
        id: bk.id,
        title: `${bk.equipmentName} — ${bk.bookingReference}`,
        description: `${bk.farmerName} · ${formatDate(bk.startDateTime)} · ${formatCurrency(Number(bk.estimatedCost))}`,
        timestamp: bk.updatedAt,
        icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
        badge: <StatusBadge status={bk.status} />,
      }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isPreviewMode
            ? ownerRecord?.businessName ?? `Owner Portal — ${user.fullName}`
            : business?.businessName ?? `Owner Portal — ${user.fullName}`
        }
        description="Manage only your own rental fleet, operators, bookings, maintenance, and billing."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Business Data" showDot={false} />
          ) : undefined
        }
        actions={
          <Link to="/owner/bookings" className="btn-primary">
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            Manage Bookings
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
            onClick={() => void loadLiveOverview()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {(openConflictsCount > 0 || openShortagesCount > 0 || openBreakdownsCount > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {openConflictsCount > 0 && (
            <Link
              to="/owner/conflicts"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 transition-colors hover:bg-red-100/70"
            >
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <div>
                <p className="font-semibold">{openConflictsCount} Open Conflict(s)</p>
                <p>Overlapping booking slot(s) need review.</p>
              </div>
            </Link>
          )}
          {openShortagesCount > 0 && (
            <Link
              to="/owner/shortages"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 transition-colors hover:bg-amber-100/70"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">{openShortagesCount} Shortage Alert(s)</p>
                <p>Check waitlists and alternate machines.</p>
              </div>
            </Link>
          )}
          {openBreakdownsCount > 0 && (
            <Link
              to="/owner/maintenance"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 transition-colors hover:bg-amber-100/70"
            >
              <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">{openBreakdownsCount} Open Breakdown(s)</p>
                <p>Assign maintenance or replacement units.</p>
              </div>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Fleet"
          value={totalFleetCount}
          subtitle={`${availableEquipmentCount} available`}
          icon={<Tractor className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Active Bookings"
          value={activeBookingsCount}
          subtitle={`${pendingRequestsCount} pending approval`}
          icon={<CalendarCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title={isPreviewMode ? 'Revenue Collected (Sample)' : 'Payments Received'}
          value={formatCurrency(totalRevenuePaid)}
          subtitle={isPreviewMode ? 'From simulated invoices' : 'Recorded tracking payments'}
          icon={<CreditCard className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title={isPreviewMode ? 'Outstanding Dues (Sample)' : 'Outstanding Dues'}
          value={formatCurrency(totalOutstanding)}
          subtitle={`${openBreakdownsCount} open breakdown alert${openBreakdownsCount === 1 ? '' : 's'}`}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={totalOutstanding > 0 ? 'warning' : 'success'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard
          title="Recent Business Bookings"
          description="Scoped strictly to your owner business."
          className="lg:col-span-2"
          actions={
            <Link
              to="/owner/bookings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 hover:text-agri-800"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          <ActivityFeed
            items={recentFeed}
            emptyMessage="No bookings received for your business yet."
          />
        </SectionCard>

        <SectionCard title="Quick Actions" description="Fleet & operations">
          <div className="space-y-2.5">
            <Link
              to="/owner/equipment"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span>Manage Equipment</span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/owner/operators"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span>Manage Operators</span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/owner/billing"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span>Invoices & Billing</span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/owner/analytics"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span>Reports & Analytics</span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
