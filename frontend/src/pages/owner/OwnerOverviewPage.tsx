import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CreditCard,
  ShieldAlert,
  Tractor,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { ActivityFeed, type ActivityFeedItem } from '@/components/dashboard/ActivityFeed';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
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

  if (!user) return null;

  // Strict business isolation: only records belonging to this owner
  const ownerRecord = owners.find((o) => o.id === user.id);
  const myEquipment = equipment.filter((e) => e.ownerId === user.id);
  const myBookings = bookings.filter((b) => b.ownerId === user.id);
  const myInvoices = invoices.filter((i) => i.ownerId === user.id);
  const myBreakdowns = breakdowns.filter(
    (br) => br.ownerId === user.id && br.status !== 'RESOLVED'
  );
  const myOpenConflicts = conflicts.filter(
    (c) => c.ownerId === user.id && c.status !== 'RESOLVED'
  );
  const myOpenShortages = shortages.filter(
    (s) => s.ownerId === user.id && s.status !== 'RESOLVED'
  );

  const availableEquipmentCount = myEquipment.filter(
    (e) => e.availability === 'AVAILABLE' && e.quantityAvailable > 0
  ).length;
  const activeBookings = myBookings.filter((b) =>
    ['APPROVED', 'SCHEDULED', 'IN_PROGRESS'].includes(b.status)
  );
  const pendingRequests = myBookings.filter((b) => b.status === 'PENDING');
  const totalRevenuePaid = myInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
  const totalOutstanding = myInvoices.reduce((s, inv) => s + inv.pendingAmount, 0);

  const recentFeed: ActivityFeedItem[] = myBookings.slice(0, 5).map((bk) => ({
    id: bk.id,
    title: `${bk.equipmentName} — ${bk.id}`,
    description: `${bk.farmerName} · ${formatDate(bk.scheduledDate)} · ${formatCurrency(bk.estimatedCost)}`,
    timestamp: bk.updatedAt,
    icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
    badge: <StatusBadge status={bk.status} />,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={ownerRecord?.businessName ?? `Owner Portal — ${user.fullName}`}
        description="Manage only your own rental fleet, operators, bookings, maintenance, and billing."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Business Data" showDot={false} /> : undefined}
        actions={
          <Link to="/owner/bookings" className="btn-primary">
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            Manage Bookings
          </Link>
        }
      />

      {(myOpenConflicts.length > 0 || myOpenShortages.length > 0 || myBreakdowns.length > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {myOpenConflicts.length > 0 && (
            <Link
              to="/owner/conflicts"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 transition-colors hover:bg-red-100/70"
            >
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <div>
                <p className="font-semibold">{myOpenConflicts.length} Open Conflict(s)</p>
                <p>Overlapping booking slot(s) need review.</p>
              </div>
            </Link>
          )}
          {myOpenShortages.length > 0 && (
            <Link
              to="/owner/shortages"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 transition-colors hover:bg-amber-100/70"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">{myOpenShortages.length} Shortage Alert(s)</p>
                <p>Check waitlists and alternate machines.</p>
              </div>
            </Link>
          )}
          {myBreakdowns.length > 0 && (
            <Link
              to="/owner/maintenance"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 transition-colors hover:bg-amber-100/70"
            >
              <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <p className="font-semibold">{myBreakdowns.length} Open Breakdown(s)</p>
                <p>Assign maintenance or replacement units.</p>
              </div>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Fleet"
          value={myEquipment.length}
          subtitle={`${availableEquipmentCount} available in sample`}
          icon={<Tractor className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Active Bookings"
          value={activeBookings.length}
          subtitle={`${pendingRequests.length} pending approval`}
          icon={<CalendarCheck className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title="Revenue Collected (Sample)"
          value={formatCurrency(totalRevenuePaid)}
          subtitle="From simulated invoices"
          icon={<CreditCard className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Outstanding Dues (Sample)"
          value={formatCurrency(totalOutstanding)}
          subtitle={`${myBreakdowns.length} open breakdown alert${myBreakdowns.length === 1 ? '' : 's'}`}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={totalOutstanding > 0 ? 'warning' : 'success'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard
          title="Recent Business Bookings"
          description="Scoped strictly to your owner account (local preview state)."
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
              <span>Invoices & Billing (Sample)</span>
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
