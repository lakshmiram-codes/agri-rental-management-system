import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CalendarCheck, Check, Eye, RefreshCw, UserPlus, X } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Pagination } from '@/components/common/Pagination';
import { Modal } from '@/components/common/Modal';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { bookingService, farmerService, ownerService } from '@/services';
import type {
  ApiError,
  BackendBookingResponse,
  Booking,
  BookingStatus,
  OperatorProfileResponse,
  WorkVerificationResponse,
} from '@/types';
import { formatCurrency, formatDate, formatDateTime, formatTime } from '@/utils/format';

const PAGE_SIZE = 10;

function toMinutes(time24: string): number {
  const parts = time24.split(':');
  return Number(parts[0] ?? 0) * 60 + Number(parts[1] ?? 0);
}

function findConfirmedOverlap(candidate: Booking, allBookings: ReadonlyArray<Booking>): Booking | undefined {
  const startA = toMinutes(candidate.startTime);
  const endA = startA + candidate.durationHours * 60;

  return allBookings.find((other) => {
    if (
      other.id === candidate.id ||
      other.ownerId !== candidate.ownerId ||
      other.equipmentId !== candidate.equipmentId ||
      other.scheduledDate !== candidate.scheduledDate ||
      !['APPROVED', 'SCHEDULED', 'ASSIGNED', 'IN_PROGRESS'].includes(other.status)
    ) {
      return false;
    }
    const startB = toMinutes(other.startTime);
    const endB = startB + other.durationHours * 60;
    return startA < endB && startB < endA;
  });
}

interface OwnerBookingRow {
  id: string;
  reference: string;
  bookingType: string;
  farmerName: string;
  fieldLabel: string;
  equipmentName: string;
  scheduleMain: string;
  scheduleSub: string;
  operatorOrUnit: string;
  estimatedCost: number;
  status: BookingStatus;
  hasPreviewOverlap: boolean;
  rawPreview?: Booking;
  rawBackend?: BackendBookingResponse;
}

export function BookingManagementPage() {
  const { user } = useAuth();
  const { bookings, operators, updateBookingStatus, assignOperatorToBooking, isPreviewMode } =
    useAppData();
  const { toast } = useToastContext();

  const [liveBookings, setLiveBookings] = useState<BackendBookingResponse[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [liveTotalPages, setLiveTotalPages] = useState(1);
  const [livePage, setLivePage] = useState(1);
  const [liveOperators, setLiveOperators] = useState<OperatorProfileResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [assignTarget, setAssignTarget] = useState<OwnerBookingRow | null>(null);
  const [selectedOperatorId, setSelectedOperatorId] = useState('');
  const [rejectTarget, setRejectTarget] = useState<OwnerBookingRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [conflictBlock, setConflictBlock] = useState<{
    candidate: Booking;
    blocker: Booking;
  } | null>(null);
  const [verificationModal, setVerificationModal] = useState<WorkVerificationResponse | null>(null);
  const [loadingVerification, setLoadingVerification] = useState(false);

  const loadLiveData = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [bkRes, opRes] = await Promise.all([
        bookingService.getOwnerBookings({
          status: statusFilter !== 'ALL' ? (statusFilter as BookingStatus) : undefined,
          page: Math.max(0, livePage - 1),
          size: PAGE_SIZE,
        }),
        ownerService.getOperators(),
      ]);
      setLiveBookings(bkRes.data.items);
      setLiveTotal(bkRes.data.total);
      setLiveTotalPages(Math.max(1, bkRes.data.totalPages));
      setLiveOperators(opRes.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load owner bookings.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode, statusFilter, livePage]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveData();
    }
  }, [isPreviewMode, user, loadLiveData]);

  const myPreviewBookings = useMemo(
    () => (isPreviewMode ? bookings.filter((b) => b.ownerId === user?.id) : []),
    [isPreviewMode, bookings, user?.id]
  );

  const myPreviewOperators = useMemo(
    () =>
      isPreviewMode
        ? operators.filter((op) => op.ownerId === user?.id && op.status === 'ACTIVE')
        : [],
    [isPreviewMode, operators, user?.id]
  );

  const rows = useMemo<OwnerBookingRow[]>(() => {
    if (isPreviewMode) {
      return myPreviewBookings.map((bk) => ({
        id: bk.id,
        reference: bk.id,
        bookingType: bk.bookingType,
        farmerName: bk.farmerName,
        fieldLabel: bk.fieldName,
        equipmentName: bk.equipmentName,
        scheduleMain: formatDate(bk.scheduledDate),
        scheduleSub: `${formatTime(bk.startTime)} (${bk.durationHours}h)`,
        operatorOrUnit: bk.assignedOperatorName ?? 'Unassigned',
        estimatedCost: bk.estimatedCost,
        status: bk.status,
        hasPreviewOverlap:
          bk.status === 'PENDING' && Boolean(findConfirmedOverlap(bk, myPreviewBookings)),
        rawPreview: bk,
      }));
    }

    return liveBookings.map((bk) => ({
      id: bk.id,
      reference: bk.bookingReference,
      bookingType: bk.bookingType,
      farmerName: bk.farmerName,
      fieldLabel: bk.fieldLocation,
      equipmentName: bk.equipmentName,
      scheduleMain: formatDate(bk.startDateTime),
      scheduleSub: `${formatDateTime(bk.startDateTime)} (${Number(bk.durationHours)}h)`,
      operatorOrUnit: bk.assignedUnitNumber ? `Unit #${bk.assignedUnitNumber}` : 'Unassigned',
      estimatedCost: Number(bk.estimatedCost),
      status: bk.status,
      hasPreviewOverlap: false,
      rawBackend: bk,
    }));
  }, [isPreviewMode, myPreviewBookings, liveBookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((bk) => {
      if (q && !`${bk.reference} ${bk.farmerName} ${bk.equipmentName} ${bk.fieldLabel}`.toLowerCase().includes(q)) {
        return false;
      }
      if (isPreviewMode && statusFilter !== 'ALL' && bk.status !== statusFilter) return false;
      return true;
    });
  }, [rows, search, statusFilter, isPreviewMode]);

  if (!user) return null;

  const handleApprove = async (row: OwnerBookingRow) => {
    if (!isPreviewMode) {
      setActionBusy(true);
      try {
        const res = await bookingService.approveBooking(row.id);
        setLiveBookings((prev) => prev.map((b) => (b.id === row.id ? res.data : b)));
        toast.success(
          'Booking approved',
          `${res.data.bookingReference} approved (Unit #${res.data.assignedUnitNumber ?? 1}).`
        );
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error(
          apiErr.statusCode === 409 ? 'Approval blocked — slot conflict/shortage' : 'Approval failed',
          apiErr.message
        );
      } finally {
        setActionBusy(false);
      }
      return;
    }

    const bk = row.rawPreview;
    if (!bk) return;
    const overlap = findConfirmedOverlap(bk, myPreviewBookings);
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

  const handleSchedule = async (row: OwnerBookingRow) => {
    setActionBusy(true);
    try {
      const res = await bookingService.scheduleBooking(row.id);
      setLiveBookings((prev) => prev.map((b) => (b.id === row.id ? res.data : b)));
      toast.success('Booking scheduled', `${res.data.bookingReference} moved to SCHEDULED.`);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Unable to schedule booking', apiErr.message);
    } finally {
      setActionBusy(false);
    }
  };

  const openAssignModal = (row: OwnerBookingRow) => {
    if (isPreviewMode && row.rawPreview) {
      const overlap = findConfirmedOverlap(row.rawPreview, myPreviewBookings);
      if (overlap) {
        setConflictBlock({ candidate: row.rawPreview, blocker: overlap });
        toast.error(
          'Overlap detected — scheduling blocked',
          `${row.rawPreview.id} conflicts with confirmed booking ${overlap.id}.`
        );
        return;
      }
      setSelectedOperatorId(row.rawPreview.assignedOperatorId ?? myPreviewOperators[0]?.id ?? '');
    } else {
      setSelectedOperatorId(liveOperators[0]?.id ?? '');
    }
    setAssignTarget(row);
  };

  const handleConfirmAssign = async () => {
    if (!assignTarget || !selectedOperatorId) return;

    if (!isPreviewMode) {
      setActionBusy(true);
      try {
        await bookingService.assignOperator(assignTarget.id, selectedOperatorId);
        await loadLiveData();
        toast.success(
          'Operator assigned',
          `${assignTarget.reference} transitioned to ASSIGNED.`
        );
        setAssignTarget(null);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Operator assignment failed', apiErr.message);
      } finally {
        setActionBusy(false);
      }
      return;
    }

    assignOperatorToBooking(assignTarget.id, selectedOperatorId, user.fullName);
    toast.success(
      'Operator assigned & job scheduled',
      `${assignTarget.id} updated in local preview state.`
    );
    setAssignTarget(null);
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    if (!isPreviewMode) {
      if (!rejectReason.trim()) {
        toast.warning('Provide a rejection reason.');
        return;
      }
      setActionBusy(true);
      try {
        const res = await bookingService.rejectBooking(rejectTarget.id, {
          reason: rejectReason.trim(),
        });
        setLiveBookings((prev) => prev.map((b) => (b.id === rejectTarget.id ? res.data : b)));
        toast.info('Booking rejected', `${res.data.bookingReference} marked REJECTED.`);
        setRejectTarget(null);
        setRejectReason('');
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Rejection failed', apiErr.message);
      } finally {
        setActionBusy(false);
      }
      return;
    }

    updateBookingStatus(
      rejectTarget.id,
      'REJECTED',
      'Rejected by owner (sample)',
      user.fullName,
      rejectReason.trim() || 'Unavailable at requested time slot.'
    );
    toast.info('Booking rejected', `${rejectTarget.id} marked Rejected.`);
    setRejectTarget(null);
    setRejectReason('');
  };

  const handleViewVerification = async (bookingId: string) => {
    setLoadingVerification(true);
    try {
      const res = await farmerService.getWorkVerification(bookingId);
      setVerificationModal(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Verification details unavailable', apiErr.message);
    } finally {
      setLoadingVerification(false);
    }
  };

  const operatorOptions = isPreviewMode
    ? myPreviewOperators.map((op) => ({
        value: op.id,
        label: `${op.fullName} (${op.availability})`,
      }))
    : liveOperators.map((op) => ({
        value: op.id,
        label: `${op.fullName} (${op.availabilityStatus})`,
      }));

  const columns: DataTableColumn<OwnerBookingRow>[] = [
    {
      key: 'id',
      header: 'Booking',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.reference}</p>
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
          <p className="text-xs text-slate-500">{row.fieldLabel}</p>
        </div>
      ),
    },
    {
      key: 'equipment',
      header: 'Equipment & Slot',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-900">{row.equipmentName}</p>
          <p className="text-slate-500">{row.scheduleMain} · {row.scheduleSub}</p>
          {row.hasPreviewOverlap && (
            <span className="mt-1 inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Overlaps confirmed slot
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'operator',
      header: isPreviewMode ? 'Operator' : 'Unit',
      render: (row) => <span className="text-xs text-slate-700">{row.operatorOrUnit}</span>,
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
                disabled={actionBusy}
                onClick={() => void handleApprove(row)}
                className="btn-primary px-2.5 py-1.5 text-xs"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Approve
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => {
                  setRejectTarget(row);
                  setRejectReason('');
                }}
                className="btn-secondary px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Reject
              </button>
            </>
          )}
          {!isPreviewMode && row.status === 'APPROVED' && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void handleSchedule(row)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Schedule
            </button>
          )}
          {['APPROVED', 'SCHEDULED'].includes(row.status) && (
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => openAssignModal(row)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Assign Operator
            </button>
          )}
          {!isPreviewMode && ['COMPLETED', 'VERIFIED', 'DISPUTED'].includes(row.status) && (
            <button
              type="button"
              disabled={loadingVerification}
              onClick={() => void handleViewVerification(row.id)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Verification
            </button>
          )}
        </div>
      ),
    },
  ];

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading owner bookings..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking Management"
        description="Approve, reject, schedule, and assign operators to bookings. Overlapping reservations are prevented transactionally."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Bookings" showDot={false} />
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
            onClick={() => void loadLiveData()}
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
            placeholder="Search booking ID, farmer, equipment..."
          />
        </div>
        <FilterDropdown
          label="Status"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            if (!isPreviewMode) setLivePage(1);
          }}
          allLabel="All Statuses"
          options={[
            { value: 'PENDING', label: 'Pending' },
            { value: 'APPROVED', label: 'Approved' },
            { value: 'SCHEDULED', label: 'Scheduled' },
            { value: 'ASSIGNED', label: 'Assigned' },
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
        footer={
          !isPreviewMode ? (
            <Pagination
              currentPage={livePage}
              totalPages={liveTotalPages}
              totalItems={liveTotal}
              startIndex={liveTotal === 0 ? 0 : (livePage - 1) * PAGE_SIZE + 1}
              endIndex={Math.min(livePage * PAGE_SIZE, liveTotal)}
              onPageChange={setLivePage}
            />
          ) : undefined
        }
      />

      {/* Conflict Block Modal (preview) */}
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
                Requested <strong>{conflictBlock.candidate.id}</strong> (
                {conflictBlock.candidate.scheduledDate} at {formatTime(conflictBlock.candidate.startTime)},{' '}
                {conflictBlock.candidate.durationHours}h) overlaps with confirmed booking{' '}
                <strong>{conflictBlock.blocker.id}</strong> ({conflictBlock.blocker.farmerName},{' '}
                {formatTime(conflictBlock.blocker.startTime)}, {conflictBlock.blocker.durationHours}h).
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Operator Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title="Assign Operator"
        description={
          assignTarget ? `${assignTarget.reference} · ${assignTarget.equipmentName}` : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setAssignTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmAssign()}
              disabled={!selectedOperatorId || actionBusy}
              className="btn-primary"
            >
              {actionBusy ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </>
        }
      >
        <FormSelect
          label="Select Operator"
          value={selectedOperatorId}
          onChange={(e) => setSelectedOperatorId(e.target.value)}
          options={operatorOptions}
          placeholder={operatorOptions.length === 0 ? 'No active operators available' : undefined}
        />
      </Modal>

      {/* Reject Booking Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Booking Request"
        description={
          rejectTarget ? `Reject ${rejectTarget.reference} for ${rejectTarget.farmerName}` : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setRejectTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void handleConfirmReject()}
              className="btn-danger"
            >
              {actionBusy ? 'Rejecting...' : 'Reject Booking'}
            </button>
          </>
        }
      >
        <FormTextarea
          label="Reason (shared with farmer)"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="e.g. Overlapping confirmed slot, or machine under maintenance."
          required={!isPreviewMode}
        />
      </Modal>

      {/* Owner Work Verification Inspection Modal */}
      <Modal
        open={Boolean(verificationModal)}
        onClose={() => setVerificationModal(null)}
        title={
          verificationModal
            ? `Work Verification — ${verificationModal.bookingReference}`
            : 'Work Verification'
        }
        description="Read-only operator metrics & farmer verification status."
        size="md"
        footer={
          <button
            type="button"
            onClick={() => setVerificationModal(null)}
            className="btn-secondary"
          >
            Close
          </button>
        }
      >
        {verificationModal && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-600">Verification Status</span>
              <StatusBadge status={verificationModal.verificationStatus} />
            </div>
            {verificationModal.executionRecord ? (
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
                <div>
                  <dt className="text-slate-400">Working Hours</dt>
                  <dd className="font-semibold text-slate-900">
                    {Number(verificationModal.executionRecord.workingHours)} hrs
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Area Covered</dt>
                  <dd className="font-semibold text-slate-900">
                    {Number(verificationModal.executionRecord.areaCovered)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Diesel Used</dt>
                  <dd className="font-semibold text-slate-900">
                    {Number(verificationModal.executionRecord.dieselConsumptionLiters)} L
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Start Meter</dt>
                  <dd className="font-medium text-slate-800">
                    {Number(verificationModal.executionRecord.startMeterReading)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">End Meter</dt>
                  <dd className="font-medium text-slate-800">
                    {Number(verificationModal.executionRecord.endMeterReading)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-slate-500">No execution record submitted yet.</p>
            )}
            {verificationModal.verificationNotes && (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-emerald-800">
                <strong>Verification Notes:</strong> {verificationModal.verificationNotes}
              </p>
            )}
            {verificationModal.disputeReason && (
              <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-800">
                <strong>Dispute Reason:</strong> {verificationModal.disputeReason}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
