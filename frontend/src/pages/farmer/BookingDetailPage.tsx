import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, AlertTriangle, ArrowLeft, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { bookingService, farmerService } from '@/services';
import type { ApiError, BackendBookingResponse, WorkVerificationResponse } from '@/types';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatStatusLabel,
  formatTime,
} from '@/utils/format';

export function BookingDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { user } = useAuth();
  const { bookings, conflicts, updateBookingStatus, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveBooking, setLiveBooking] = useState<BackendBookingResponse | null>(null);
  const [liveVerification, setLiveVerification] = useState<WorkVerificationResponse | null>(null);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadBooking = useCallback(async () => {
    if (isPreviewMode || !bookingId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await bookingService.getBookingById(bookingId);
      setLiveBooking(res.data);
      if (['COMPLETED', 'VERIFIED', 'DISPUTED'].includes(res.data.status)) {
        try {
          const verRes = await farmerService.getWorkVerification(bookingId);
          setLiveVerification(verRes.data);
        } catch {
          setLiveVerification(null);
        }
      } else {
        setLiveVerification(null);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load booking details.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode, bookingId]);

  useEffect(() => {
    if (!isPreviewMode && bookingId) {
      void loadBooking();
    }
  }, [isPreviewMode, bookingId, loadBooking]);

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading booking details..." />;
  }

  if (!isPreviewMode) {
    if (error || !liveBooking) {
      return (
        <div className="space-y-4">
          <Link to="/farmer/bookings" className="btn-secondary w-fit">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Bookings
          </Link>
          {error ? (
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
                onClick={() => void loadBooking()}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : (
            <EmptyState
              title="Booking not found"
              description="This booking ID does not exist under your farmer account."
            />
          )}
        </div>
      );
    }

    const canCancel = ['PENDING', 'APPROVED', 'SCHEDULED', 'ASSIGNED'].includes(liveBooking.status);

    const handleLiveCancel = async () => {
      setCancelling(true);
      try {
        const res = await bookingService.cancelBooking(liveBooking.id);
        setLiveBooking(res.data);
        toast.info(
          'Booking cancelled',
          `${liveBooking.bookingReference} status updated to Cancelled.`
        );
        setCancelDialogOpen(false);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Cancellation failed', apiErr.message);
      } finally {
        setCancelling(false);
      }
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
            title={`Booking ${liveBooking.bookingReference}`}
            description={`${liveBooking.equipmentName} · ${liveBooking.ownerBusinessName}`}
            badge={<StatusBadge status={liveBooking.status} />}
            actions={
              <div className="flex flex-wrap gap-2">
                {liveBooking.status === 'COMPLETED' && (
                  <Link to="/farmer/verification" className="btn-primary">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Verify Work
                  </Link>
                )}
                {canCancel && (
                  <button
                    type="button"
                    disabled={cancelling}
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

        {liveBooking.shortageAlertRecorded && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Shortage Alert Recorded</p>
              <p className="mt-0.5">
                No equipment unit was free at submission time. The rental owner has received a
                shortage alert and may propose an alternate machine or slot.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <SectionCard title="Booking Summary" className="lg:col-span-2">
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-400">Equipment</dt>
                <dd className="font-semibold text-slate-900">{liveBooking.equipmentName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Booking Type</dt>
                <dd className="font-medium text-slate-800">{liveBooking.bookingType}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Rental Owner / Vendor</dt>
                <dd className="font-medium text-slate-800">{liveBooking.ownerBusinessName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Unit Allocation</dt>
                <dd className="font-medium text-slate-800">
                  {liveBooking.assignedUnitNumber
                    ? `Unit #${liveBooking.assignedUnitNumber}`
                    : 'Awaiting owner approval'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Field / Location</dt>
                <dd className="font-medium text-slate-800">{liveBooking.fieldLocation}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Scheduled Window</dt>
                <dd className="font-medium text-slate-800">
                  {formatDateTime(liveBooking.startDateTime)} →{' '}
                  {formatDateTime(liveBooking.endDateTime)} ({Number(liveBooking.durationHours)} hrs)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Land Area</dt>
                <dd className="font-medium text-slate-800">
                  {Number(liveBooking.landArea)} {liveBooking.areaUnit || 'acres'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">
                  {liveBooking.finalCost !== null && liveBooking.finalCost !== undefined
                    ? 'Final Cost'
                    : 'Estimated Cost'}
                </dt>
                <dd className="text-base font-bold text-agri-800">
                  {formatCurrency(Number(liveBooking.finalCost ?? liveBooking.estimatedCost))}
                </dd>
              </div>
            </dl>

            {liveBooking.instructions && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-500">Special Instructions</p>
                <p className="mt-1 text-sm text-slate-700">{liveBooking.instructions}</p>
              </div>
            )}

            {liveBooking.rejectionReason && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <strong>Rejection Reason:</strong> {liveBooking.rejectionReason}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Status Timeline" description="Tracking history">
            <ol className="space-y-4">
              {liveBooking.statusHistory.map((step, index) => (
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
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>
        </div>

        {liveVerification?.executionRecord && (
          <SectionCard
            title="Work Execution & Verification"
            description="Operator completion metrics and verification status"
            actions={<StatusBadge status={liveVerification.verificationStatus} />}
          >
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-5">
              <div>
                <dt className="text-slate-400">Working Hours</dt>
                <dd className="font-bold text-slate-900">
                  {Number(liveVerification.executionRecord.workingHours)} hrs
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Start Meter</dt>
                <dd className="font-medium text-slate-800">
                  {Number(liveVerification.executionRecord.startMeterReading)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">End Meter</dt>
                <dd className="font-medium text-slate-800">
                  {Number(liveVerification.executionRecord.endMeterReading)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Area Covered</dt>
                <dd className="font-medium text-slate-800">
                  {Number(liveVerification.executionRecord.areaCovered)}{' '}
                  {liveBooking.areaUnit || 'acres'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Diesel Used</dt>
                <dd className="font-medium text-slate-800">
                  {Number(liveVerification.executionRecord.dieselConsumptionLiters)} L
                </dd>
              </div>
            </dl>
          </SectionCard>
        )}

        <ConfirmationDialog
          open={cancelDialogOpen}
          onClose={() => setCancelDialogOpen(false)}
          onConfirm={() => void handleLiveCancel()}
          title="Cancel Booking Request"
          description={`Are you sure you want to cancel booking ${liveBooking.bookingReference}?`}
          confirmLabel={cancelling ? 'Cancelling...' : 'Yes, cancel booking'}
          variant="danger"
        />
      </div>
    );
  }

  const booking = bookings.find((bk) => bk.id === bookingId && bk.farmerId === user?.id);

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
    (c) => (c.bookingAId === booking.id || c.bookingBId === booking.id) && c.status !== 'RESOLVED'
  );

  const canCancel = ['PENDING', 'APPROVED', 'SCHEDULED'].includes(booking.status);

  const handleCancel = () => {
    updateBookingStatus(booking.id, 'CANCELLED', 'Cancelled by farmer (sample)', user?.fullName);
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
