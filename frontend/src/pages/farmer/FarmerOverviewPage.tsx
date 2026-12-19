import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Tractor,
  UsersRound,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { ActivityFeed, type ActivityFeedItem } from '@/components/dashboard/ActivityFeed';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { formatCurrency, formatDate } from '@/utils/format';

export function FarmerOverviewPage() {
  const { user } = useAuth();
  const { bookings, invoices, jobs, fields, isPreviewMode } = useAppData();

  if (!user) return null;

  const myBookings = bookings.filter((b) => b.farmerId === user.id);
  const myInvoices = invoices.filter((i) => i.farmerId === user.id);
  const myJobs = jobs.filter((j) => j.farmerId === user.id);
  const myFields = fields.filter((f) => f.farmerId === user.id);

  const activeBookings = myBookings.filter((b) =>
    ['PENDING', 'APPROVED', 'SCHEDULED', 'IN_PROGRESS'].includes(b.status)
  );
  const completedBookings = myBookings.filter((b) =>
    ['COMPLETED', 'VERIFIED'].includes(b.status)
  );
  const pendingVerificationJobs = myJobs.filter(
    (j) => j.status === 'COMPLETED' && j.verificationStatus === 'PENDING_REVIEW'
  );
  const pendingPaymentTotal = myInvoices.reduce((sum, inv) => sum + inv.pendingAmount, 0);

  const activityItems: ActivityFeedItem[] = myBookings.slice(0, 5).map((bk) => ({
    id: bk.id,
    title: `${bk.equipmentName} (${bk.id})`,
    description: `${bk.fieldName} · Scheduled ${formatDate(bk.scheduledDate)} · ${formatCurrency(bk.estimatedCost)}`,
    timestamp: bk.updatedAt,
    icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
    badge: <StatusBadge status={bk.status} />,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user.fullName}`}
        description="Track equipment bookings, verify completed field work, and manage pending payments."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Data" showDot={false} /> : undefined}
        actions={
          <Link to="/farmer/equipment" className="btn-primary">
            <Tractor className="h-4 w-4" aria-hidden="true" />
            Browse Equipment
          </Link>
        }
      />

      {pendingVerificationJobs.length > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {pendingVerificationJobs.length} completed job
                {pendingVerificationJobs.length > 1 ? 's' : ''} awaiting your verification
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
          value={myBookings.length}
          subtitle={`${myFields.length} saved field${myFields.length === 1 ? '' : 's'}`}
          icon={<ClipboardList className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Active Bookings"
          value={activeBookings.length}
          subtitle="Pending, scheduled, or active"
          icon={<CalendarCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title="Completed"
          value={completedBookings.length}
          subtitle={`${pendingVerificationJobs.length} pending review`}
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
