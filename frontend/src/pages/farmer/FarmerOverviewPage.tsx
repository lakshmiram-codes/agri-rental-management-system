import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  RefreshCw,
  Tractor,
  UsersRound,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { ActivityFeed, type ActivityFeedItem } from '@/components/dashboard/ActivityFeed';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { farmerService } from '@/services';
import type {
  ApiError,
  FarmerBookingSummaryResponse,
  FarmerInvoiceSummaryResponse,
  FarmerProfileResponse,
} from '@/types';
import { formatCurrency, formatDate } from '@/utils/format';

export function FarmerOverviewPage() {
  const { user } = useAuth();
  const { bookings, invoices, jobs, fields, isPreviewMode } = useAppData();

  const [profile, setProfile] = useState<FarmerProfileResponse | null>(null);
  const [liveBookings, setLiveBookings] = useState<FarmerBookingSummaryResponse[]>([]);
  const [totalBookingsCount, setTotalBookingsCount] = useState(0);
  const [liveInvoices, setLiveInvoices] = useState<FarmerInvoiceSummaryResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const loadLiveOverview = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [profileRes, bookingsRes, invoicesRes] = await Promise.all([
        farmerService.getProfile(),
        farmerService.getBookings(0, 20),
        farmerService.getInvoices(0, 20),
      ]);
      setProfile(profileRes.data);
      setLiveBookings(bookingsRes.data.items);
      setTotalBookingsCount(bookingsRes.data.total);
      setLiveInvoices(invoicesRes.data.items);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load farmer dashboard.');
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
    return <LoadingSpinner label="Loading farmer dashboard..." />;
  }

  const myBookings = isPreviewMode ? bookings.filter((b) => b.farmerId === user.id) : [];
  const myInvoices = isPreviewMode ? invoices.filter((i) => i.farmerId === user.id) : [];
  const myJobs = isPreviewMode ? jobs.filter((j) => j.farmerId === user.id) : [];
  const myFieldsCount = isPreviewMode
    ? fields.filter((f) => f.farmerId === user.id).length
    : profile?.fields.length ?? 0;

  const totalBookings = isPreviewMode ? myBookings.length : totalBookingsCount;
  const activeBookingsCount = isPreviewMode
    ? myBookings.filter((b) =>
        ['PENDING', 'APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS'].includes(b.status)
      ).length
    : liveBookings.filter((b) =>
        ['PENDING', 'APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS'].includes(b.status)
      ).length;

  const completedBookingsCount = isPreviewMode
    ? myBookings.filter((b) => ['COMPLETED', 'VERIFIED'].includes(b.status)).length
    : liveBookings.filter((b) => ['COMPLETED', 'VERIFIED'].includes(b.status)).length;

  const pendingVerificationCount = isPreviewMode
    ? myJobs.filter((j) => j.status === 'COMPLETED' && j.verificationStatus === 'PENDING_REVIEW')
        .length
    : liveBookings.filter((b) => b.status === 'COMPLETED').length;

  const pendingPaymentTotal = isPreviewMode
    ? myInvoices.reduce((sum, inv) => sum + inv.pendingAmount, 0)
    : liveInvoices.reduce((sum, inv) => sum + Number(inv.outstandingBalance ?? 0), 0);

  const activityItems: ActivityFeedItem[] = isPreviewMode
    ? myBookings.slice(0, 5).map((bk) => ({
        id: bk.id,
        title: `${bk.equipmentName} (${bk.id})`,
        description: `${bk.fieldName} · Scheduled ${formatDate(bk.scheduledDate)} · ${formatCurrency(bk.estimatedCost)}`,
        timestamp: bk.updatedAt,
        icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
        badge: <StatusBadge status={bk.status} />,
      }))
    : liveBookings.slice(0, 5).map((bk) => ({
        id: bk.id,
        title: `${bk.equipmentName} (${bk.bookingReference})`,
        description: `${bk.fieldLocationSnapshot} · Scheduled ${formatDate(bk.startDateTime)} · ${formatCurrency(Number(bk.estimatedCost))}`,
        timestamp: bk.createdAt,
        icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
        badge: <StatusBadge status={bk.status} />,
      }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user.fullName}`}
        description="Track equipment bookings, verify completed field work, and manage pending payments."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Data" showDot={false} />
          ) : undefined
        }
        actions={
          <Link to="/farmer/equipment" className="btn-primary">
            <Tractor className="h-4 w-4" aria-hidden="true" />
            Browse Equipment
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

      {pendingVerificationCount > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {pendingVerificationCount} completed job
                {pendingVerificationCount > 1 ? 's' : ''} awaiting your verification
              </p>
              <p className="text-xs text-amber-800">
                Review working hours, meter readings, and area covered to confirm or dispute.
              </p>
            </div>
          </div>
          <Link to="/farmer/verification" className="btn-secondary whitespace-nowrap">
            Verify work
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Bookings"
          value={totalBookings}
          subtitle={`${myFieldsCount} saved field${myFieldsCount === 1 ? '' : 's'}`}
          icon={<ClipboardList className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Active Bookings"
          value={activeBookingsCount}
          subtitle="Pending, scheduled, or active"
          icon={<CalendarCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title="Completed"
          value={completedBookingsCount}
          subtitle={`${pendingVerificationCount} pending review`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Pending Payments"
          value={formatCurrency(pendingPaymentTotal)}
          subtitle={isPreviewMode ? 'Sample balance (simulated)' : 'Outstanding invoices'}
          icon={<CreditCard className="h-5 w-5" />}
          tone={pendingPaymentTotal > 0 ? 'warning' : 'success'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard
          title="Recent Booking Activity"
          description={isPreviewMode ? 'Sample booking history for sample only.' : undefined}
          className="lg:col-span-2"
          actions={
            <Link
              to="/farmer/bookings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 hover:text-agri-800"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          <ActivityFeed
            items={activityItems}
            emptyMessage="No bookings yet. Visit the Equipment Marketplace to place your first request."
          />
        </SectionCard>

        <SectionCard title="Quick Actions" description="Common farmer workflows">
          <div className="space-y-2.5">
            <Link
              to="/farmer/book"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <CalendarCheck className="h-4 w-4 text-agri-700" aria-hidden="true" />
                New Individual Booking
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/farmer/groups"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <UsersRound className="h-4 w-4 text-agri-700" aria-hidden="true" />
                Start Group Booking
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/farmer/verification"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-agri-700" aria-hidden="true" />
                Verify Completed Jobs
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/farmer/payments"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <CreditCard className="h-4 w-4 text-agri-700" aria-hidden="true" />
                View Invoices & Credit
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
