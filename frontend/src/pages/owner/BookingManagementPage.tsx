import { useMemo, useState } from 'react';
import { AlertTriangle, Check, UserPlus, X } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { Booking } from '@/types';
import { formatCurrency, formatDate, formatTime } from '@/utils/format';

function toMinutes(time24: string): number {
  const parts = time24.split(':');
  return Number(parts[0] ?? 0) * 60 + Number(parts[1] ?? 0);
}

/**
 * Returns an already-confirmed/active booking that overlaps the candidate booking
 * on the same equipment and date. Used to prevent double-booking during approval.
 */
function findConfirmedOverlap(candidate: Booking, allBookings: ReadonlyArray<Booking>): Booking | undefined {
  const startA = toMinutes(candidate.startTime);
  const endA = startA + candidate.durationHours * 60;

  return allBookings.find((other) => {
    if (
      other.id === candidate.id ||
      other.ownerId !== candidate.ownerId ||
      other.equipmentId !== candidate.equipmentId ||
      other.scheduledDate !== candidate.scheduledDate ||
      !['APPROVED', 'SCHEDULED', 'IN_PROGRESS'].includes(other.status)
    ) {
      return false;
    }
    const startB = toMinutes(other.startTime);
    const endB = startB + other.durationHours * 60;
    return startA < endB && startB < endA;
  });
}

export function BookingManagementPage() {
  const { user } = useAuth();
  const {
    bookings,
    operators,
    updateBookingStatus,
    assignOperatorToBooking,
    isPreviewMode,
  } = useAppData();
  const { toast } = useToastContext();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [assignBooking, setAssignBooking] = useState<Booking | null>(null);
  const [selectedOperatorId, setSelectedOperatorId] = useState('');
  const [rejectBooking, setRejectBooking] = useState<Booking | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [conflictBlock, setConflictBlock] = useState<{
    candidate: Booking;
    blocker: Booking;
  } | null>(null);

  // Strict business isolation
  const myBookings = useMemo(
    () => bookings.filter((b) => b.ownerId === user?.id),
    [bookings, user?.id]
  );
  const myOperators = useMemo(
    () => operators.filter((op) => op.ownerId === user?.id && op.status === 'ACTIVE'),
    [operators, user?.id]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myBookings.filter((bk) => {
      if (q && !`${bk.id} ${bk.farmerName} ${bk.equipmentName} ${bk.fieldName}`.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter !== 'ALL' && bk.status !== statusFilter) return false;
      return true;
    });
  }, [myBookings, search, statusFilter]);

  if (!user) return null;

  const handleApprove = (bk: Booking) => {
    const overlap = findConfirmedOverlap(bk, myBookings);
    if (overlap) {
      setConflictBlock({ candidate: bk, blocker: overlap });
      toast.error(
        'Overlap detected — approval blocked',
        `${bk.id} conflicts with confirmed booking ${overlap.id}.`
      );
      return;
    }
    updateBookingStatus(
      bk.id,
      'APPROVED',
      'Approved by owner (sample conflict check passed)',
      user.fullName
    );
    toast.success('Booking approved', `${bk.id} moved to Approved.`);
  };

  const openAssignModal = (bk: Booking) => {
    const overlap = findConfirmedOverlap(bk, myBookings);
    if (overlap) {
      setConflictBlock({ candidate: bk, blocker: overlap });
      toast.error(
        'Overlap detected — scheduling blocked',
        `${bk.id} conflicts with confirmed booking ${overlap.id}.`
      );
      return;
    }
    setAssignBooking(bk);
    setSelectedOperatorId(bk.assignedOperatorId ?? myOperators[0]?.id ?? '');
  };

  const handleConfirmAssign = () => {
    if (!assignBooking || !selectedOperatorId) return;
    assignOperatorToBooking(assignBooking.id, selectedOperatorId, user.fullName);
    toast.success(
      'Operator assigned & job scheduled',
      `${assignBooking.id} updated in local preview state.`
    );
    setAssignBooking(null);
  };

  const handleConfirmReject = () => {
    if (!rejectBooking) return;
    updateBookingStatus(
      rejectBooking.id,
      'REJECTED',
      'Rejected by owner (sample)',
      user.fullName,
      rejectReason.trim() || 'Unavailable at requested time slot.'
    );
    toast.info('Booking rejected', `${rejectBooking.id} marked Rejected.`);
    setRejectBooking(null);
    setRejectReason('');
  };

  const columns: DataTableColumn<Booking>[] = [
    {
      key: 'id',
      header: 'Booking',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.id}</p>
          <p className="text-xs text-slate-500">{row.bookingType}</p>
        </div>
      ),
    },
    {
      key: 'farmer',
      header: 'Farmer & Field',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.farmerName}</p>
          <p className="text-xs text-slate-500">{row.fieldName}</p>
        </div>
      ),
    },
    {
      key: 'equipment',
      header: 'Equipment & Slot',
      render: (row) => {
        const hasOverlap =
          row.status === 'PENDING' && Boolean(findConfirmedOverlap(row, myBookings));
        return (
          <div className="text-xs">
            <p className="font-medium text-slate-900">{row.equipmentName}</p>
            <p className="text-slate-500">
              {formatDate(row.scheduledDate)} · {formatTime(row.startTime)} ({row.durationHours}h)
            </p>
            {hasOverlap && (
              <span className="mt-1 inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                Overlaps confirmed slot
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'operator',
      header: 'Operator',
      render: (row) => (
        <span className="text-xs text-slate-700">
          {row.assignedOperatorName ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'cost',
      header: 'Est. Cost',
      render: (row) => (
        <span className="font-semibold text-slate-900">{formatCurrency(row.estimatedCost)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.status === 'PENDING' && (
            <>
              <button
                type="button"
                onClick={() => handleApprove(row)}
                className="btn-primary px-2.5 py-1.5 text-xs"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectBooking(row);
                  setRejectReason('');
                }}
                className="btn-secondary px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Reject
              </button>
            </>
          )}
          {['APPROVED', 'SCHEDULED'].includes(row.status) && (
            <button
              type="button"
              onClick={() => openAssignModal(row)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              {row.assignedOperatorId ? 'Reassign' : 'Assign Operator'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking Management"
        description="Approve, reject, and schedule bookings. Overlapping confirmed bookings for the same equipment are blocked in sample logic."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Bookings" showDot={false} /> : undefined}
      />

      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search booking ID, farmer, equipment..."
          />
        </div>
        <FilterDropdown
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          allLabel="All Statuses"
          options={[
            { value: 'PENDING', label: 'Pending' },
            { value: 'APPROVED', label: 'Approved' },
            { value: 'SCHEDULED', label: 'Scheduled' },
            { value: 'IN_PROGRESS', label: 'In Progress' },
            { value: 'COMPLETED', label: 'Completed' },
            { value: 'VERIFIED', label: 'Verified' },
            { value: 'DISPUTED', label: 'Disputed' },
            { value: 'REJECTED', label: 'Rejected' },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(row) => row.id}
        emptyTitle="No bookings for your business"
        emptyDescription="Incoming farmer requests for your fleet will appear here."
      />

      {/* Conflict Block Modal */}
      <Modal
        open={Boolean(conflictBlock)}
        onClose={() => setConflictBlock(null)}
        title="Approval Blocked — Schedule Overlap"
        description="Two confirmed bookings cannot overlap for the same equipment."
        size="sm"
        footer={
          <button type="button" onClick={() => setConflictBlock(null)} className="btn-primary">
            Understood
          </button>
        }
      >
        {conflictBlock && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <p className="font-semibold">{conflictBlock.candidate.equipmentName}</p>
              <p className="mt-1">
                Requested <strong>{conflictBlock.candidate.id}</strong> ({conflictBlock.candidate.scheduledDate}{' '}
                at {formatTime(conflictBlock.candidate.startTime)}, {conflictBlock.candidate.durationHours}h)
                overlaps with confirmed booking <strong>{conflictBlock.blocker.id}</strong> (
                {conflictBlock.blocker.farmerName}, {formatTime(conflictBlock.blocker.startTime)},{' '}
                {conflictBlock.blocker.durationHours}h).
              </p>
            </div>
            <p className="text-xs text-slate-600">
              Reject the conflicting request or propose an alternative time slot in the Booking Conflicts page.
              The Spring Boot backend must enforce this rule transactionally too.
            </p>
          </div>
        )}
      </Modal>

      {/* Assign Operator Modal */}
      <Modal
        open={Boolean(assignBooking)}
        onClose={() => setAssignBooking(null)}
        title="Assign Operator & Schedule"
        description={
          assignBooking
            ? `${assignBooking.id} · ${assignBooking.equipmentName}`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setAssignBooking(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmAssign}
              disabled={!selectedOperatorId}
              className="btn-primary"
            >
              Confirm Schedule
            </button>
          </>
        }
      >
        <FormSelect
          label="Select Operator"
          value={selectedOperatorId}
          onChange={(e) => setSelectedOperatorId(e.target.value)}
          options={myOperators.map((op) => ({
            value: op.id,
            label: `${op.fullName} (${op.availability})`,
          }))}
          placeholder={myOperators.length === 0 ? 'No active operators available' : undefined}
        />
      </Modal>

      {/* Reject Booking Modal */}
      <Modal
        open={Boolean(rejectBooking)}
        onClose={() => setRejectBooking(null)}
        title="Reject Booking Request"
        description={rejectBooking ? `Reject ${rejectBooking.id} for ${rejectBooking.farmerName}` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setRejectBooking(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleConfirmReject} className="btn-danger">
              Reject Booking
            </button>
          </>
        }
      >
        <FormTextarea
          label="Reason (shared with farmer)"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="e.g. Overlapping confirmed slot, or machine under maintenance."
        />
      </Modal>
    </div>
  );
}
