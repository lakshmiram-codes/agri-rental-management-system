import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, Eye, RefreshCw, X } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { adminService } from '@/services';
import type {
  ApiError,
  ApprovalStatus,
  OwnerApprovalResponse,
  OwnerRegistrationRequest,
} from '@/types';
import { formatDate } from '@/utils/format';

interface ApprovalRow {
  id: string;
  applicantName: string;
  businessName: string;
  email: string;
  phone: string;
  serviceArea: string;
  businessAddress: string;
  gstOrRegNumber?: string | null;
  fleetSizeEstimate: number;
  submittedAt: string;
  status: ApprovalStatus;
  reviewNotes?: string | null;
}

function mapPreviewApproval(req: OwnerRegistrationRequest): ApprovalRow {
  return {
    id: req.id,
    applicantName: req.applicantName,
    businessName: req.businessName,
    email: req.email,
    phone: req.phone,
    serviceArea: req.serviceArea,
    businessAddress: req.businessAddress,
    gstOrRegNumber: req.gstOrRegNumber,
    fleetSizeEstimate: req.fleetSizeEstimate,
    submittedAt: req.submittedAt,
    status: req.status,
    reviewNotes: req.reviewNotes,
  };
}

function mapBackendApproval(req: OwnerApprovalResponse): ApprovalRow {
  return {
    id: req.ownerProfileId,
    applicantName: req.applicantName,
    businessName: req.businessName ?? `${req.applicantName} Rentals`,
    email: req.email,
    phone: req.phone,
    serviceArea: req.serviceArea ?? '—',
    businessAddress: req.businessAddress ?? '—',
    gstOrRegNumber: req.gstOrRegNumber,
    fleetSizeEstimate: req.fleetSizeEstimate ?? 0,
    submittedAt: req.submittedAt,
    status: req.status,
    reviewNotes: req.reviewNotes,
  };
}

export function OwnerApprovalPage() {
  const { user: currentAdmin } = useAuth();
  const { ownerRequests, reviewOwnerRequest, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveApprovals, setLiveApprovals] = useState<OwnerApprovalResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRow | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const loadLiveApprovals = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getOwnerApprovals(
        statusFilter !== 'ALL' ? (statusFilter as ApprovalStatus) : undefined
      );
      setLiveApprovals(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load owner approval requests.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode, statusFilter]);

  useEffect(() => {
    if (!isPreviewMode) {
      void loadLiveApprovals();
    }
  }, [isPreviewMode, loadLiveApprovals]);

  const rows: ApprovalRow[] = isPreviewMode
    ? ownerRequests
        .filter((req) => statusFilter === 'ALL' || req.status === statusFilter)
        .map(mapPreviewApproval)
    : liveApprovals.map(mapBackendApproval);

  const openDecision = (req: ApprovalRow, decision: 'APPROVED' | 'REJECTED') => {
    setSelectedRequest(req);
    setReviewDecision(decision);
    setReviewNotes('');
  };

  const handleConfirmDecision = async () => {
    if (!selectedRequest || !reviewDecision || !currentAdmin) return;

    if (!isPreviewMode) {
      setSubmitting(true);
      try {
        const res =
          reviewDecision === 'APPROVED'
            ? await adminService.approveOwner(
                selectedRequest.id,
                reviewNotes.trim() || undefined
              )
            : await adminService.rejectOwner(
                selectedRequest.id,
                reviewNotes.trim() || undefined
              );
        setLiveApprovals((prev) =>
          prev.map((a) => (a.ownerProfileId === selectedRequest.id ? res.data : a))
        );
        toast.success(
          `Owner ${reviewDecision.toLowerCase()}`,
          `${selectedRequest.businessName} updated atomically.`
        );
        setSelectedRequest(null);
        setReviewDecision(null);
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Review failed', apiErr.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    reviewOwnerRequest(
      selectedRequest.id,
      reviewDecision,
      reviewNotes.trim() || `${reviewDecision} during sample review.`,
      currentAdmin.fullName
    );
    toast.success(
      `Application ${reviewDecision.toLowerCase()}`,
      `${selectedRequest.businessName} updated in local preview state and logged.`
    );
    setSelectedRequest(null);
    setReviewDecision(null);
  };

  const columns: DataTableColumn<ApprovalRow>[] = [
    {
      key: 'business',
      header: 'Business & Applicant',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.businessName}</p>
          <p className="text-xs text-slate-500">
            {row.applicantName} · {row.email}
          </p>
        </div>
      ),
    },
    {
      key: 'area',
      header: 'Service Area',
      render: (row) => <span className="text-xs text-slate-700">{row.serviceArea}</span>,
    },
    {
      key: 'fleet',
      header: 'Est. Fleet',
      render: (row) => (
        <span className="text-xs font-medium text-slate-800">{row.fleetSizeEstimate} unit(s)</span>
      ),
    },
    {
      key: 'submitted',
      header: 'Submitted',
      render: (row) => <span className="text-xs text-slate-600">{formatDate(row.submittedAt)}</span>,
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
          <button
            type="button"
            onClick={() => {
              setSelectedRequest(row);
              setReviewDecision(null);
            }}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Details
          </button>
          {row.status === 'PENDING' && (
            <>
              <button
                type="button"
                onClick={() => openDecision(row, 'APPROVED')}
                className="btn-primary px-2.5 py-1.5 text-xs"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => openDecision(row, 'REJECTED')}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Reject
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading owner approval queue..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Approvals"
        description="Review rental business registration requests and approve or reject onboarding."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Queue" showDot={false} />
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
            onClick={() => void loadLiveApprovals()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="card flex items-center justify-between gap-3 p-4">
        <p className="text-xs text-slate-600">
          Showing <strong>{rows.length}</strong> owner registration request(s).
        </p>
        <FilterDropdown
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          allLabel="All Requests"
          options={[
            { value: 'PENDING', label: 'Pending' },
            { value: 'APPROVED', label: 'Approved' },
            { value: 'REJECTED', label: 'Rejected' },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        keyExtractor={(row) => row.id}
        emptyTitle="No owner applications found"
      />

      <Modal
        open={Boolean(selectedRequest)}
        onClose={() => {
          setSelectedRequest(null);
          setReviewDecision(null);
        }}
        title={
          reviewDecision
            ? `${reviewDecision === 'APPROVED' ? 'Approve' : 'Reject'} Owner Request`
            : selectedRequest?.businessName ?? 'Request Details'
        }
        description={
          selectedRequest
            ? `Applicant: ${selectedRequest.applicantName} (${selectedRequest.id})`
            : undefined
        }
        size="md"
        footer={
          reviewDecision ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedRequest(null);
                  setReviewDecision(null);
                }}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmDecision()}
                className={reviewDecision === 'APPROVED' ? 'btn-primary' : 'btn-danger'}
              >
                {submitting
                  ? 'Saving...'
                  : `Confirm ${reviewDecision === 'APPROVED' ? 'Approval' : 'Rejection'}`}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedRequest(null)}
              className="btn-secondary"
            >
              Close
            </button>
          )
        }
      >
        {selectedRequest && (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-400">Business Name</dt>
                <dd className="font-semibold text-slate-900">{selectedRequest.businessName}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Registration / GST</dt>
                <dd className="font-medium text-slate-800">
                  {selectedRequest.gstOrRegNumber ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Email / Phone</dt>
                <dd className="text-slate-800">
                  {selectedRequest.email} · {selectedRequest.phone}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Estimated Fleet Size</dt>
                <dd className="font-medium text-slate-800">
                  {selectedRequest.fleetSizeEstimate} machine(s)
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-400">Service Area & Address</dt>
                <dd className="text-slate-800">
                  {selectedRequest.serviceArea} — {selectedRequest.businessAddress}
                </dd>
              </div>
            </dl>

            {selectedRequest.reviewNotes && !reviewDecision && (
              <p className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
                <strong>Review Notes:</strong> {selectedRequest.reviewNotes}
              </p>
            )}

            {reviewDecision && (
              <FormTextarea
                label="Review Notes"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={
                  reviewDecision === 'APPROVED'
                    ? 'Optional onboarding note...'
                    : 'Reason for rejecting this application...'
                }
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
