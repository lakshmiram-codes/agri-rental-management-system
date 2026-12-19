import { ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { formatDate } from '@/utils/format';

export function MachineShortagePage() {
  const { user } = useAuth();
  const { shortages, equipment, bookings, updateShortageStatus, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  if (!user) return null;

  // Strict business isolation
  const myShortages = shortages.filter((s) => s.ownerId === user.id);
  const unavailableEquipment = equipment.filter(
    (eq) => eq.ownerId === user.id && (eq.availability !== 'AVAILABLE' || eq.quantityAvailable === 0)
  );
  const myActiveBookings = bookings.filter(
    (bk) => bk.ownerId === user.id && ['PENDING', 'APPROVED', 'SCHEDULED'].includes(bk.status)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machine Shortage Management"
        description="Track unavailable equipment, affected bookings, waitlists, and alternate slot suggestions."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Alerts" showDot={false} /> : undefined}
      />

      {/* Unavailable fleet snapshot derived from live local preview state */}
      <SectionCard
        title="Currently Unavailable Fleet Units"
        description="Derived directly from your equipment availability statuses."
      >
        {unavailableEquipment.length === 0 ? (
          <p className="text-sm text-slate-500">All machines in your sample fleet are marked available.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {unavailableEquipment.map((eq) => {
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
                    Free qty: <strong>{eq.quantityAvailable} / {eq.quantityTotal}</strong> · Condition:{' '}
                    <strong>{eq.maintenanceStatus}</strong>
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
        )}
      </SectionCard>

      {/* Shortage Alerts & Waitlists */}
      {myShortages.length === 0 ? (
        <EmptyState
          title="No active shortage alerts"
          description="Shortage alerts and waitlist requests for your fleet will appear here."
          icon={<ShieldAlert className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {myShortages.map((alert) => (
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
