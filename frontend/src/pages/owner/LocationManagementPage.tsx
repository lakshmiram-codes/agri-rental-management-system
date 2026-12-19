import { Info, MapPin, Tractor } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { formatDate } from '@/utils/format';

export function LocationManagementPage() {
  const { user } = useAuth();
  const { equipment, bookings, isPreviewMode } = useAppData();

  if (!user) return null;

  // Strict business isolation — text-based locations only, zero invented GPS coordinates
  const myEquipment = equipment.filter((e) => e.ownerId === user.id);
  const myBookings = bookings.filter((b) => b.ownerId === user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Location Management"
        description="Text-based equipment service zones and farmer field landmarks for your business."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="No GPS Data" showDot={false} /> : undefined}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-card">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
        <p>
          <strong>Map-ready placeholder:</strong> This module intentionally uses descriptive service
          areas and village landmarks only. No real GPS coordinates, live vehicle tracking, or map
          provider SDK is connected yet.
        </p>
      </div>

      {/* Map Placeholder Panel */}
      <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-agri-200 bg-agri-50/50 p-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-agri-700 shadow-sm ring-1 ring-agri-200">
          <MapPin className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">Map Integration Placeholder</h3>
        <p className="mt-1 max-w-md text-xs text-slate-600">
          Ready for a future map provider once verified service-zone coordinates are supplied by
          the Spring Boot backend.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard title="Equipment Service Zones" description={`${myEquipment.length} fleet unit(s)`}>
          {myEquipment.length === 0 ? (
            <EmptyState title="No equipment locations yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {myEquipment.map((eq) => (
                <li key={eq.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <Tractor className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                      {eq.name}
                    </p>
                    <p className="mt-0.5 text-slate-500">{eq.location}</p>
                  </div>
                  <StatusBadge status={eq.availability} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Booked Field Landmarks" description={`${myBookings.length} booking(s)`}>
          {myBookings.length === 0 ? (
            <EmptyState title="No booking field locations yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {myBookings.map((bk) => (
                <li key={bk.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <MapPin className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                      {bk.fieldName} ({bk.id})
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {bk.fieldLocation} · {bk.farmerName} · {formatDate(bk.scheduledDate)}
                    </p>
                  </div>
                  <StatusBadge status={bk.status} showDot={false} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
