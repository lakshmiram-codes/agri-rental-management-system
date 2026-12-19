import { useMemo, useState, type FormEvent } from 'react';
import { Edit2, History, Plus } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { Operator, OperatorAvailability } from '@/types';
import { formatDate } from '@/utils/format';
import { isValidEmail, isValidPhone, type ValidationErrors } from '@/utils/validation';

export function OperatorManagementPage() {
  const { user } = useAuth();
  const { operators, jobs, owners, addOperator, updateOperator, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Operator | null>(null);
  const [historyOperator, setHistoryOperator] = useState<Operator | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [experienceYears, setExperienceYears] = useState('3');
  const [skills, setSkills] = useState('');
  const [availability, setAvailability] = useState<OperatorAvailability>('AVAILABLE');
  const [errors, setErrors] = useState<
    ValidationErrors<'fullName' | 'email' | 'phone' | 'licenseNumber'>
  >({});

  // Strict business isolation
  const myOperators = useMemo(
    () => operators.filter((op) => op.ownerId === user?.id),
    [operators, user?.id]
  );

  if (!user) return null;

  const ownerRecord = owners.find((o) => o.id === user.id);

  const openAdd = () => {
    setEditing(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setLicenseNumber('');
    setExperienceYears('3');
    setSkills('Tractor, Rotavator');
    setAvailability('AVAILABLE');
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (op: Operator) => {
    setEditing(op);
    setFullName(op.fullName);
    setEmail(op.email);
    setPhone(op.phone);
    setLicenseNumber(op.licenseNumber);
    setExperienceYears(String(op.experienceYears));
    setSkills(op.skills.join(', '));
    setAvailability(op.availability);
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!fullName.trim()) next.fullName = 'Operator name is required.';
    if (!isValidEmail(email)) next.email = 'Enter a valid email.';
    if (!isValidPhone(phone)) next.phone = 'Enter a valid 10–13 digit phone number.';
    if (!licenseNumber.trim()) next.licenseNumber = 'License number is required.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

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

  const operatorHistory = historyOperator
    ? jobs.filter((j) => j.operatorId === historyOperator.id && j.ownerId === user.id)
    : [];

  const columns: DataTableColumn<Operator>[] = [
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
          {row.skills.map((skill) => (
            <span
              key={skill}
              className="rounded bg-agri-50 px-2 py-0.5 text-[11px] font-medium text-agri-800"
            >
              {skill}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Availability',
      render: (row) => <StatusBadge status={row.availability} />,
    },
    {
      key: 'jobs',
      header: 'Jobs',
      render: (row) => {
        const count = jobs.filter((j) => j.operatorId === row.id && j.ownerId === user.id).length;
        return <span className="text-xs font-medium text-slate-700">{count} assigned</span>;
      },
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
            onClick={() => setHistoryOperator(row)}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            History
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operator Management"
        description="Manage only operators belonging to your rental business."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Team" showDot={false} /> : undefined}
        actions={
          <button type="button" onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Operator
          </button>
        }
      />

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
        description="Sample operator profile — no login password is stored."
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="owner-operator-form" className="btn-primary">
              {editing ? 'Save Changes' : 'Add Operator'}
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
              required
            />
            <FormInput
              label="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={errors.phone}
              required
            />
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
    </div>
  );
}
