import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { formatCurrency, formatDate, formatDateTime, formatStatusLabel, formatTime } from '@/utils/format';

export function BookingDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { user } = useAuth();
  const { bookings, conflicts, updateBookingStatus } = useAppData();
  const { toast } = useToastContext();
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const booking = bookings.find(
    (bk) => bk.id === bookingId && bk.farmerId === user?.id
  );

  if (!booking) {
    return (
      <div className="space-y-4">
        <Link to="/farmer/bookings" className="btn-secondary w-fit">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Bookings
        </Link>
        <EmptyState
          title="Booking not found"
          description="This booking ID does not exist under your farmer account."
        />
      </div>
    );
  }

  const relatedConflict = conflicts.find(
    (c) =>
      (c.bookingAId === booking.id || c.bookingBId === booking.id) &&
      c.status !== 'RESOLVED'
  );

  const canCancel = ['PENDING', 'APPROVED', 'SCHEDULED'].includes(booking.status);

  const handleCancel = () => {
    updateBookingStatus(
      booking.id,
      'CANCELLED',
      'Cancelled by farmer (sample)',
      user?.fullName
    );
    toast.info('Booking cancelled', `${booking.id} status updated to Cancelled.`);
    setCancelDialogOpen(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/farmer/bookings"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-agri-700 hover:text-agri-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to My Bookings
        </Link>
        <PageHeader
          title={`Booking ${booking.id}`}
          description={`${booking.equipmentName} · ${booking.ownerBusinessName}`}
          badge={<StatusBadge status={booking.status} />}
          actions={
            <div className="flex flex-wrap gap-2">
              {booking.status === 'COMPLETED' && (
                <Link to="/farmer/verification" className="btn-primary">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Verify Work
                </Link>
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setCancelDialogOpen(true)}
                  className="btn-secondary text-red-600 hover:bg-red-50 hover:border-red-200"
                >
                  Cancel Booking
                </button>
              )}
            </div>
          }
        />
      </div>

      {relatedConflict && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Schedule Overlap Alert (Sample)</p>
            <p className="mt-0.5">
              This booking overlaps with another request on {formatDate(relatedConflict.conflictDate)} (
              {relatedConflict.bookingATimeRange} vs {relatedConflict.bookingBTimeRange}). The owner may
              suggest an alternate slot.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard title="Booking Summary" className="lg:col-span-2">
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-400">Equipment</dt>
              <dd className="font-semibold text-slate-900">{booking.equipmentName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Booking Type</dt>
              <dd className="font-medium text-slate-800">{booking.bookingType}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Rental Owner / Vendor</dt>
              <dd className="font-medium text-slate-800">{booking.ownerBusinessName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Assigned Operator</dt>
              <dd className="font-medium text-slate-800">
                {booking.assignedOperatorName ?? 'Awaiting owner assignment'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Field / Location</dt>
              <dd className="font-medium text-slate-800">
                {booking.fieldName} — {booking.fieldLocation}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Scheduled Date & Time</dt>
              <dd className="font-medium text-slate-800">
                {formatDate(booking.scheduledDate)} · {formatTime(booking.startTime)} ({booking.durationHours} hrs)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Land Area</dt>
              <dd className="font-medium text-slate-800">{booking.landAreaAcres} acres</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Estimated Cost</dt>
              <dd className="text-base font-bold text-agri-800">
                {formatCurrency(booking.estimatedCost)}
              </dd>
            </div>
          </dl>

          {booking.instructions && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-500">Special Instructions</p>
              <p className="mt-1 text-sm text-slate-700">{booking.instructions}</p>
            </div>
          )}

          {booking.rejectionReason && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <strong>Rejection Reason:</strong> {booking.rejectionReason}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Status Timeline" description="Tracking history">
          <ol className="space-y-4">
            {booking.statusHistory.map((step, index) => (
              <li key={`${step.status}-${index}`} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-agri-50 text-agri-700 ring-1 ring-agri-200">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {formatStatusLabel(step.status)}
                  </p>
                  <p className="text-[11px] text-slate-500">{formatDateTime(step.timestamp)}</p>
                  {step.note && <p className="mt-0.5 text-xs text-slate-600">{step.note}</p>}
                  {step.updatedBy && (
                    <p className="text-[11px] text-slate-400">By {step.updatedBy}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>
      </div>

      <ConfirmationDialog
        open={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        onConfirm={handleCancel}
        title="Cancel Booking Request"
        description={`Are you sure you want to cancel booking ${booking.id}? This updates the sample booking status immediately.`}
        confirmLabel="Yes, cancel booking"
        variant="danger"
      />
    </div>
  );
}
