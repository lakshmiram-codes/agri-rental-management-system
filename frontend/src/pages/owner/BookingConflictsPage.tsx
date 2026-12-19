import { CalendarClock, Info } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { formatDate } from '@/utils/format';

export function BookingConflictsPage() {
  const { user } = useAuth();
  const { conflicts, updateConflictStatus, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  if (!user) return null;

  // Strict business isolation
  const myConflicts = conflicts.filter((c) => c.ownerId === user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking Conflict Management"
        description="Review overlapping booking requests on the same equipment and date."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Detection" showDot={false} /> : undefined}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        <p>
          Frontend overlap detection prevents accidental double-approval in local preview mode.
          <strong> The Spring Boot backend must enforce booking conflict checks transactionally.</strong>
        </p>
      </div>

      {myConflicts.length === 0 ? (
        <EmptyState
          title="No overlapping bookings detected"
          description="Overlapping booking requests on the same equipment and date will appear here."
          icon={<CalendarClock className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-4">
          {myConflicts.map((conflict) => (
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
    </div>
  );
}
