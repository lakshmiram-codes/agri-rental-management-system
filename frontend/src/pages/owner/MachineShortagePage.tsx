import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { equipmentService, ownerService } from '@/services';
import type {
  ApiError,
  BackendEquipmentResponse,
  BackendShortageAlertResponse,
  WaitlistEntryResponse,
  WaitlistResolutionAction,
} from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';

export function MachineShortagePage() {
  const { user } = useAuth();
  const { shortages, equipment, bookings, updateShortageStatus, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveShortages, setLiveShortages] = useState<BackendShortageAlertResponse[]>([]);
  const [liveWaitlist, setLiveWaitlist] = useState<WaitlistEntryResponse[]>([]);
  const [liveEquipment, setLiveEquipment] = useState<BackendEquipmentResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const loadLiveData = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [shRes, wlRes, eqRes] = await Promise.all([
        ownerService.getShortages(),
        ownerService.getWaitlist(),
        equipmentService.getOwnerEquipment(),
      ]);
      setLiveShortages(shRes.data);
      setLiveWaitlist(wlRes.data);
      setLiveEquipment(eqRes.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load shortage alerts and waitlist.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveData();
    }
  }, [isPreviewMode, user, loadLiveData]);

  if (!user) return null;

  const myPreviewShortages = isPreviewMode ? shortages.filter((s) => s.ownerId === user.id) : [];
  const unavailablePreviewEq = isPreviewMode
    ? equipment.filter(
        (eq) =>
          eq.ownerId === user.id && (eq.availability !== 'AVAILABLE' || eq.quantityAvailable === 0)
      )
    : [];
  const myActiveBookings = isPreviewMode
    ? bookings.filter(
        (bk) => bk.ownerId === user.id && ['PENDING', 'APPROVED', 'SCHEDULED'].includes(bk.status)
      )
    : [];

  const unavailableLiveEq = !isPreviewMode
    ? liveEquipment.filter((eq) => eq.availability !== 'AVAILABLE' || eq.quantityAvailable === 0)
    : [];

  const handleResolveWaitlist = async (
    entry: WaitlistEntryResponse,
    action: WaitlistResolutionAction
  ) => {
    setResolvingId(entry.id);
    try {
      const res = await ownerService.resolveWaitlist(entry.id, { action });
      setLiveWaitlist((prev) => prev.map((w) => (w.id === entry.id ? res.data : w)));
      toast.success(
        'Waitlist updated',
        action === 'CONVERT_TO_PENDING'
          ? 'Converted to a PENDING booking for owner review (never auto-confirmed).'
          : `Waitlist entry marked ${res.data.status}.`
      );
      await loadLiveData();
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Waitlist action failed', apiErr.message);
    } finally {
      setResolvingId(null);
    }
  };

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading shortages and waitlist..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machine Shortage Management"
        description="Track unavailable equipment, shortage alerts, waitlists, and alternate slot suggestions."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Alerts" showDot={false} />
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
            onClick={() => void loadLiveData()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Unavailable fleet snapshot */}
      <SectionCard
        title="Currently Unavailable Fleet Units"
        description="Derived directly from your equipment availability statuses."
      >
        {(isPreviewMode ? unavailablePreviewEq : unavailableLiveEq).length === 0 ? (
          <p className="text-sm text-slate-500">All machines in your fleet are marked available.</p>
        ) : isPreviewMode ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {unavailablePreviewEq.map((eq) => {
              const affected = myActiveBookings.filter((b) => b.equipmentId === eq.id);
              return (
                <div
                  key={eq.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{eq.name}</p>
                      <p className="text-slate-600">{eq.location}</p>
                    </div>
                    <StatusBadge status={eq.availability} />
                  </div>
                  <p className="mt-2 text-slate-700">
                    Free qty: <strong>{eq.quantityAvailable} / {eq.quantityTotal}</strong> ·
                    Condition: <strong>{eq.maintenanceStatus}</strong>
                  </p>
                  <p className="mt-1 text-slate-600">
                    Affected active/pending bookings:{' '}
                    <strong>
                      {affected.length > 0 ? affected.map((a) => a.id).join(', ') : 'None'}
                    </strong>
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {unavailableLiveEq.map((eq) => (
              <div
                key={eq.id}
                className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{eq.name}</p>
                    <p className="text-slate-600">{eq.location}</p>
                  </div>
                  <StatusBadge status={eq.availability} />
                </div>
                <p className="mt-2 text-slate-700">
                  Free qty: <strong>{eq.quantityAvailable} / {eq.quantityTotal}</strong> ·
                  Condition: <strong>{eq.maintenanceStatus}</strong>
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {!isPreviewMode ? (
        <>
          {liveShortages.length === 0 ? (
            <EmptyState
              title="No active shortage alerts"
              description="Shortage alerts recorded when equipment units are unavailable will appear here."
              icon={<ShieldAlert className="h-6 w-6" />}
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {liveShortages.map((alert) => (
                <SectionCard
                  key={alert.id}
                  title={alert.equipmentName}
                  description={`${alert.requestedCategory} · Required ${formatDate(alert.requiredDate)}${alert.bookingReference ? ` · Booking ${alert.bookingReference}` : ''}`}
                  actions={<StatusBadge status={alert.status} />}
                >
                  <dl className="mb-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                    <div>
                      <dt className="text-slate-400">Requested Units</dt>
                      <dd className="font-bold text-slate-900">{alert.requestedQuantity}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Available Units</dt>
                      <dd className="font-bold text-red-700">{alert.availableQuantity}</dd>
                    </div>
                  </dl>
                  {alert.suggestedAlternatives && (
                    <p className="mb-2 text-xs text-slate-700">
                      <strong>Alternatives:</strong> {alert.suggestedAlternatives}
                    </p>
                  )}
                  {alert.suggestedTimeSlots && (
                    <p className="mb-2 text-xs text-slate-700">
                      <strong>Time Slots:</strong> {alert.suggestedTimeSlots}
                    </p>
                  )}
                  {alert.notes && <p className="text-xs text-slate-500">{alert.notes}</p>}
                </SectionCard>
              ))}
            </div>
          )}

          <SectionCard
            title="Waitlist Queue"
            description="Waitlist conversions create a PENDING booking for owner review (never auto-confirmed)."
          >
            {liveWaitlist.length === 0 ? (
              <p className="text-sm text-slate-500">No waitlist entries for your business.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {liveWaitlist.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col justify-between gap-3 py-3 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {entry.equipmentName} — {entry.farmerName}
                        </p>
                        <StatusBadge status={entry.status} />
                      </div>
                      <p className="mt-0.5 text-slate-600">
                        Window: {formatDateTime(entry.requestedStartDateTime)} →{' '}
                        {formatDateTime(entry.requestedEndDateTime)} · Qty: {entry.requestedQuantity}
                      </p>
                      {entry.notes && <p className="mt-0.5 text-slate-500">{entry.notes}</p>}
                    </div>

                    {(entry.status === 'WAITING' || entry.status === 'NOTIFIED') && (
                      <div className="flex flex-wrap gap-1.5">
                        {entry.status === 'WAITING' && (
                          <button
                            type="button"
                            disabled={resolvingId === entry.id}
                            onClick={() => void handleResolveWaitlist(entry, 'NOTIFY')}
                            className="btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            Notify Farmer
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={resolvingId === entry.id}
                          onClick={() => void handleResolveWaitlist(entry, 'CONVERT_TO_PENDING')}
                          className="btn-primary px-2.5 py-1.5 text-xs"
                        >
                          Convert to Pending
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === entry.id}
                          onClick={() => void handleResolveWaitlist(entry, 'CANCEL')}
                          className="btn-secondary px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </>
      ) : myPreviewShortages.length === 0 ? (
        <EmptyState
          title="No active shortage alerts"
          description="Shortage alerts and waitlist requests for your fleet will appear here."
          icon={<ShieldAlert className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {myPreviewShortages.map((alert) => (
            <SectionCard
              key={alert.id}
              title={alert.requestedEquipmentName}
              description={`${alert.equipmentCategory} · Required ${formatDate(alert.requiredDate)}`}
              actions={<StatusBadge status={alert.status} />}
            >
              <dl className="mb-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <dt className="text-slate-400">Requested</dt>
                  <dd className="font-bold text-slate-900">{alert.requestedQuantity}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Available</dt>
                  <dd className="font-bold text-red-700">{alert.availableQuantity}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Waitlist</dt>
                  <dd className="font-bold text-amber-800">{alert.waitlistCount} farmer(s)</dd>
                </div>
              </dl>

              {alert.suggestedAlternatives.length > 0 && (
                <div className="mb-2 text-xs">
                  <p className="font-semibold text-slate-700">Suggested Alternatives:</p>
                  <ul className="mt-1 list-disc pl-4 text-slate-600">
                    {alert.suggestedAlternatives.map((alt) => (
                      <li key={alt}>{alt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {alert.suggestedTimeSlots.length > 0 && (
                <div className="mb-3 text-xs">
                  <p className="font-semibold text-slate-700">Alternative Time Slots:</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {alert.suggestedTimeSlots.map((slot) => (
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

              {alert.status !== 'RESOLVED' && (
                <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      updateShortageStatus(alert.id, 'ALTERNATIVE_SUGGESTED');
                      toast.info('Status updated', 'Marked alternative suggested (sample).');
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Suggest Alternative
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateShortageStatus(alert.id, 'RESOLVED');
                      toast.success('Shortage resolved', `${alert.id} marked resolved (sample).`);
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
    </div>
  );
}
