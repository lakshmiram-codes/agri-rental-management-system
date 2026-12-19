import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarClock, Info, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { ownerService } from '@/services';
import type {
  ApiError,
  BackendBookingConflictResponse,
  ConflictAlternativesResponse,
} from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';

export function BookingConflictsPage() {
  const { user } = useAuth();
  const { conflicts, updateConflictStatus, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveConflicts, setLiveConflicts] = useState<BackendBookingConflictResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const [alternativesData, setAlternativesData] = useState<ConflictAlternativesResponse | null>(
    null
  );
  const [loadingAlternatives, setLoadingAlternatives] = useState(false);

  const [resolveTarget, setResolveTarget] = useState<BackendBookingConflictResponse | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [bookingToReschedule, setBookingToReschedule] = useState('');
  const [selectedSlotKey, setSelectedSlotKey] = useState('');
  const [resolving, setResolving] = useState(false);

  const loadLiveConflicts = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await ownerService.getConflicts();
      setLiveConflicts(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load booking conflicts.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveConflicts();
    }
  }, [isPreviewMode, user, loadLiveConflicts]);

  if (!user) return null;

  const myPreviewConflicts = isPreviewMode
    ? conflicts.filter((c) => c.ownerId === user.id)
    : [];

  const handleOpenAlternatives = async (conflict: BackendBookingConflictResponse) => {
    setResolveTarget(conflict);
    setResolutionNotes('Rescheduled conflicting booking to an open slot.');
    setBookingToReschedule('');
    setSelectedSlotKey('');
    setAlternativesData(null);
    setLoadingAlternatives(true);
    try {
      const res = await ownerService.getConflictAlternatives(conflict.id);
      setAlternativesData(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Could not load alternatives', apiErr.message);
    } finally {
      setLoadingAlternatives(false);
    }
  };

  const handleConfirmResolve = async () => {
    if (!resolveTarget) return;
    if (!resolutionNotes.trim()) {
      toast.warning('Enter resolution notes.');
      return;
    }

    let newStartDateTime: string | undefined;
    let newEndDateTime: string | undefined;
    if (bookingToReschedule && selectedSlotKey && alternativesData) {
      const slot = alternativesData.availableTimeSlots.find(
        (s) => `${s.startDateTime}|${s.endDateTime}` === selectedSlotKey
      );
      if (slot) {
        newStartDateTime = slot.startDateTime;
        newEndDateTime = slot.endDateTime;
      }
    }

    setResolving(true);
    try {
      const res = await ownerService.resolveConflict(resolveTarget.id, {
        resolutionNotes: resolutionNotes.trim(),
        bookingIdToReschedule: bookingToReschedule || undefined,
        newStartDateTime,
        newEndDateTime,
      });
      setLiveConflicts((prev) => prev.map((c) => (c.id === resolveTarget.id ? res.data : c)));
      toast.success('Conflict resolved', `Conflict updated to ${res.data.status}.`);
      setResolveTarget(null);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Resolution failed', apiErr.message);
    } finally {
      setResolving(false);
    }
  };

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading booking conflicts..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking Conflict Management"
        description="Review overlapping booking requests on the same equipment and date."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Detection" showDot={false} />
          ) : undefined
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        <p>
          <strong>Transactional enforcement:</strong> PostgreSQL overlap exclusion constraints and
          Spring Boot transactional locks prevent double-booking confirmed equipment units.
        </p>
      </div>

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
            onClick={() => void loadLiveConflicts()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!isPreviewMode ? (
        liveConflicts.length === 0 ? (
          <EmptyState
            title="No overlapping bookings detected"
            description="Overlapping booking requests on the same equipment and date will appear here."
            icon={<CalendarClock className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-4">
            {liveConflicts.map((conflict) => (
              <SectionCard
                key={conflict.id}
                title={conflict.equipmentName}
                description={`Conflict Date: ${formatDate(conflict.conflictDate)} · Detected ${formatDateTime(conflict.detectedAt)}`}
                actions={<StatusBadge status={conflict.status} />}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <p className="font-semibold text-slate-900">
                      Booking A: {conflict.bookingAReference}
                    </p>
                    <p className="mt-1 text-slate-500">ID: {conflict.bookingAId}</p>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs">
                    <p className="font-semibold text-slate-900">
                      Booking B: {conflict.bookingBReference}
                    </p>
                    <p className="mt-1 text-slate-500">ID: {conflict.bookingBId}</p>
                  </div>
                </div>

                {conflict.alternativeSlots && (
                  <p className="mt-3 text-xs text-slate-600">
                    <strong>Suggested Slots:</strong> {conflict.alternativeSlots}
                  </p>
                )}

                {conflict.resolutionNotes && (
                  <p className="mt-2 text-xs text-slate-500">
                    <strong>Resolution Notes:</strong> {conflict.resolutionNotes}
                  </p>
                )}

                {conflict.status !== 'RESOLVED' && (
                  <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => void handleOpenAlternatives(conflict)}
                      className="btn-primary px-3 py-1.5 text-xs"
                    >
                      Inspect Alternatives & Resolve
                    </button>
                  </div>
                )}
              </SectionCard>
            ))}
          </div>
        )
      ) : myPreviewConflicts.length === 0 ? (
        <EmptyState
          title="No overlapping bookings detected"
          description="Overlapping booking requests on the same equipment and date will appear here."
          icon={<CalendarClock className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-4">
          {myPreviewConflicts.map((conflict) => (
            <SectionCard
              key={conflict.id}
              title={conflict.equipmentName}
              description={`Conflict Date: ${formatDate(conflict.conflictDate)} · ID: ${conflict.id}`}
              actions={<StatusBadge status={conflict.status} />}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-900">Booking A: {conflict.bookingAId}</p>
                  <p className="text-slate-600">{conflict.bookingAFarmer}</p>
                  <p className="mt-1 font-medium text-agri-800">{conflict.bookingATimeRange}</p>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs">
                  <p className="font-semibold text-slate-900">Booking B: {conflict.bookingBId}</p>
                  <p className="text-slate-600">{conflict.bookingBFarmer}</p>
                  <p className="mt-1 font-medium text-red-700">{conflict.bookingBTimeRange}</p>
                </div>
              </div>

              {conflict.alternativeSlots.length > 0 && (
                <div className="mt-3 text-xs">
                  <p className="font-semibold text-slate-700">Suggested Alternative Slots:</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {conflict.alternativeSlots.map((slot) => (
                      <span
                        key={slot}
                        className="rounded-md bg-agri-50 px-2 py-0.5 text-[11px] font-medium text-agri-800"
                      >
                        {slot}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {conflict.resolutionNotes && (
                <p className="mt-3 text-xs text-slate-500">{conflict.resolutionNotes}</p>
              )}

              {conflict.status !== 'RESOLVED' && (
                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      updateConflictStatus(
                        conflict.id,
                        'ALTERNATIVE_PROPOSED',
                        'Alternative slot proposed to farmer (sample).'
                      );
                      toast.info('Alternative proposed', `${conflict.id} updated (sample).`);
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Propose Alternative
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateConflictStatus(
                        conflict.id,
                        'RESOLVED',
                        'Marked resolved by owner (sample).'
                      );
                      toast.success('Conflict resolved', `${conflict.id} marked resolved (sample).`);
                    }}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    Mark Resolved
                  </button>
                </div>
              )}
            </SectionCard>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title="Resolve Booking Conflict"
        description={
          resolveTarget
            ? `${resolveTarget.equipmentName} · ${resolveTarget.bookingAReference} vs ${resolveTarget.bookingBReference}`
            : undefined
        }
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setResolveTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              disabled={resolving}
              onClick={() => void handleConfirmResolve()}
              className="btn-primary"
            >
              {resolving ? 'Resolving...' : 'Confirm Resolution'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {loadingAlternatives ? (
            <p className="text-xs text-slate-500">Computing available slots and alternatives...</p>
          ) : (
            alternativesData && (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-800">
                  Real Alternative Suggestions ({alternativesData.maintenanceCheckPrecision})
                </p>
                {alternativesData.availableTimeSlots.length > 0 ? (
                  <div>
                    <p className="text-slate-600">Available Time Slots:</p>
                    <ul className="mt-1 space-y-1">
                      {alternativesData.availableTimeSlots.map((slot, idx) => (
                        <li key={idx} className="text-agri-800">
                          • {formatDateTime(slot.startDateTime)} →{' '}
                          {formatDateTime(slot.endDateTime)} (Unit #{slot.suggestedUnitNumber})
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-slate-500">No open slots on this equipment for that day.</p>
                )}

                {alternativesData.alternativeEquipment.length > 0 && (
                  <div>
                    <p className="text-slate-600">Same-Category Operational Equipment:</p>
                    <ul className="mt-1 space-y-1">
                      {alternativesData.alternativeEquipment.map((eq) => (
                        <li key={eq.equipmentId} className="text-slate-700">
                          • {eq.equipmentName} ({eq.location})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          )}

          {resolveTarget && (
            <FormSelect
              label="Reschedule One Booking (optional)"
              value={bookingToReschedule}
              onChange={(e) => setBookingToReschedule(e.target.value)}
              options={[
                { value: '', label: 'Resolve without rescheduling' },
                {
                  value: resolveTarget.bookingAId,
                  label: `Reschedule ${resolveTarget.bookingAReference}`,
                },
                {
                  value: resolveTarget.bookingBId,
                  label: `Reschedule ${resolveTarget.bookingBReference}`,
                },
              ]}
            />
          )}

          {bookingToReschedule && alternativesData && alternativesData.availableTimeSlots.length > 0 && (
            <FormSelect
              label="Target Alternative Slot"
              value={selectedSlotKey}
              onChange={(e) => setSelectedSlotKey(e.target.value)}
              options={[
                { value: '', label: 'Select a time slot...' },
                ...alternativesData.availableTimeSlots.map((slot) => ({
                  value: `${slot.startDateTime}|${slot.endDateTime}`,
                  label: `${formatDateTime(slot.startDateTime)} → ${formatDateTime(slot.endDateTime)}`,
                })),
              ]}
            />
          )}

          <FormTextarea
            label="Resolution Notes"
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            required
          />
        </div>
      </Modal>
    </div>
  );
}
