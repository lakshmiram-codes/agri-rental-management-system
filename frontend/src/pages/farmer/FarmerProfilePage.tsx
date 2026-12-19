import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Edit2, MapPin, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { FormInput } from '@/components/forms/FormInput';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { Modal } from '@/components/common/Modal';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { farmerService } from '@/services';
import type { AgriculturalField, ApiError, FarmerFieldResponse } from '@/types';
import {
  isPositiveNumber,
  isValidEmail,
  isValidPhone,
  type ValidationErrors,
} from '@/utils/validation';

interface FieldDraft {
  name: string;
  village: string;
  district: string;
  state: string;
  areaAcres: string;
  soilType: string;
  cropType: string;
  landmark: string;
  notes: string;
}

const EMPTY_FIELD_DRAFT: FieldDraft = {
  name: '',
  village: '',
  district: '',
  state: '',
  areaAcres: '',
  soilType: '',
  cropType: '',
  landmark: '',
  notes: '',
};

function mapBackendField(f: FarmerFieldResponse): AgriculturalField {
  return {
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
  };
}

export function FarmerProfilePage() {
  const { user, isMockMode, refreshCurrentUser } = useAuth();
  const { fields, updateUserProfile, addField, updateField, deleteField } = useAppData();
  const { toast } = useToastContext();

  const [liveFields, setLiveFields] = useState<AgriculturalField[]>([]);
  const [loading, setLoading] = useState(!isMockMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingField, setSavingField] = useState(false);

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [village, setVillage] = useState(user?.village ?? '');
  const [district, setDistrict] = useState(user?.district ?? '');
  const [stateName, setStateName] = useState(user?.state ?? '');
  const [profileErrors, setProfileErrors] = useState<
    ValidationErrors<'fullName' | 'email' | 'phone'>
  >({});

  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [editingField, setEditingField] = useState<AgriculturalField | null>(null);
  const [fieldDraft, setFieldDraft] = useState<FieldDraft>(EMPTY_FIELD_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<
    ValidationErrors<'name' | 'village' | 'district' | 'areaAcres'>
  >({});
  const [fieldToDelete, setFieldToDelete] = useState<AgriculturalField | null>(null);

  const loadLiveProfile = useCallback(async () => {
    if (isMockMode) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await farmerService.getProfile();
      const p = res.data;
      setFullName(p.fullName);
      setEmail(p.email);
      setPhone(p.phone);
      setVillage(p.village ?? '');
      setDistrict(p.district ?? '');
      setStateName(p.state ?? '');
      setLiveFields(p.fields.map(mapBackendField));
    } catch (err) {
      const apiErr = err as ApiError;
      setLoadError(apiErr.message || 'Unable to load farmer profile.');
    } finally {
      setLoading(false);
    }
  }, [isMockMode]);

  useEffect(() => {
    if (!isMockMode && user) {
      void loadLiveProfile();
    }
  }, [isMockMode, user, loadLiveProfile]);

  if (!user) return null;

  const myFields = isMockMode ? fields.filter((f) => f.farmerId === user.id) : liveFields;

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: ValidationErrors<'fullName' | 'email' | 'phone'> = {};
    if (fullName.trim().length < 2) next.fullName = 'Full name is required.';
    if (isMockMode) {
      if (!isValidEmail(email)) next.email = 'Enter a valid email address.';
      if (!isValidPhone(phone)) next.phone = 'Enter a valid 10–13 digit phone number.';
    }

    setProfileErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!isMockMode) {
      setSavingProfile(true);
      try {
        await farmerService.updateProfile({
          fullName: fullName.trim(),
          village: village.trim() || undefined,
          district: district.trim() || undefined,
          state: stateName.trim() || undefined,
        });
        await refreshCurrentUser();
        toast.success('Profile updated', 'Your farmer profile has been saved.');
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to update profile', apiErr.message);
      } finally {
        setSavingProfile(false);
      }
      return;
    }

    updateUserProfile(user.id, {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      village: village.trim(),
      district: district.trim(),
      state: stateName.trim(),
    });
    toast.success('Profile updated', 'Saved to your sample profile in browser state.');
  };

  const openAddField = () => {
    setEditingField(null);
    setFieldDraft({
      ...EMPTY_FIELD_DRAFT,
      village: village || user.village || '',
      district: district || user.district || '',
      state: stateName || user.state || '',
    });
    setFieldErrors({});
    setFieldModalOpen(true);
  };

  const openEditField = (field: AgriculturalField) => {
    setEditingField(field);
    setFieldDraft({
      name: field.name,
      village: field.village,
      district: field.district,
      state: stateName || '',
      areaAcres: String(field.areaAcres),
      soilType: field.soilType ?? '',
      cropType: field.cropType ?? '',
      landmark: field.landmark ?? '',
      notes: field.notes ?? '',
    });
    setFieldErrors({});
    setFieldModalOpen(true);
  };

  const handleSaveField = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: ValidationErrors<'name' | 'village' | 'district' | 'areaAcres'> = {};
    if (!fieldDraft.name.trim()) next.name = 'Enter a field name.';
    if (!fieldDraft.village.trim()) next.village = 'Enter the village.';
    if (!fieldDraft.district.trim()) next.district = 'Enter the district.';
    if (!isPositiveNumber(fieldDraft.areaAcres)) next.areaAcres = 'Enter area in acres (> 0).';

    setFieldErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!isMockMode) {
      setSavingField(true);
      try {
        const requestPayload = {
          fieldName: fieldDraft.name.trim(),
          village: fieldDraft.village.trim(),
          district: fieldDraft.district.trim(),
          state: fieldDraft.state.trim() || undefined,
          landArea: Number(fieldDraft.areaAcres),
          areaUnit: 'ACRE',
          soilType: fieldDraft.soilType.trim() || undefined,
          cropType: fieldDraft.cropType.trim() || undefined,
          landmark: fieldDraft.landmark.trim() || undefined,
          notes: fieldDraft.notes.trim() || undefined,
        };
        if (editingField) {
          const updated = await farmerService.updateField(editingField.id, requestPayload);
          setLiveFields((prev) =>
            prev.map((f) => (f.id === editingField.id ? mapBackendField(updated.data) : f))
          );
          toast.success('Field updated', `${fieldDraft.name.trim()} saved.`);
        } else {
          const created = await farmerService.addField(requestPayload);
          setLiveFields((prev) => [mapBackendField(created.data), ...prev]);
          toast.success('Field added', `${fieldDraft.name.trim()} added to your profile.`);
        }
        setFieldModalOpen(false);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to save field', apiErr.message);
      } finally {
        setSavingField(false);
      }
      return;
    }

    if (editingField) {
      updateField(editingField.id, {
        name: fieldDraft.name.trim(),
        village: fieldDraft.village.trim(),
        district: fieldDraft.district.trim(),
        areaAcres: Number(fieldDraft.areaAcres),
        soilType: fieldDraft.soilType.trim() || undefined,
        cropType: fieldDraft.cropType.trim() || undefined,
        landmark: fieldDraft.landmark.trim() || undefined,
        notes: fieldDraft.notes.trim() || undefined,
      });
      toast.success('Field updated', `${fieldDraft.name.trim()} saved (sample).`);
    } else {
      addField({
        farmerId: user.id,
        name: fieldDraft.name.trim(),
        village: fieldDraft.village.trim(),
        district: fieldDraft.district.trim(),
        areaAcres: Number(fieldDraft.areaAcres),
        soilType: fieldDraft.soilType.trim() || undefined,
        cropType: fieldDraft.cropType.trim() || undefined,
        landmark: fieldDraft.landmark.trim() || undefined,
        notes: fieldDraft.notes.trim() || undefined,
      });
      toast.success('Field added', `${fieldDraft.name.trim()} added to your profile (sample).`);
    }

    setFieldModalOpen(false);
  };

  const confirmDeleteField = async () => {
    if (!fieldToDelete) return;
    if (!isMockMode) {
      try {
        await farmerService.deleteField(fieldToDelete.id);
        setLiveFields((prev) => prev.filter((f) => f.id !== fieldToDelete.id));
        toast.info('Field deactivated', `${fieldToDelete.name} removed from active fields.`);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to delete field', apiErr.message);
      } finally {
        setFieldToDelete(null);
      }
      return;
    }

    deleteField(fieldToDelete.id);
    toast.info('Field removed', `${fieldToDelete.name} deleted from your sample profile.`);
    setFieldToDelete(null);
  };

  if (!isMockMode && loading) {
    return <LoadingSpinner label="Loading farmer profile..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Agricultural Fields"
        description="Manage only your own farmer contact details and farm plots."
        badge={
          isMockMode ? (
            <StatusBadge status="PENDING" label="Sample Profile" showDot={false} />
          ) : undefined
        }
      />

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveProfile()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <SectionCard
        title="Personal & Contact Details"
        description={
          isMockMode
            ? 'Changes update your logged-in sample profile.'
            : 'Email and phone are locked to your verified account credentials.'
        }
      >
        <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormInput
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={profileErrors.fullName}
              required
            />
            <FormInput
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={profileErrors.email}
              disabled={!isMockMode}
              required
            />
            <FormInput
              label="Phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={profileErrors.phone}
              disabled={!isMockMode}
              required
            />
            <FormInput
              label="Village"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="Village name"
            />
            <FormInput
              label="District"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="District name"
            />
            <FormInput
              label="State"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="State"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={savingProfile} className="btn-primary">
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="My Agricultural Fields"
        description="Text-based location landmarks only (no GPS coordinates are collected or claimed)."
        actions={
          <button type="button" onClick={openAddField} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Field
          </button>
        }
      >
        {myFields.length === 0 ? (
          <EmptyState
            title="No agricultural fields saved"
            description="Add your farm plots so you can select them quickly when booking equipment."
            action={
              <button type="button" onClick={openAddField} className="btn-primary">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add your first field
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {myFields.map((field) => (
              <article
                key={field.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">{field.name}</h4>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                        {field.village}, {field.district}
                      </p>
                    </div>
                    <span className="rounded-md bg-agri-100 px-2 py-0.5 text-xs font-semibold text-agri-800">
                      {field.areaAcres} acres
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <div>
                      <dt className="text-slate-400">Crop Type</dt>
                      <dd className="font-medium text-slate-800">{field.cropType || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Soil Type</dt>
                      <dd className="font-medium text-slate-800">{field.soilType || '—'}</dd>
                    </div>
                  </dl>
                  {field.landmark && (
                    <p className="mt-2 text-xs text-slate-500">
                      Landmark: <span className="text-slate-700">{field.landmark}</span>
                    </p>
                  )}
                  {field.notes && <p className="mt-1 text-xs text-slate-500">{field.notes}</p>}
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditField(field)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setFieldToDelete(field)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </SectionCard>

      <Modal
        open={fieldModalOpen}
        onClose={() => setFieldModalOpen(false)}
        title={editingField ? 'Edit Agricultural Field' : 'Add Agricultural Field'}
        description="Provide descriptive location details without GPS coordinates."
        footer={
          <>
            <button
              type="button"
              onClick={() => setFieldModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingField}
              form="field-form"
              className="btn-primary"
            >
              {savingField ? 'Saving...' : editingField ? 'Save Field' : 'Add Field'}
            </button>
          </>
        }
      >
        <form id="field-form" onSubmit={handleSaveField} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="Field Name"
              value={fieldDraft.name}
              onChange={(e) => setFieldDraft((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. North Wheat Plot"
              error={fieldErrors.name}
              required
            />
            <FormInput
              label="Area (acres)"
              type="number"
              min="0.1"
              step="0.1"
              value={fieldDraft.areaAcres}
              onChange={(e) => setFieldDraft((p) => ({ ...p, areaAcres: e.target.value }))}
              placeholder="e.g. 5.5"
              error={fieldErrors.areaAcres}
              required
            />
            <FormInput
              label="Village"
              value={fieldDraft.village}
              onChange={(e) => setFieldDraft((p) => ({ ...p, village: e.target.value }))}
              error={fieldErrors.village}
              required
            />
            <FormInput
              label="District"
              value={fieldDraft.district}
              onChange={(e) => setFieldDraft((p) => ({ ...p, district: e.target.value }))}
              error={fieldErrors.district}
              required
            />
            <FormInput
              label="Crop Type"
              value={fieldDraft.cropType}
              onChange={(e) => setFieldDraft((p) => ({ ...p, cropType: e.target.value }))}
              placeholder="Wheat, Paddy, Cotton..."
            />
            <FormInput
              label="Soil Type"
              value={fieldDraft.soilType}
              onChange={(e) => setFieldDraft((p) => ({ ...p, soilType: e.target.value }))}
              placeholder="Loamy, Clay, Black soil..."
            />
          </div>
          <FormInput
            label="Landmark (optional)"
            value={fieldDraft.landmark}
            onChange={(e) => setFieldDraft((p) => ({ ...p, landmark: e.target.value }))}
            placeholder="e.g. Near Canal Road"
          />
          <FormTextarea
            label="Field Notes (optional)"
            value={fieldDraft.notes}
            onChange={(e) => setFieldDraft((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Access road details, slope, or moisture notes"
          />
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(fieldToDelete)}
        onClose={() => setFieldToDelete(null)}
        onConfirm={() => void confirmDeleteField()}
        title="Delete Agricultural Field"
        description={`Are you sure you want to remove "${fieldToDelete?.name ?? ''}" from your saved fields?`}
        confirmLabel="Delete Field"
        variant="danger"
      />
    </div>
  );
}
