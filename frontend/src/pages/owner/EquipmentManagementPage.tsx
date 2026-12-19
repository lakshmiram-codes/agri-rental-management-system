import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, Edit2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { equipmentService } from '@/services';
import {
  EQUIPMENT_CATEGORY_DISPLAY,
  type ApiError,
  type BackendEquipmentResponse,
  type Equipment,
  type EquipmentAvailability,
  type EquipmentCategory,
  type EquipmentCategoryCode,
  type MaintenanceCondition,
  type PricingUnit,
} from '@/types';
import { EQUIPMENT_CATEGORIES } from '@/utils/constants';
import { formatCurrency } from '@/utils/format';
import { isPositiveNumber, type ValidationErrors } from '@/utils/validation';

interface EquipmentDraft {
  name: string;
  category: string;
  model: string;
  description: string;
  pricingUnit: PricingUnit;
  rentalPricePerHour: string;
  rentalPricePerAcre: string;
  location: string;
  quantityTotal: string;
  availability: EquipmentAvailability;
  maintenanceStatus: MaintenanceCondition;
  horsepower: string;
  fuelType: string;
  imageLabel: string;
}

function getEmptyDraft(isPreviewMode: boolean): EquipmentDraft {
  return {
    name: '',
    category: isPreviewMode ? 'Tractor' : 'TRACTOR',
    model: '',
    description: '',
    pricingUnit: 'PER_HOUR',
    rentalPricePerHour: '',
    rentalPricePerAcre: '',
    location: '',
    quantityTotal: '1',
    availability: 'AVAILABLE',
    maintenanceStatus: 'GOOD',
    horsepower: '',
    fuelType: 'Diesel',
    imageLabel: '',
  };
}

interface EquipmentRow {
  id: string;
  name: string;
  categoryLabel: string;
  categoryCode?: EquipmentCategoryCode;
  model: string;
  description: string;
  pricingUnit?: PricingUnit;
  rentalPricePerHour: number;
  rentalPricePerAcre?: number;
  location: string;
  quantityTotal: number;
  quantityAvailable: number;
  availability: EquipmentAvailability;
  maintenanceStatus: MaintenanceCondition;
  horsepower?: string;
  fuelType?: string;
  imageUrl?: string;
}

function mapPreviewRow(eq: Equipment): EquipmentRow {
  return {
    id: eq.id,
    name: eq.name,
    categoryLabel: eq.category,
    model: eq.model,
    description: eq.description,
    rentalPricePerHour: eq.rentalPricePerHour,
    rentalPricePerAcre: eq.rentalPricePerAcre,
    location: eq.location,
    quantityTotal: eq.quantityTotal,
    quantityAvailable: eq.quantityAvailable,
    availability: eq.availability,
    maintenanceStatus: eq.maintenanceStatus,
    horsepower: eq.horsepower,
    fuelType: eq.fuelType,
    imageUrl: eq.imageUrl,
  };
}

function mapBackendRow(eq: BackendEquipmentResponse): EquipmentRow {
  return {
    id: eq.id,
    name: eq.name,
    categoryLabel: eq.categoryDisplayName || EQUIPMENT_CATEGORY_DISPLAY[eq.category],
    categoryCode: eq.category,
    model: eq.model,
    description: eq.description ?? '',
    pricingUnit: eq.pricingUnit,
    rentalPricePerHour: Number(eq.rentalPricePerHour ?? eq.rentalPrice ?? 0),
    rentalPricePerAcre:
      eq.rentalPricePerAcre !== null && eq.rentalPricePerAcre !== undefined
        ? Number(eq.rentalPricePerAcre)
        : undefined,
    location: eq.location,
    quantityTotal: eq.quantityTotal,
    quantityAvailable: eq.quantityAvailable,
    availability: eq.availability,
    maintenanceStatus: eq.maintenanceStatus,
    horsepower: eq.horsepower ?? undefined,
    fuelType: eq.fuelType ?? undefined,
    imageUrl: eq.imageUrl ?? undefined,
  };
}

export function EquipmentManagementPage() {
  const { user } = useAuth();
  const { equipment, owners, addEquipment, updateEquipment, deleteEquipment, isPreviewMode } =
    useAppData();
  const { toast } = useToastContext();

  const [liveEquipment, setLiveEquipment] = useState<BackendEquipmentResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EquipmentRow | null>(null);
  const [draft, setDraft] = useState<EquipmentDraft>(() => getEmptyDraft(isPreviewMode));
  const [errors, setErrors] = useState<
    ValidationErrors<'name' | 'model' | 'rentalPricePerHour' | 'location' | 'quantityTotal'>
  >({});
  const [toDelete, setToDelete] = useState<EquipmentRow | null>(null);

  const loadLiveEquipment = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await equipmentService.getOwnerEquipment();
      setLiveEquipment(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load owner equipment.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveEquipment();
    }
  }, [isPreviewMode, user, loadLiveEquipment]);

  const myEquipment = useMemo<EquipmentRow[]>(() => {
    if (isPreviewMode) {
      return equipment.filter((eq) => eq.ownerId === user?.id).map(mapPreviewRow);
    }
    return liveEquipment.map(mapBackendRow);
  }, [isPreviewMode, equipment, liveEquipment, user?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myEquipment.filter((eq) => {
      if (
        q &&
        !`${eq.name} ${eq.categoryLabel} ${eq.model} ${eq.location}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (availabilityFilter !== 'ALL' && eq.availability !== availabilityFilter) return false;
      return true;
    });
  }, [myEquipment, search, availabilityFilter]);

  if (!user) return null;

  const ownerRecord = owners.find((o) => o.id === user.id);

  const openAdd = () => {
    setEditing(null);
    setDraft(getEmptyDraft(isPreviewMode));
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: EquipmentRow) => {
    setEditing(item);
    setDraft({
      name: item.name,
      category: isPreviewMode ? item.categoryLabel : item.categoryCode ?? 'TRACTOR',
      model: item.model,
      description: item.description,
      pricingUnit: item.pricingUnit ?? 'PER_HOUR',
      rentalPricePerHour: String(item.rentalPricePerHour),
      rentalPricePerAcre: item.rentalPricePerAcre ? String(item.rentalPricePerAcre) : '',
      location: item.location,
      quantityTotal: String(item.quantityTotal),
      availability: item.availability,
      maintenanceStatus: item.maintenanceStatus,
      horsepower: item.horsepower ?? '',
      fuelType: item.fuelType ?? '',
      imageLabel: item.imageUrl ?? '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleImagePick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setDraft((prev) => ({ ...prev, imageLabel: file.name }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!draft.name.trim()) next.name = 'Equipment name is required.';
    if (!draft.model.trim()) next.model = 'Model is required.';
    if (!isPositiveNumber(draft.rentalPricePerHour)) {
      next.rentalPricePerHour = 'Enter base/hourly rate (> 0).';
    }
    if (!draft.location.trim()) next.location = 'Service zone/location is required.';
    if (!isPositiveNumber(draft.quantityTotal)) next.quantityTotal = 'Enter quantity (≥ 1).';

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const totalQty = Math.max(1, Math.round(Number(draft.quantityTotal)));

    if (!isPreviewMode) {
      const hourlyPrice = Number(draft.rentalPricePerHour);
      const acrePrice = draft.rentalPricePerAcre ? Number(draft.rentalPricePerAcre) : undefined;
      const basePrice =
        draft.pricingUnit === 'PER_ACRE' && acrePrice ? acrePrice : hourlyPrice;

      setSaving(true);
      try {
        const requestPayload = {
          name: draft.name.trim(),
          category: draft.category as EquipmentCategoryCode,
          model: draft.model.trim(),
          description: draft.description.trim() || undefined,
          rentalPrice: basePrice,
          pricingUnit: draft.pricingUnit,
          rentalPricePerHour: hourlyPrice,
          rentalPricePerAcre: acrePrice,
          location: draft.location.trim(),
          quantityTotal: totalQty,
          availability: draft.availability,
          maintenanceStatus: draft.maintenanceStatus,
          horsepower: draft.horsepower.trim() || undefined,
          fuelType: draft.fuelType.trim() || undefined,
          imageUrl: draft.imageLabel.trim() || undefined,
        };

        if (editing) {
          const res = await equipmentService.updateEquipment(editing.id, requestPayload);
          setLiveEquipment((prev) => prev.map((item) => (item.id === editing.id ? res.data : item)));
          toast.success('Equipment updated', `${res.data.name} saved.`);
        } else {
          const res = await equipmentService.createEquipment(requestPayload);
          setLiveEquipment((prev) => [res.data, ...prev]);
          toast.success('Equipment added', `${res.data.name} added to your fleet.`);
        }
        setModalOpen(false);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to save equipment', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    const payload = {
      name: draft.name.trim(),
      category: draft.category as EquipmentCategory,
      model: draft.model.trim(),
      description: draft.description.trim() || 'Agricultural rental machine (sample listing).',
      rentalPricePerHour: Number(draft.rentalPricePerHour),
      rentalPricePerAcre: draft.rentalPricePerAcre ? Number(draft.rentalPricePerAcre) : undefined,
      location: draft.location.trim(),
      quantityTotal: totalQty,
      quantityAvailable: draft.availability === 'AVAILABLE' ? totalQty : 0,
      availability: draft.availability,
      maintenanceStatus: draft.maintenanceStatus,
      horsepower: draft.horsepower.trim() || undefined,
      fuelType: draft.fuelType.trim() || undefined,
      imageUrl: draft.imageLabel.trim() || undefined,
    };

    if (editing) {
      updateEquipment(editing.id, payload);
      toast.success('Equipment updated', `${payload.name} saved in local preview state.`);
    } else {
      addEquipment({
        ...payload,
        ownerId: user.id,
        ownerName: user.fullName,
        ownerBusinessName: ownerRecord?.businessName ?? `${user.fullName} Rentals`,
      });
      toast.success('Equipment added', `${payload.name} added to your sample fleet.`);
    }
    setModalOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    if (!isPreviewMode) {
      try {
        await equipmentService.deleteEquipment(toDelete.id);
        setLiveEquipment((prev) => prev.filter((item) => item.id !== toDelete.id));
        toast.info('Equipment deactivated', `${toDelete.name} deactivated from active fleet.`);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to delete equipment', apiErr.message);
      } finally {
        setToDelete(null);
      }
      return;
    }

    deleteEquipment(toDelete.id);
    toast.info('Equipment deleted', `${toDelete.name} removed from sample fleet.`);
    setToDelete(null);
  };

  const columns: DataTableColumn<EquipmentRow>[] = [
    {
      key: 'name',
      header: 'Equipment',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">
            {row.categoryLabel} · {row.model}
          </p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Service Zone',
      render: (row) => <span className="text-xs text-slate-700">{row.location}</span>,
    },
    {
      key: 'price',
      header: 'Rate',
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-900">
            {formatCurrency(row.rentalPricePerHour)}/hr
          </p>
          {row.rentalPricePerAcre !== undefined && (
            <p className="text-slate-500">{formatCurrency(row.rentalPricePerAcre)}/ac</p>
          )}
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'Qty (Free/Total)',
      render: (row) => (
        <span className="text-xs font-medium text-slate-800">
          {row.quantityAvailable} / {row.quantityTotal}
        </span>
      ),
    },
    {
      key: 'availability',
      header: 'Availability',
      render: (row) => <StatusBadge status={row.availability} />,
    },
    {
      key: 'maintenance',
      header: 'Condition',
      render: (row) => <StatusBadge status={row.maintenanceStatus} showDot={false} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(row)}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setToDelete(row)}
            className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
            aria-label={`Delete ${row.name}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const categoryOptions = isPreviewMode
    ? EQUIPMENT_CATEGORIES.map((c) => ({ value: c, label: c }))
    : (Object.entries(EQUIPMENT_CATEGORY_DISPLAY) as Array<[EquipmentCategoryCode, string]>).map(
        ([code, label]) => ({ value: code, label })
      );

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading fleet equipment..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Equipment Management"
        description="Manage only your own rental fleet listings, pricing, availability, and maintenance status."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Fleet" showDot={false} />
          ) : undefined
        }
        actions={
          <button type="button" onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Equipment
          </button>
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
            onClick={() => void loadLiveEquipment()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search equipment, model, or zone..."
          />
        </div>
        <FilterDropdown
          label="Availability"
          value={availabilityFilter}
          onChange={setAvailabilityFilter}
          allLabel="All Statuses"
          options={[
            { value: 'AVAILABLE', label: 'Available' },
            { value: 'BOOKED', label: 'Booked' },
            { value: 'IN_USE', label: 'In Use' },
            { value: 'MAINTENANCE', label: 'Maintenance' },
            { value: 'UNAVAILABLE', label: 'Unavailable' },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(row) => row.id}
        emptyTitle="No equipment listings yet"
        emptyDescription="Add your first machine listing to make it visible in the marketplace."
        emptyAction={
          <button type="button" onClick={openAdd} className="btn-primary">
            Add Equipment
          </button>
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Equipment' : 'Add Equipment Listing'}
        description={
          isPreviewMode
            ? 'Saved in browser local preview state only.'
            : 'Saved to your rental business inventory.'
        }
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              form="owner-equipment-form"
              className="btn-primary"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Listing'}
            </button>
          </>
        }
      >
        <form id="owner-equipment-form" onSubmit={handleSave} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="Equipment Name"
              value={draft.name}
              onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
              error={errors.name}
              required
            />
            <FormSelect
              label="Category"
              value={draft.category}
              onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
              options={categoryOptions}
            />
            <FormInput
              label="Model"
              value={draft.model}
              onChange={(e) => setDraft((p) => ({ ...p, model: e.target.value }))}
              error={errors.model}
              required
            />
            <FormInput
              label="Service Zone / Location"
              value={draft.location}
              onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Anand Service Zone"
              error={errors.location}
              required
            />
            <FormInput
              label="Rental Price / Hour (₹)"
              type="number"
              min="1"
              value={draft.rentalPricePerHour}
              onChange={(e) => setDraft((p) => ({ ...p, rentalPricePerHour: e.target.value }))}
              error={errors.rentalPricePerHour}
              required
            />
            <FormInput
              label="Rental Price / Acre (₹, optional)"
              type="number"
              min="1"
              value={draft.rentalPricePerAcre}
              onChange={(e) => setDraft((p) => ({ ...p, rentalPricePerAcre: e.target.value }))}
            />
            {!isPreviewMode && (
              <FormSelect
                label="Primary Pricing Unit"
                value={draft.pricingUnit}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, pricingUnit: e.target.value as PricingUnit }))
                }
                options={[
                  { value: 'PER_HOUR', label: 'Per Hour' },
                  { value: 'PER_ACRE', label: 'Per Acre' },
                  { value: 'PER_DAY', label: 'Per Day' },
                ]}
              />
            )}
            <FormInput
              label="Total Quantity"
              type="number"
              min="1"
              value={draft.quantityTotal}
              onChange={(e) => setDraft((p) => ({ ...p, quantityTotal: e.target.value }))}
              error={errors.quantityTotal}
              required
            />
            <FormInput
              label="Horsepower / Spec"
              value={draft.horsepower}
              onChange={(e) => setDraft((p) => ({ ...p, horsepower: e.target.value }))}
              placeholder="e.g. 55 HP"
            />
            <FormSelect
              label="Availability Status"
              value={draft.availability}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  availability: e.target.value as EquipmentAvailability,
                }))
              }
              options={[
                { value: 'AVAILABLE', label: 'Available' },
                { value: 'BOOKED', label: 'Booked' },
                { value: 'IN_USE', label: 'In Use' },
                { value: 'MAINTENANCE', label: 'Maintenance' },
                { value: 'UNAVAILABLE', label: 'Unavailable' },
              ]}
            />
            <FormSelect
              label="Maintenance Condition"
              value={draft.maintenanceStatus}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  maintenanceStatus: e.target.value as MaintenanceCondition,
                }))
              }
              options={[
                { value: 'EXCELLENT', label: 'Excellent' },
                { value: 'GOOD', label: 'Good' },
                { value: 'NEEDS_SERVICE', label: 'Needs Service' },
                { value: 'OUT_OF_ORDER', label: 'Out of Order' },
              ]}
            />
          </div>

          <FormTextarea
            label="Description"
            value={draft.description}
            onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
            placeholder="Describe capabilities, suitable crops, or attachments..."
          />

          <div>
            <label htmlFor="eq-image" className="label-base">
              Image Reference (filename/label)
            </label>
            <input
              id="eq-image"
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-agri-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-agri-800"
            />
            {draft.imageLabel && (
              <p className="mt-1 text-xs text-slate-500">Selected: {draft.imageLabel}</p>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete Equipment Listing"
        description={`Remove "${toDelete?.name ?? ''}" from your active rental catalog?`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
