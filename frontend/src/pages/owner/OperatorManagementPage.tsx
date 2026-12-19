import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Edit2, History, Plus, RefreshCw, UserX } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { ownerService } from '@/services';
import type { ApiError, Operator, OperatorAvailability, OperatorProfileResponse } from '@/types';
import { formatDate } from '@/utils/format';
import {
  isStrongEnoughPassword,
  isValidEmail,
  isValidPhone,
  type ValidationErrors,
} from '@/utils/validation';

interface OperatorRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  licenseNumber: string;
  experienceYears: number;
  skills: string[];
  availability: OperatorAvailability;
}

function mapPreviewOperator(op: Operator): OperatorRow {
  return {
    id: op.id,
    fullName: op.fullName,
    email: op.email,
    phone: op.phone,
    licenseNumber: op.licenseNumber,
    experienceYears: op.experienceYears,
    skills: op.skills,
    availability: op.availability,
  };
}

function mapBackendOperator(op: OperatorProfileResponse): OperatorRow {
  return {
    id: op.id,
    fullName: op.fullName,
    email: op.email,
    phone: op.phone,
    licenseNumber: op.licenseNumber,
    experienceYears: op.experienceYears,
    skills: (op.skills ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    availability: op.availabilityStatus,
  };
}

export function OperatorManagementPage() {
  const { user } = useAuth();
  const { operators, jobs, owners, addOperator, updateOperator, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveOperators, setLiveOperators] = useState<OperatorProfileResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OperatorRow | null>(null);
  const [historyOperator, setHistoryOperator] = useState<OperatorRow | null>(null);
  const [toDeactivate, setToDeactivate] = useState<OperatorRow | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [experienceYears, setExperienceYears] = useState('3');
  const [skills, setSkills] = useState('');
  const [availability, setAvailability] = useState<OperatorAvailability>('AVAILABLE');
  const [errors, setErrors] = useState<
    ValidationErrors<'fullName' | 'email' | 'phone' | 'password' | 'licenseNumber'>
  >({});

  const loadLiveOperators = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await ownerService.getOperators();
      setLiveOperators(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load operators.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveOperators();
    }
  }, [isPreviewMode, user, loadLiveOperators]);

  const myOperators = useMemo<OperatorRow[]>(() => {
    if (isPreviewMode) {
      return operators.filter((op) => op.ownerId === user?.id).map(mapPreviewOperator);
    }
    return liveOperators.map(mapBackendOperator);
  }, [isPreviewMode, operators, liveOperators, user?.id]);

  if (!user) return null;

  const ownerRecord = owners.find((o) => o.id === user.id);

  const openAdd = () => {
    setEditing(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setLicenseNumber('');
    setExperienceYears('3');
    setSkills('Tractor, Rotavator');
    setAvailability('AVAILABLE');
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (op: OperatorRow) => {
    setEditing(op);
    setFullName(op.fullName);
    setEmail(op.email);
    setPhone(op.phone);
    setPassword('');
    setLicenseNumber(op.licenseNumber);
    setExperienceYears(String(op.experienceYears));
    setSkills(op.skills.join(', '));
    setAvailability(op.availability);
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!fullName.trim()) next.fullName = 'Operator name is required.';
    if (isPreviewMode || !editing) {
      if (!isValidEmail(email)) next.email = 'Enter a valid email.';
      if (!isValidPhone(phone)) next.phone = 'Enter a valid 10–13 digit phone number.';
    }
    if (!isPreviewMode && !editing && !isStrongEnoughPassword(password)) {
      next.password = 'Initial password must be 8–128 characters.';
    }
    if (!licenseNumber.trim()) next.licenseNumber = 'License number is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!isPreviewMode) {
      setSaving(true);
      try {
        if (editing) {
          const res = await ownerService.updateOperator(editing.id, {
            fullName: fullName.trim(),
            licenseNumber: licenseNumber.trim(),
            experienceYears: Math.max(0, Number(experienceYears) || 0),
            skills: skills.trim() || undefined,
            availabilityStatus: availability,
          });
          setLiveOperators((prev) => prev.map((op) => (op.id === editing.id ? res.data : op)));
          toast.success('Operator updated', `${res.data.fullName} saved.`);
        } else {
          const res = await ownerService.createOperator({
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            licenseNumber: licenseNumber.trim(),
            experienceYears: Math.max(0, Number(experienceYears) || 0),
            skills: skills.trim() || undefined,
          });
          setLiveOperators((prev) => [res.data, ...prev]);
          toast.success('Operator created', `${res.data.fullName} added to your business.`);
        }
        setModalOpen(false);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to save operator', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    const skillList = skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editing) {
      updateOperator(editing.id, {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        licenseNumber: licenseNumber.trim(),
        experienceYears: Math.max(0, Number(experienceYears) || 0),
        skills: skillList,
        availability,
      });
      toast.success('Operator updated', `${fullName.trim()} saved in local preview state.`);
    } else {
      addOperator({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        status: 'ACTIVE',
        ownerId: user.id,
        ownerBusinessName: ownerRecord?.businessName ?? `${user.fullName} Rentals`,
        licenseNumber: licenseNumber.trim(),
        experienceYears: Math.max(0, Number(experienceYears) || 0),
        skills: skillList,
        availability,
        assignedEquipmentIds: [],
      });
      toast.success('Operator added', `${fullName.trim()} added to your sample team.`);
    }
    setModalOpen(false);
  };

  const handleDeactivate = async () => {
    if (!toDeactivate) return;
    try {
      await ownerService.deactivateOperator(toDeactivate.id);
      setLiveOperators((prev) => prev.filter((op) => op.id !== toDeactivate.id));
      toast.info('Operator deactivated', `${toDeactivate.fullName} deactivated.`);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Unable to deactivate operator', apiErr.message);
    } finally {
      setToDeactivate(null);
    }
  };

  const operatorHistory =
    historyOperator && isPreviewMode
      ? jobs.filter((j) => j.operatorId === historyOperator.id && j.ownerId === user.id)
      : [];

  const columns: DataTableColumn<OperatorRow>[] = [
    {
      key: 'name',
      header: 'Operator',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.fullName}</p>
          <p className="text-xs text-slate-500">
            {row.email} · {row.phone}
          </p>
        </div>
      ),
    },
    {
      key: 'license',
      header: 'License / Exp.',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{row.licenseNumber}</p>
          <p className="text-slate-500">{row.experienceYears} yrs experience</p>
        </div>
      ),
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.skills.length > 0 ? (
            row.skills.map((skill) => (
              <span
                key={skill}
                className="rounded bg-agri-50 px-2 py-0.5 text-[11px] font-medium text-agri-800"
              >
                {skill}
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-400">—</span>
          )}
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Availability',
      render: (row) => <StatusBadge status={row.availability} />,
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
          {isPreviewMode ? (
            <button
              type="button"
              onClick={() => setHistoryOperator(row)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              History
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setToDeactivate(row)}
              className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
              aria-label={`Deactivate ${row.fullName}`}
            >
              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      ),
    },
  ];

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading operators..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operator Management"
        description="Manage only operators belonging to your rental business."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Team" showDot={false} />
          ) : undefined
        }
        actions={
          <button type="button" onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Operator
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
            onClick={() => void loadLiveOperators()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <DataTable
        columns={columns}
        data={myOperators}
        keyExtractor={(row) => row.id}
        emptyTitle="No operators registered under your business"
        emptyDescription="Add an operator so you can assign them to scheduled bookings."
        emptyAction={
          <button type="button" onClick={openAdd} className="btn-primary">
            Add Operator
          </button>
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Operator' : 'Add Operator'}
        description={
          isPreviewMode
            ? 'Sample operator profile — no login password is stored.'
            : editing
              ? 'Update operator profile and availability.'
              : 'Creates an active operator account linked to your business.'
        }
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              form="owner-operator-form"
              className="btn-primary"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Operator'}
            </button>
          </>
        }
      >
        <form id="owner-operator-form" onSubmit={handleSave} className="space-y-3" noValidate>
          <FormInput
            label="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={errors.fullName}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              disabled={!isPreviewMode && Boolean(editing)}
              required
            />
            <FormInput
              label="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={errors.phone}
              disabled={!isPreviewMode && Boolean(editing)}
              required
            />
            {!isPreviewMode && !editing && (
              <FormInput
                label="Initial Password (min 8 chars)"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                required
              />
            )}
            <FormInput
              label="License Number"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              error={errors.licenseNumber}
              required
            />
            <FormInput
              label="Experience (Years)"
              type="number"
              min="0"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
            />
          </div>
          <FormInput
            label="Machine Skills (comma-separated)"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="Tractor, Rotavator, Harvester"
          />
          {(isPreviewMode || Boolean(editing)) && (
            <FormSelect
              label="Availability"
              value={availability}
              onChange={(e) => setAvailability(e.target.value as OperatorAvailability)}
              options={[
                { value: 'AVAILABLE', label: 'Available' },
                { value: 'ON_JOB', label: 'On Job' },
                { value: 'ON_LEAVE', label: 'On Leave' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
            />
          )}
        </form>
      </Modal>

      <Modal
        open={Boolean(historyOperator)}
        onClose={() => setHistoryOperator(null)}
        title={historyOperator ? `Job History — ${historyOperator.fullName}` : 'Job History'}
        size="md"
        footer={
          <button type="button" onClick={() => setHistoryOperator(null)} className="btn-secondary">
            Close
          </button>
        }
      >
        {operatorHistory.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No jobs assigned to this operator yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {operatorHistory.map((job) => (
              <li key={job.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">
                    {job.bookingId} · {job.equipmentName}
                  </p>
                  <p className="text-slate-500">
                    {job.farmerName} · {formatDate(job.scheduledDate)}
                  </p>
                </div>
                <StatusBadge status={job.status} />
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <ConfirmationDialog
        open={Boolean(toDeactivate)}
        onClose={() => setToDeactivate(null)}
        onConfirm={() => void handleDeactivate()}
        title="Deactivate Operator"
        description={`Deactivate ${toDeactivate?.fullName ?? ''}? Historical jobs and breakdown reports remain preserved.`}
        confirmLabel="Deactivate"
        variant="danger"
      />
    </div>
  );
}
