import { useState, type FormEvent } from 'react';
import { Plus, Trash2, UsersRound } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { GroupParticipant } from '@/types';
import { formatCurrency, formatDate } from '@/utils/format';
import { isFutureOrTodayDate, isPositiveNumber, type ValidationErrors } from '@/utils/validation';

export function GroupBookingsPage() {
  const { user } = useAuth();
  const { groupBookings, equipment, createGroupBooking, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [modalOpen, setModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [equipmentId, setEquipmentId] = useState(equipment[0]?.id ?? '');
  const [scheduledDate, setScheduledDate] = useState('2026-12-26');
  const [notes, setNotes] = useState('');
  const [participants, setParticipants] = useState<GroupParticipant[]>([]);

  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pVillage, setPVillage] = useState('');
  const [pArea, setPArea] = useState('');
  const [errors, setErrors] = useState<
    ValidationErrors<'groupName' | 'scheduledDate' | 'participants'>
  >({});

  if (!user) return null;

  const myGroups = groupBookings.filter(
    (g) => g.organizerFarmerId === user.id || isPreviewMode
  );

  const openModal = () => {
    setGroupName('');
    setEquipmentId(equipment[0]?.id ?? '');
    setScheduledDate('2026-12-26');
    setNotes('');
    setParticipants([
      {
        id: `GP-${Date.now()}`,
        farmerName: user.fullName,
        phone: user.phone,
        village: user.village ?? 'Sample Village',
        landAreaAcres: 4,
        confirmed: true,
      },
    ]);
    setErrors({});
    setModalOpen(true);
  };

  const handleAddParticipant = () => {
    if (!pName.trim() || !isPositiveNumber(pArea)) {
      toast.warning('Enter participant name and valid acreage.');
      return;
    }
    setParticipants((prev) => [
      ...prev,
      {
        id: `GP-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        farmerName: pName.trim(),
        phone: pPhone.trim() || '—',
        village: pVillage.trim() || user.village || '—',
        landAreaAcres: Number(pArea),
        confirmed: false,
      },
    ]);
    setPName('');
    setPPhone('');
    setPVillage('');
    setPArea('');
  };

  const handleCreateGroup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!groupName.trim()) next.groupName = 'Enter a group booking title.';
    if (!isFutureOrTodayDate(scheduledDate)) next.scheduledDate = 'Select today or a future date.';
    if (participants.length < 2) {
      next.participants = 'Add at least 2 participating farmers for a group booking.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const eq = equipment.find((item) => item.id === equipmentId);
    if (!eq) return;

    const totalArea = participants.reduce((sum, p) => sum + p.landAreaAcres, 0);
    const estCost = Math.round(
      totalArea * (eq.rentalPricePerAcre ?? eq.rentalPricePerHour)
    );

    createGroupBooking({
      groupName: groupName.trim(),
      organizerFarmerId: user.id,
      organizerFarmerName: user.fullName,
      equipmentId: eq.id,
      equipmentName: eq.name,
      ownerId: eq.ownerId,
      scheduledDate,
      totalAreaAcres: totalArea,
      estimatedTotalCost: estCost,
      status: 'REQUESTED',
      participants,
      notes: notes.trim() || undefined,
    });

    toast.success('Group booking created', `${groupName.trim()} submitted in local preview mode.`);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Group Bookings"
        description="Coordinate shared equipment rentals across neighboring farmers to split scheduling and costs."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Groups" showDot={false} /> : undefined}
        actions={
          <button type="button" onClick={openModal} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Group Booking
          </button>
        }
      />

      {myGroups.length === 0 ? (
        <EmptyState
          title="No group bookings yet"
          description="Create a collective booking to combine neighboring plots and share machinery."
          icon={<UsersRound className="h-6 w-6" />}
          action={
            <button type="button" onClick={openModal} className="btn-primary">
              Create Group Booking
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {myGroups.map((group) => (
            <SectionCard
              key={group.id}
              title={group.groupName}
              description={`${group.id} · Organizer: ${group.organizerFarmerName}`}
              actions={<StatusBadge status={group.status} />}
            >
              <dl className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-slate-400">Equipment</dt>
                  <dd className="font-semibold text-slate-900">{group.equipmentName}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Date</dt>
                  <dd className="font-medium text-slate-800">{formatDate(group.scheduledDate)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Total Area</dt>
                  <dd className="font-medium text-slate-800">{group.totalAreaAcres} acres</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Est. Cost</dt>
                  <dd className="font-semibold text-agri-800">
                    {formatCurrency(group.estimatedTotalCost)}
                  </dd>
                </div>
              </dl>

              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Participating Farmers ({group.participants.length})
              </h4>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {group.participants.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div>
                      <p className="font-medium text-slate-900">{p.farmerName}</p>
                      <p className="text-slate-500">
                        {p.village} · {p.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">{p.landAreaAcres} ac</span>
                      <StatusBadge
                        status={p.confirmed ? 'CONFIRMED' : 'PENDING'}
                        showDot={false}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              {group.notes && <p className="mt-3 text-xs text-slate-500">{group.notes}</p>}
            </SectionCard>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Group Booking"
        description="Add participating farmers and their plot acreage."
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="group-booking-form" className="btn-primary">
              Submit Group Request
            </button>
          </>
        }
      >
        <form id="group-booking-form" onSubmit={handleCreateGroup} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="Group Name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. Village Harvest Group"
              error={errors.groupName}
              required
            />
            <FormInput
              label="Target Date"
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              error={errors.scheduledDate}
              required
            />
          </div>

          <FormSelect
            label="Shared Equipment"
            value={equipmentId}
            onChange={(e) => setEquipmentId(e.target.value)}
            options={equipment.map((eq) => ({
              value: eq.id,
              label: `${eq.name} (${eq.availability})`,
            }))}
          />

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Participating Farmers</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <FormInput
                placeholder="Farmer name"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
              />
              <FormInput
                placeholder="Phone"
                value={pPhone}
                onChange={(e) => setPPhone(e.target.value)}
              />
              <FormInput
                placeholder="Village"
                value={pVillage}
                onChange={(e) => setPVillage(e.target.value)}
              />
              <div className="flex gap-2">
                <FormInput
                  type="number"
                  min="0.5"
                  step="0.5"
                  placeholder="Acres"
                  value={pArea}
                  onChange={(e) => setPArea(e.target.value)}
                />
                <button
                  type="button"
                  onClick={handleAddParticipant}
                  className="btn-secondary shrink-0 px-3"
                  aria-label="Add participant"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {errors.participants && (
              <p className="text-xs text-red-600">{errors.participants}</p>
            )}

            <ul className="divide-y divide-slate-200 rounded-md bg-white border border-slate-200">
              {participants.map((p) => (
                <li key={p.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span>
                    <strong className="text-slate-900">{p.farmerName}</strong> · {p.village} ({p.landAreaAcres} ac)
                  </span>
                  {participants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setParticipants((prev) => prev.filter((item) => item.id !== p.id))}
                      className="text-red-500 hover:text-red-700"
                      aria-label={`Remove ${p.farmerName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <FormTextarea
            label="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preferred sequence of plots or access instructions"
          />
        </form>
      </Modal>
    </div>
  );
}
