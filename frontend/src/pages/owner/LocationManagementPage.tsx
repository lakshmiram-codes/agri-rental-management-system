import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Info, MapPin, Plus, RefreshCw, Tractor, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { bookingService, equipmentService, ownerService } from '@/services';
import type {
  ApiError,
  BackendBookingResponse,
  BackendEquipmentResponse,
  BusinessLocationResponse,
  OwnerBusinessResponse,
} from '@/types';
import { formatDate } from '@/utils/format';

export function LocationManagementPage() {
  const { user } = useAuth();
  const { equipment, bookings, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [business, setBusiness] = useState<OwnerBusinessResponse | null>(null);
  const [locations, setLocations] = useState<BusinessLocationResponse[]>([]);
  const [liveEquipment, setLiveEquipment] = useState<BackendEquipmentResponse[]>([]);
  const [liveBookings, setLiveBookings] = useState<BackendBookingResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [locName, setLocName] = useState('');
  const [locVillage, setLocVillage] = useState('');
  const [locDistrict, setLocDistrict] = useState('');
  const [locState, setLocState] = useState('');
  const [locDesc, setLocDesc] = useState('');
  const [savingLoc, setSavingLoc] = useState(false);

  const [bizName, setBizName] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizArea, setBizArea] = useState('');
  const [bizGst, setBizGst] = useState('');
  const [savingBiz, setSavingBiz] = useState(false);

  const loadLiveLocations = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [bizRes, locRes, eqRes, bkRes] = await Promise.all([
        ownerService.getBusiness(),
        ownerService.getLocations(),
        equipmentService.getOwnerEquipment(),
        bookingService.getOwnerBookings({ page: 0, size: 20 }),
      ]);
      setBusiness(bizRes.data);
      setBizName(bizRes.data.businessName);
      setBizAddress(bizRes.data.businessAddress);
      setBizArea(bizRes.data.serviceArea);
      setBizGst(bizRes.data.gstOrRegNumber ?? '');
      setLocations(locRes.data);
      setLiveEquipment(eqRes.data);
      setLiveBookings(bkRes.data.items);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load business locations.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveLocations();
    }
  }, [isPreviewMode, user, loadLiveLocations]);

  if (!user) return null;

  const myPreviewEquipment = equipment.filter((e) => e.ownerId === user.id);
  const myPreviewBookings = bookings.filter((b) => b.ownerId === user.id);

  const handleSaveBusiness = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bizName.trim() || !bizAddress.trim() || !bizArea.trim()) {
      toast.warning('Business name, address, and service area are required.');
      return;
    }
    setSavingBiz(true);
    try {
      const res = await ownerService.updateBusiness({
        businessName: bizName.trim(),
        businessAddress: bizAddress.trim(),
        serviceArea: bizArea.trim(),
        gstOrRegNumber: bizGst.trim() || undefined,
      });
      setBusiness(res.data);
      toast.success('Business details updated', res.data.businessName);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Unable to update business', apiErr.message);
    } finally {
      setSavingBiz(false);
    }
  };

  const handleAddLocation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!locName.trim() || !locVillage.trim() || !locDistrict.trim() || !locState.trim()) {
      toast.warning('Location name, village, district, and state are required.');
      return;
    }
    setSavingLoc(true);
    try {
      const res = await ownerService.addLocation({
        locationName: locName.trim(),
        village: locVillage.trim(),
        district: locDistrict.trim(),
        state: locState.trim(),
        addressDescription: locDesc.trim() || undefined,
      });
      setLocations((prev) => [res.data, ...prev]);
      toast.success('Service location added', res.data.locationName);
      setAddOpen(false);
      setLocName('');
      setLocVillage('');
      setLocDistrict('');
      setLocState('');
      setLocDesc('');
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Unable to add location', apiErr.message);
    } finally {
      setSavingLoc(false);
    }
  };

  const handleDeleteLocation = async (id: string) => {
    try {
      await ownerService.deleteLocation(id);
      setLocations((prev) => prev.filter((l) => l.id !== id));
      toast.info('Location deactivated');
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Cannot remove location', apiErr.message);
    }
  };

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading business & locations..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business & Location Management"
        description="Text-based equipment service zones, yard locations, and farmer field landmarks (gpsConfigured: false)."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="No GPS Data" showDot={false} />
          ) : (
            <StatusBadge status="INFO" label="Text-Only Locations" showDot={false} />
          )
        }
        actions={
          !isPreviewMode ? (
            <button type="button" onClick={() => setAddOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Service Location
            </button>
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
            onClick={() => void loadLiveLocations()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-card">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
        <p>
          <strong>Location Mode: TEXT_ONLY (GPS not configured).</strong> This module uses
          descriptive service areas and village landmarks only. No GPS coordinates or maps SDK are
          configured.
        </p>
      </div>

      {!isPreviewMode && business && (
        <SectionCard
          title="Rental Business Profile"
          description={`Approval Status: ${business.approvalStatus}`}
        >
          <form onSubmit={handleSaveBusiness} className="space-y-3" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormInput
                label="Business Name"
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
                required
              />
              <FormInput
                label="Service Area"
                value={bizArea}
                onChange={(e) => setBizArea(e.target.value)}
                required
              />
              <FormInput
                label="Business Address"
                value={bizAddress}
                onChange={(e) => setBizAddress(e.target.value)}
                required
              />
              <FormInput
                label="GST / Registration Number (optional)"
                value={bizGst}
                onChange={(e) => setBizGst(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={savingBiz} className="btn-primary">
                {savingBiz ? 'Saving...' : 'Save Business Profile'}
              </button>
            </div>
          </form>
        </SectionCard>
      )}

      {!isPreviewMode && (
        <SectionCard
          title="Configured Service Locations"
          description={`${locations.length} active text-based yard/hub location(s)`}
        >
          {locations.length === 0 ? (
            <EmptyState
              title="No service locations configured"
              description="Add your rental yards or village service hubs."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {locations.map((loc) => (
                <li key={loc.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {loc.locationName}{' '}
                      {loc.primary && (
                        <span className="ml-1 rounded bg-agri-50 px-1.5 py-0.5 text-[10px] font-semibold text-agri-700">
                          Primary
                        </span>
                      )}
                    </p>
                    <p className="text-slate-600">
                      {loc.village}, {loc.district}, {loc.state}
                      {loc.addressDescription ? ` — ${loc.addressDescription}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteLocation(loc.id)}
                    className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
                    aria-label={`Deactivate ${loc.locationName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      )}

      {/* Map Placeholder Panel */}
      <div className="flex min-h-[160px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-agri-200 bg-agri-50/50 p-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-agri-700 shadow-sm ring-1 ring-agri-200">
          <MapPin className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">Map / GPS Not Configured</h3>
        <p className="mt-1 max-w-md text-xs text-slate-600">
          Backend runs in TEXT_ONLY location mode (`gpsConfigured: false`). Use text service zones
          and landmarks above.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          title="Equipment Service Zones"
          description={`${isPreviewMode ? myPreviewEquipment.length : liveEquipment.length} fleet unit(s)`}
        >
          {(isPreviewMode ? myPreviewEquipment : liveEquipment).length === 0 ? (
            <EmptyState title="No equipment locations yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {(isPreviewMode ? myPreviewEquipment : liveEquipment).map((eq) => (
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

        <SectionCard
          title="Booked Field Landmarks"
          description={`${isPreviewMode ? myPreviewBookings.length : liveBookings.length} booking(s)`}
        >
          {(isPreviewMode ? myPreviewBookings : liveBookings).length === 0 ? (
            <EmptyState title="No booking field locations yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {isPreviewMode
                ? myPreviewBookings.map((bk) => (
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
                  ))
                : liveBookings.map((bk) => (
                    <li key={bk.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <MapPin className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                          {bk.bookingReference}
                        </p>
                        <p className="mt-0.5 text-slate-500">
                          {bk.fieldLocation} · {bk.farmerName} · {formatDate(bk.startDateTime)}
                        </p>
                      </div>
                      <StatusBadge status={bk.status} showDot={false} />
                    </li>
                  ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Service Location"
        description="Text-based location only (no GPS coordinates)."
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingLoc}
              form="add-location-form"
              className="btn-primary"
            >
              {savingLoc ? 'Saving...' : 'Save Location'}
            </button>
          </>
        }
      >
        <form id="add-location-form" onSubmit={handleAddLocation} className="space-y-3" noValidate>
          <FormInput
            label="Location / Hub Name"
            value={locName}
            onChange={(e) => setLocName(e.target.value)}
            placeholder="e.g. Anand Main Yard"
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormInput
              label="Village / Town"
              value={locVillage}
              onChange={(e) => setLocVillage(e.target.value)}
              required
            />
            <FormInput
              label="District"
              value={locDistrict}
              onChange={(e) => setLocDistrict(e.target.value)}
              required
            />
            <FormInput
              label="State"
              value={locState}
              onChange={(e) => setLocState(e.target.value)}
              required
            />
          </div>
          <FormTextarea
            label="Address Description (optional)"
            value={locDesc}
            onChange={(e) => setLocDesc(e.target.value)}
            placeholder="Road, landmark, or coverage notes"
          />
        </form>
      </Modal>
    </div>
  );
}
