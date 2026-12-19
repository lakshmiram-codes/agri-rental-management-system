import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Plus, RefreshCw, Trash2, UserPlus, UsersRound } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { bookingService, equipmentService, farmerService } from '@/services';
import type {
  ApiError,
  BackendEquipmentResponse,
  BackendGroupBookingResponse,
  FarmerFieldResponse,
  GroupParticipant,
} from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';
import { isFutureOrTodayDate, isPositiveNumber, type ValidationErrors } from '@/utils/validation';

export function GroupBookingsPage() {
  const { user } = useAuth();
  const { groupBookings, equipment, createGroupBooking, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveGroups, setLiveGroups] = useState<BackendGroupBookingResponse[]>([]);
  const [liveEquipment, setLiveEquipment] = useState<BackendEquipmentResponse[]>([]);
  const [liveFields, setLiveFields] = useState<FarmerFieldResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [equipmentId, setEquipmentId] = useState(isPreviewMode ? equipment[0]?.id ?? '' : '');
  const [leaderFieldId, setLeaderFieldId] = useState('');
  const [leaderArea, setLeaderArea] = useState('4');
  const [scheduledDate, setScheduledDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400_000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [startTime, setStartTime] = useState('08:00');
  const [durationHours, setDurationHours] = useState('4');
  const [notes, setNotes] = useState('');
  const [participants, setParticipants] = useState<GroupParticipant[]>([]);

  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pVillage, setPVillage] = useState('');
  const [pArea, setPArea] = useState('');
  const [errors, setErrors] = useState<
    ValidationErrors<'groupName' | 'scheduledDate' | 'participants'>
  >({});

  // Add member modal for existing live group
  const [memberModalGroup, setMemberModalGroup] =
    useState<BackendGroupBookingResponse | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberVillage, setMemberVillage] = useState('');
  const [memberDistrict, setMemberDistrict] = useState('');
  const [memberArea, setMemberArea] = useState('');
  const [memberSaving, setMemberSaving] = useState(false);

  const loadLiveGroups = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [groupsRes, eqRes, fieldsRes] = await Promise.all([
        bookingService.getGroupBookings(),
        equipmentService.getEquipment({ page: 0, size: 50 }),
        farmerService.getFields(),
      ]);
      setLiveGroups(groupsRes.data);
      setLiveEquipment(eqRes.data.items);
      setLiveFields(fieldsRes.data);
      if (!equipmentId && eqRes.data.items[0]) {
        setEquipmentId(eqRes.data.items[0].id);
      }
      if (!leaderFieldId && fieldsRes.data[0]) {
        setLeaderFieldId(fieldsRes.data[0].id);
        setLeaderArea(String(fieldsRes.data[0].landArea));
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load group bookings.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveGroups();
    }
  }, [isPreviewMode, user, loadLiveGroups]);

  if (!user) return null;

  const myPreviewGroups = groupBookings.filter(
    (g) => g.organizerFarmerId === user.id || isPreviewMode
  );

  const openModal = () => {
    setGroupName('');
    if (isPreviewMode) {
      setEquipmentId(equipment[0]?.id ?? '');
    } else if (liveEquipment[0]) {
      setEquipmentId(liveEquipment[0].id);
    }
    if (!isPreviewMode && liveFields[0]) {
      setLeaderFieldId(liveFields[0].id);
      setLeaderArea(String(liveFields[0].landArea));
    } else {
      setLeaderArea('4');
    }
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

  const handleCreateGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!groupName.trim()) next.groupName = 'Enter a group booking title.';
    if (!isFutureOrTodayDate(scheduledDate)) next.scheduledDate = 'Select today or a future date.';
    if (isPreviewMode && participants.length < 2) {
      next.participants = 'Add at least 2 participating farmers for a group booking.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!isPreviewMode) {
      const start = new Date(`${scheduledDate}T${startTime}:00`);
      const hours = Number(durationHours);
      if (Number.isNaN(start.getTime()) || !Number.isFinite(hours) || hours <= 0) {
        setErrors({ scheduledDate: 'Invalid date, time, or duration.' });
        return;
      }
      const end = new Date(start.getTime() + hours * 3600 * 1000);
      const selectedField = liveFields.find((f) => f.id === leaderFieldId);

      setSubmitting(true);
      try {
        const created = await bookingService.createGroupBooking({
          groupName: groupName.trim(),
          equipmentId,
          leaderFieldId: selectedField?.id,
          leaderLandArea: Number(leaderArea) || 1,
          leaderVillage: selectedField?.village ?? (user.village || undefined),
          leaderDistrict: selectedField?.district ?? (user.district || undefined),
          scheduledStartDateTime: start.toISOString(),
          scheduledEndDateTime: end.toISOString(),
          notes: notes.trim() || undefined,
        });

        let latestGroup = created.data;
        const extraMembers = participants.slice(1);
        for (const extra of extraMembers) {
          if (extra.phone && extra.phone !== '—') {
            const added = await bookingService.addGroupMember(latestGroup.id, {
              memberName: extra.farmerName,
              phone: extra.phone,
              village: extra.village,
              landArea: extra.landAreaAcres,
            });
            latestGroup = added.data;
          }
        }

        setLiveGroups((prev) => [latestGroup, ...prev]);
        toast.success(
          `Group booking ${latestGroup.groupReference} created`,
          'Cost shares have been proportionally calculated.'
        );
        setModalOpen(false);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to create group booking', apiErr.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const eq = equipment.find((item) => item.id === equipmentId);
    if (!eq) return;

    const totalArea = participants.reduce((sum, p) => sum + p.landAreaAcres, 0);
    const estCost = Math.round(totalArea * (eq.rentalPricePerAcre ?? eq.rentalPricePerHour));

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

  const handleAddMemberToLiveGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!memberModalGroup) return;
    if (!memberName.trim() || !memberPhone.trim() || !memberVillage.trim() || !isPositiveNumber(memberArea)) {
      toast.warning('Enter member name, phone, village, and valid land area.');
      return;
    }

    setMemberSaving(true);
    try {
      const res = await bookingService.addGroupMember(memberModalGroup.id, {
        memberName: memberName.trim(),
        phone: memberPhone.trim(),
        village: memberVillage.trim(),
        district: memberDistrict.trim() || undefined,
        landArea: Number(memberArea),
      });
      setLiveGroups((prev) => prev.map((g) => (g.id === res.data.id ? res.data : g)));
      toast.success('Member added', 'Proportional cost shares recalculated.');
      setMemberModalGroup(null);
      setMemberName('');
      setMemberPhone('');
      setMemberVillage('');
      setMemberDistrict('');
      setMemberArea('');
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Failed to add member', apiErr.message);
    } finally {
      setMemberSaving(false);
    }
  };

  const handleRemoveLiveMember = async (groupId: string, memberId: string) => {
    try {
      const res = await bookingService.removeGroupMember(groupId, memberId);
      setLiveGroups((prev) => prev.map((g) => (g.id === res.data.id ? res.data : g)));
      toast.info('Member removed', 'Remaining cost shares recalculated.');
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Failed to remove member', apiErr.message);
    }
  };

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading group bookings..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Group Bookings"
        description="Coordinate shared equipment rentals across neighboring farmers with proportional cost sharing."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Groups" showDot={false} />
          ) : undefined
        }
        actions={
          <button type="button" onClick={openModal} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Group Booking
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
            onClick={() => void loadLiveGroups()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!isPreviewMode ? (
        liveGroups.length === 0 ? (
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
            {liveGroups.map((group) => (
              <SectionCard
                key={group.id}
                title={group.groupName}
                description={`${group.groupReference} · Leader: ${group.leaderFarmerName}`}
                actions={<StatusBadge status={group.status} />}
              >
                <dl className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-400">Equipment</dt>
                    <dd className="font-semibold text-slate-900">{group.equipmentName}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Schedule</dt>
                    <dd className="font-medium text-slate-800">
                      {formatDateTime(group.scheduledStartDateTime)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Total Area</dt>
                    <dd className="font-medium text-slate-800">
                      {Number(group.totalLandArea)} acres
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Est. Total Cost</dt>
                    <dd className="font-semibold text-agri-800">
                      {formatCurrency(Number(group.estimatedTotalCost))}
                    </dd>
                  </div>
                </dl>

                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Participating Farmers ({group.members.length})
                  </h4>
                  {(group.status === 'FORMING' || group.status === 'REQUESTED') && (
                    <button
                      type="button"
                      onClick={() => setMemberModalGroup(group)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 hover:text-agri-800"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Member
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {group.members.map((m, idx) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {m.memberName}{' '}
                          {idx === 0 && (
                            <span className="ml-1 rounded bg-agri-50 px-1.5 py-0.5 text-[10px] font-semibold text-agri-700">
                              Leader
                            </span>
                          )}
                        </p>
                        <p className="text-slate-500">
                          {m.village} · {m.phone}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-700">{Number(m.landArea)} ac</span>
                        <span className="font-semibold text-agri-800">
                          {formatCurrency(Number(m.allocatedCostShare))}
                        </span>
                        <StatusBadge status={m.participationStatus} showDot={false} />
                        {idx > 0 && (group.status === 'FORMING' || group.status === 'REQUESTED') && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveLiveMember(group.id, m.id)}
                            className="text-red-500 hover:text-red-700"
                            aria-label={`Remove ${m.memberName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {group.notes && <p className="mt-3 text-xs text-slate-500">{group.notes}</p>}
              </SectionCard>
            ))}
          </div>
        )
      ) : myPreviewGroups.length === 0 ? (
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
          {myPreviewGroups.map((group) => (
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
                      <StatusBadge status={p.confirmed ? 'CONFIRMED' : 'PENDING'} showDot={false} />
                    </div>
                  </li>
                ))}
              </ul>
              {group.notes && <p className="mt-3 text-xs text-slate-500">{group.notes}</p>}
            </SectionCard>
          ))}
        </div>
      )}

      {/* Create group modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Group Booking"
        description="Set the shared equipment window and participating farmers."
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              form="group-booking-form"
              className="btn-primary"
            >
              {submitting ? 'Submitting...' : 'Submit Group Request'}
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

          {!isPreviewMode && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormInput
                label="Start Time"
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
                required
              />
              <FormInput
                label="Your Plot Area (acres)"
                type="number"
                min="0.5"
                step="0.5"
                value={leaderArea}
                onChange={(e) => setLeaderArea(e.target.value)}
                required
              />
            </div>
          )}

          <FormSelect
            label="Shared Equipment"
            value={equipmentId}
            onChange={(e) => setEquipmentId(e.target.value)}
            options={(isPreviewMode ? equipment : liveEquipment).map((eq) => ({
              value: eq.id,
              label: `${eq.name} (${eq.availability})`,
            }))}
          />

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
            <p className="text-xs font-semibold text-slate-700">
              Additional Participating Farmers {isPreviewMode ? '' : '(optional at creation)'}
            </p>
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
                    <strong className="text-slate-900">{p.farmerName}</strong> · {p.village} (
                    {p.landAreaAcres} ac)
                  </span>
                  {participants.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setParticipants((prev) => prev.filter((item) => item.id !== p.id))
                      }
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

      {/* Add member to existing live group */}
      <Modal
        open={Boolean(memberModalGroup)}
        onClose={() => setMemberModalGroup(null)}
        title="Add Group Member"
        description={
          memberModalGroup
            ? `Add a farmer to ${memberModalGroup.groupName} (${memberModalGroup.groupReference}). Cost shares update automatically.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMemberModalGroup(null)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={memberSaving}
              form="add-group-member-form"
              className="btn-primary"
            >
              {memberSaving ? 'Adding...' : 'Add Member'}
            </button>
          </>
        }
      >
        <form
          id="add-group-member-form"
          onSubmit={handleAddMemberToLiveGroup}
          className="space-y-3"
          noValidate
        >
          <FormInput
            label="Farmer Name"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            required
          />
          <FormInput
            label="Phone Number"
            value={memberPhone}
            onChange={(e) => setMemberPhone(e.target.value)}
            placeholder="+9198..."
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <FormInput
              label="Village"
              value={memberVillage}
              onChange={(e) => setMemberVillage(e.target.value)}
              required
            />
            <FormInput
              label="District (optional)"
              value={memberDistrict}
              onChange={(e) => setMemberDistrict(e.target.value)}
            />
          </div>
          <FormInput
            label="Land Area (acres)"
            type="number"
            min="0.1"
            step="0.1"
            value={memberArea}
            onChange={(e) => setMemberArea(e.target.value)}
            required
          />
        </form>
      </Modal>
    </div>
  );
}
