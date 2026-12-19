import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, AlertTriangle, CalendarCheck, Info, UsersRound } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { bookingService, equipmentService, farmerService } from '@/services';
import type {
  AgriculturalField,
  ApiError,
  BackendEquipmentResponse,
  BookingType,
  Equipment,
  EquipmentAvailabilityResponse,
  EquipmentCategory,
} from '@/types';
import { formatCurrency } from '@/utils/format';
import { isFutureOrTodayDate, isPositiveNumber, type ValidationErrors } from '@/utils/validation';

function toMinutes(time24: string): number {
  const parts = time24.split(':');
  return Number(parts[0] ?? 0) * 60 + Number(parts[1] ?? 0);
}

function mapEquipmentItem(item: BackendEquipmentResponse): Equipment {
  return {
    id: item.id,
    ownerId: item.ownerBusinessId,
    ownerName: item.ownerBusinessName,
    ownerBusinessName: item.ownerBusinessName,
    name: item.name,
    category: (item.categoryDisplayName || 'Other') as EquipmentCategory,
    model: item.model,
    description: item.description ?? '',
    rentalPricePerHour: Number(item.rentalPricePerHour ?? item.rentalPrice ?? 0),
    rentalPricePerAcre:
      item.rentalPricePerAcre !== null && item.rentalPricePerAcre !== undefined
        ? Number(item.rentalPricePerAcre)
        : undefined,
    location: item.location,
    quantityTotal: item.quantityTotal,
    quantityAvailable: item.quantityAvailable,
    availability: item.availability,
    maintenanceStatus: item.maintenanceStatus,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function computeUtcWindow(
  dateStr: string,
  time24: string,
  durationHours: number
): { startDateTime: string; endDateTime: string } | null {
  if (!dateStr || !time24 || !Number.isFinite(durationHours) || durationHours <= 0) {
    return null;
  }
  const start = new Date(`${dateStr}T${time24}:00`);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + durationHours * 3600 * 1000);
  return {
    startDateTime: start.toISOString(),
    endDateTime: end.toISOString(),
  };
}

export function BookingFormPage() {
  const { user } = useAuth();
  const { equipment, fields, bookings, createBooking, createGroupBooking, isPreviewMode } =
    useAppData();
  const { toast } = useToastContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialEqIdParam = searchParams.get('equipmentId') ?? '';

  const [liveEquipment, setLiveEquipment] = useState<Equipment[]>([]);
  const [liveFields, setLiveFields] = useState<AgriculturalField[]>([]);
  const [loadingInit, setLoadingInit] = useState(!isPreviewMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [availabilityCheck, setAvailabilityCheck] =
    useState<EquipmentAvailabilityResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [equipmentId, setEquipmentId] = useState(initialEqIdParam || (isPreviewMode ? equipment[0]?.id ?? '' : ''));
  const [bookingType, setBookingType] = useState<BookingType>('INDIVIDUAL');
  const [groupName, setGroupName] = useState('');
  const [fieldId, setFieldId] = useState('CUSTOM');
  const [customLocation, setCustomLocation] = useState('');
  const [scheduledDate, setScheduledDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400_000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [startTime, setStartTime] = useState('08:00');
  const [durationHours, setDurationHours] = useState('4');
  const [landAreaAcres, setLandAreaAcres] = useState('4');
  const [instructions, setInstructions] = useState('');
  const [errors, setErrors] = useState<
    ValidationErrors<
      'equipmentId' | 'fieldLocation' | 'scheduledDate' | 'durationHours' | 'landAreaAcres' | 'groupName'
    >
  >({});

  useEffect(() => {
    if (isPreviewMode) {
      const previewFields = fields.filter((f) => f.farmerId === user?.id);
      if (previewFields[0]) {
        setFieldId(previewFields[0].id);
        setLandAreaAcres(String(previewFields[0].areaAcres));
      }
      if (!equipmentId && equipment[0]) {
        setEquipmentId(equipment[0].id);
      }
      return;
    }

    let cancelled = false;
    setLoadingInit(true);
    setLoadError(null);

    Promise.all([
      equipmentService.getEquipment({ page: 0, size: 50 }),
      farmerService.getFields(),
    ])
      .then(([eqRes, fieldsRes]) => {
        if (cancelled) return;
        const mappedEq = eqRes.data.items.map(mapEquipmentItem);
        const mappedFields: AgriculturalField[] = fieldsRes.data.map((f) => ({
          id: f.id,
          farmerId: f.farmerId,
          name: f.fieldName,
          village: f.village,
          district: f.district,
          areaAcres: Number(f.landArea),
          soilType: f.soilType ?? undefined,
          cropType: f.cropType ?? undefined,
          landmark: f.landmark ?? undefined,
          notes: f.notes ?? undefined,
        }));
        setLiveEquipment(mappedEq);
        setLiveFields(mappedFields);
        if (!initialEqIdParam && mappedEq[0]) {
          setEquipmentId(mappedEq[0].id);
        }
        if (mappedFields[0]) {
          setFieldId(mappedFields[0].id);
          setLandAreaAcres(String(mappedFields[0].areaAcres));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const apiErr = err as ApiError;
        setLoadError(apiErr.message || 'Unable to load equipment and fields.');
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isPreviewMode, user?.id]);

  const availableEquipmentList = isPreviewMode ? equipment : liveEquipment;
  const myFields = useMemo(
    () => (isPreviewMode ? fields.filter((f) => f.farmerId === user?.id) : liveFields),
    [isPreviewMode, fields, liveFields, user?.id]
  );

  const selectedEquipment = availableEquipmentList.find((eq) => eq.id === equipmentId);
  const selectedField = myFields.find((f) => f.id === fieldId);

  const numericDuration = Number(durationHours);
  const estimatedCost =
    selectedEquipment && Number.isFinite(numericDuration) && numericDuration > 0
      ? Math.round(selectedEquipment.rentalPricePerHour * numericDuration)
      : 0;

  useEffect(() => {
    if (isPreviewMode || !equipmentId) {
      setAvailabilityCheck(null);
      return;
    }
    const window = computeUtcWindow(scheduledDate, startTime, Number(durationHours));
    let cancelled = false;
    equipmentService
      .checkAvailability(
        equipmentId,
        window ? { startDateTime: window.startDateTime, endDateTime: window.endDateTime } : undefined
      )
      .then((res) => {
        if (!cancelled) setAvailabilityCheck(res.data);
      })
      .catch(() => {
        if (!cancelled) setAvailabilityCheck(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isPreviewMode, equipmentId, scheduledDate, startTime, durationHours]);

  const isEquipmentShortage = isPreviewMode
    ? Boolean(selectedEquipment) &&
      (selectedEquipment?.availability !== 'AVAILABLE' ||
        (selectedEquipment?.quantityAvailable ?? 0) === 0)
    : availabilityCheck
      ? !availabilityCheck.bookable || availabilityCheck.availableUnits === 0
      : Boolean(selectedEquipment) &&
        (selectedEquipment?.availability !== 'AVAILABLE' ||
          (selectedEquipment?.quantityAvailable ?? 0) === 0);

  const potentialConflict = useMemo(() => {
    if (!isPreviewMode || !selectedEquipment || !scheduledDate || !startTime || !isPositiveNumber(durationHours)) {
      return null;
    }
    const startMin = toMinutes(startTime);
    const endMin = startMin + Number(durationHours) * 60;
    return bookings.find((existing) => {
      if (
        existing.equipmentId !== selectedEquipment.id ||
        existing.scheduledDate !== scheduledDate ||
        ['REJECTED', 'CANCELLED', 'COMPLETED', 'VERIFIED'].includes(existing.status)
      ) {
        return false;
      }
      const exStart = toMinutes(existing.startTime);
      const exEnd = exStart + existing.durationHours * 60;
      return startMin < exEnd && exStart < endMin;
    });
  }, [isPreviewMode, selectedEquipment, scheduledDate, startTime, durationHours, bookings]);

  if (!user) return null;

  if (!isPreviewMode && loadingInit) {
    return <LoadingSpinner label="Loading booking form..." />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    const next: typeof errors = {};
    if (!selectedEquipment) next.equipmentId = 'Please select equipment.';
    if (bookingType === 'GROUP' && !groupName.trim()) {
      next.groupName = 'Enter a name for this group booking.';
    }
    if (fieldId === 'CUSTOM' && !customLocation.trim()) {
      next.fieldLocation = 'Enter the field location landmark.';
    }
    if (!isFutureOrTodayDate(scheduledDate)) {
      next.scheduledDate = 'Select today or a future date.';
    }
    if (!isPositiveNumber(durationHours)) {
      next.durationHours = 'Duration must be greater than 0 hours.';
    }
    if (!isPositiveNumber(landAreaAcres)) {
      next.landAreaAcres = 'Land area must be greater than 0 acres.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0 || !selectedEquipment) return;

    if (!isPreviewMode) {
      const window = computeUtcWindow(scheduledDate, startTime, Number(durationHours));
      if (!window) {
        setErrors({ scheduledDate: 'Invalid schedule date or time.' });
        return;
      }

      setSubmitting(true);
      try {
        if (bookingType === 'GROUP') {
          const createdGroup = await bookingService.createGroupBooking({
            groupName: groupName.trim(),
            equipmentId: selectedEquipment.id,
            leaderFieldId: selectedField?.id,
            leaderLandArea: Number(landAreaAcres),
            leaderVillage: selectedField?.village ?? (user.village || customLocation.trim() || undefined),
            leaderDistrict: selectedField?.district ?? (user.district || undefined),
            scheduledStartDateTime: window.startDateTime,
            scheduledEndDateTime: window.endDateTime,
            notes: instructions.trim() || undefined,
          });
          toast.success(
            `Group booking ${createdGroup.data.groupReference} created`,
            'Add participating farmers to calculate exact proportional cost shares.'
          );
          navigate('/farmer/groups');
          return;
        }

        const resolvedLocation =
          fieldId !== 'CUSTOM' && selectedField
            ? `${selectedField.name} — ${selectedField.village}${selectedField.landmark ? ` (${selectedField.landmark})` : ''}`
            : customLocation.trim();

        const created = await bookingService.createBooking({
          equipmentId: selectedEquipment.id,
          fieldId: selectedField?.id,
          fieldLocation: resolvedLocation,
          startDateTime: window.startDateTime,
          endDateTime: window.endDateTime,
          landArea: Number(landAreaAcres),
          areaUnit: 'ACRE',
          instructions: instructions.trim() || undefined,
        });

        toast.success(
          `Booking ${created.data.bookingReference} submitted`,
          created.data.shortageAlertRecorded
            ? 'Submitted as PENDING. No unit is currently free; a shortage alert was recorded for the Owner.'
            : created.message
        );
        navigate(`/farmer/bookings/${created.data.id}`);
      } catch (err) {
        const apiErr = err as ApiError;
        setSubmitError(apiErr.message || 'Unable to submit booking request.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const resolvedFieldName =
      fieldId !== 'CUSTOM' && selectedField ? selectedField.name : 'Custom Field';
    const resolvedLocation =
      fieldId !== 'CUSTOM' && selectedField
        ? `${selectedField.village}${selectedField.landmark ? ` — ${selectedField.landmark}` : ''}`
        : customLocation.trim();

    let groupBookingId: string | undefined;
    if (bookingType === 'GROUP') {
      const grp = createGroupBooking({
        groupName: groupName.trim(),
        organizerFarmerId: user.id,
        organizerFarmerName: user.fullName,
        equipmentId: selectedEquipment.id,
        equipmentName: selectedEquipment.name,
        ownerId: selectedEquipment.ownerId,
        scheduledDate,
        totalAreaAcres: Number(landAreaAcres),
        estimatedTotalCost: estimatedCost,
        status: 'REQUESTED',
        participants: [
          {
            id: `GP-${Date.now()}`,
            farmerName: user.fullName,
            phone: user.phone,
            village: user.village ?? 'Sample Village',
            landAreaAcres: Number(landAreaAcres),
            confirmed: true,
          },
        ],
        notes: instructions.trim() || undefined,
      });
      groupBookingId = grp.id;
    }

    const created = createBooking({
      bookingType,
      groupBookingId,
      farmerId: user.id,
      farmerName: user.fullName,
      farmerPhone: user.phone,
      ownerId: selectedEquipment.ownerId,
      ownerBusinessName: selectedEquipment.ownerBusinessName,
      equipmentId: selectedEquipment.id,
      equipmentName: selectedEquipment.name,
      equipmentCategory: selectedEquipment.category,
      fieldId: selectedField?.id,
      fieldName: resolvedFieldName,
      fieldLocation: resolvedLocation,
      scheduledDate,
      startTime,
      durationHours: Number(durationHours),
      landAreaAcres: Number(landAreaAcres),
      instructions: instructions.trim() || undefined,
      estimatedCost,
    });

    toast.success(
      `Booking request ${created.id} submitted`,
      potentialConflict
        ? 'Note: A potential date/time overlap was flagged for the Owner (sample).'
        : 'Sample booking request created with status Pending.'
    );
    navigate(`/farmer/bookings/${created.id}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Book Agricultural Equipment"
        description="Submit an individual or group booking request with estimated pricing."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Booking" showDot={false} />
          ) : undefined
        }
        actions={
          <Link to="/farmer/equipment" className="btn-secondary">
            Browse Marketplace
          </Link>
        }
      />

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard title="Booking Details" className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <FormSelect
              label="Select Equipment"
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
              error={errors.equipmentId}
              required
              options={availableEquipmentList.map((eq) => ({
                value: eq.id,
                label: `${eq.name} — ${formatCurrency(eq.rentalPricePerHour)}/hr (${eq.availability})`,
              }))}
            />

            {isEquipmentShortage && selectedEquipment && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Availability Notice / Possible Shortage</p>
                  <p className="mt-0.5">
                    {availabilityCheck
                      ? `${availabilityCheck.availableUnits} of ${availabilityCheck.totalUnits} units free for this window. ${availabilityCheck.note}`
                      : `${selectedEquipment.name} is currently marked ${selectedEquipment.availability}. Submitting will record a shortage alert if no unit is free.`}
                  </p>
                </div>
              </div>
            )}

            {potentialConflict && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Overlapping Booking Detected (Sample Check)</p>
                  <p className="mt-0.5">
                    Another booking ({potentialConflict.id}) is already scheduled on{' '}
                    <strong>{potentialConflict.scheduledDate}</strong> starting at{' '}
                    <strong>{potentialConflict.startTime}</strong> for {potentialConflict.durationHours} hrs.
                  </p>
                </div>
              </div>
            )}

            <div>
              <span className="label-base">Booking Type</span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setBookingType('INDIVIDUAL')}
                  className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-sm font-medium transition-colors ${
                    bookingType === 'INDIVIDUAL'
                      ? 'border-agri-700 bg-agri-50 text-agri-900 ring-1 ring-agri-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                  Individual
                </button>
                <button
                  type="button"
                  onClick={() => setBookingType('GROUP')}
                  className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-sm font-medium transition-colors ${
                    bookingType === 'GROUP'
                      ? 'border-agri-700 bg-agri-50 text-agri-900 ring-1 ring-agri-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <UsersRound className="h-4 w-4" aria-hidden="true" />
                  Group Booking
                </button>
              </div>
            </div>

            {bookingType === 'GROUP' && (
              <FormInput
                label="Group Name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Kheda Harvest Collective"
                error={errors.groupName}
                helperText="You can add participating farmers on the Group Bookings page after submitting."
                required
              />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormSelect
                label="Agricultural Field"
                value={fieldId}
                onChange={(e) => {
                  const val = e.target.value;
                  setFieldId(val);
                  const found = myFields.find((f) => f.id === val);
                  if (found) setLandAreaAcres(String(found.areaAcres));
                }}
                options={[
                  ...myFields.map((f) => ({
                    value: f.id,
                    label: `${f.name} (${f.areaAcres} ac — ${f.village})`,
                  })),
                  { value: 'CUSTOM', label: 'Enter custom location text...' },
                ]}
              />

              {fieldId === 'CUSTOM' && (
                <FormInput
                  label="Custom Field Location"
                  value={customLocation}
                  onChange={(e) => setCustomLocation(e.target.value)}
                  placeholder="Village & landmark (no GPS needed)"
                  error={errors.fieldLocation}
                  required
                />
              )}

              <FormInput
                label="Scheduled Date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                error={errors.scheduledDate}
                required
              />
              <FormInput
                label="Preferred Start Time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
              <FormInput
                label="Duration (hours)"
                type="number"
                min="1"
                step="0.5"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                error={errors.durationHours}
                required
              />
              <FormInput
                label="Land Area (acres)"
                type="number"
                min="0.5"
                step="0.5"
                value={landAreaAcres}
                onChange={(e) => setLandAreaAcres(e.target.value)}
                error={errors.landAreaAcres}
                required
              />
            </div>

            <FormTextarea
              label="Special Instructions (optional)"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Field access notes, crop condition, preferred timing..."
            />

            <div className="flex justify-end gap-2 pt-2">
              <Link to="/farmer/equipment" className="btn-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Submitting...' : 'Submit Booking Request'}
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard title="Estimated Cost Summary" description="Preliminary calculation">
          <div className="space-y-4 text-sm">
            {selectedEquipment ? (
              <>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="font-semibold text-slate-900">{selectedEquipment.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedEquipment.ownerBusinessName}
                  </p>
                  <div className="mt-2">
                    <StatusBadge status={selectedEquipment.availability} />
                  </div>
                </div>
                <dl className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Hourly Rate</dt>
                    <dd className="font-medium text-slate-900">
                      {formatCurrency(selectedEquipment.rentalPricePerHour)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Duration</dt>
                    <dd className="font-medium text-slate-900">
                      {isPositiveNumber(durationHours) ? `${durationHours} hrs` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Booking Type</dt>
                    <dd className="font-medium text-slate-900">{bookingType}</dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                    <dt className="font-semibold text-slate-900">Estimated Total</dt>
                    <dd className="font-bold text-agri-800">{formatCurrency(estimatedCost)}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="text-xs text-slate-500">Select equipment to see cost estimate.</p>
            )}

            <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-[11px] text-sky-900">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />
              <p>
                All new bookings start as <strong>PENDING</strong> until approved by the Owner.
                Final billing reflects actual completed work.
              </p>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
