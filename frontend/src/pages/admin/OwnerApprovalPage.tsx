import { useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { Modal } from '@/components/common/Modal';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { OwnerRegistrationRequest } from '@/types';
import { formatDate } from '@/utils/format';

export function OwnerApprovalPage() {
  const { user: currentAdmin } = useAuth();
  const { ownerRequests, reviewOwnerRequest, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedRequest, setSelectedRequest] = useState<OwnerRegistrationRequest | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const filtered = ownerRequests.filter(
    (req) => statusFilter === 'ALL' || req.status === statusFilter
  );

  const openDecision = (req: OwnerRegistrationRequest, decision: 'APPROVED' | 'REJECTED') => {
    setSelectedRequest(req);
    setReviewDecision(decision);
    setReviewNotes('');
  };

  const handleConfirmDecision = () => {
    if (!selectedRequest || !reviewDecision || !currentAdmin) return;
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

  const columns: DataTableColumn<OwnerRegistrationRequest>[] = [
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
      render: (row) => <span className="text-xs font-medium text-slate-800">{row.fleetSizeEstimate} unit(s)</span>,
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Approvals"
        description="Review rental business registration requests and approve or reject onboarding."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Queue" showDot={false} /> : undefined}
      />

      <div className="card flex items-center justify-between gap-3 p-4">
        <p className="text-xs text-slate-600">
          Showing <strong>{filtered.length}</strong> owner registration request(s).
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
        data={filtered}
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
        description={selectedRequest ? `Applicant: ${selectedRequest.applicantName} (${selectedRequest.id})` : undefined}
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
                onClick={handleConfirmDecision}
                className={reviewDecision === 'APPROVED' ? 'btn-primary' : 'btn-danger'}
              >
                Confirm {reviewDecision === 'APPROVED' ? 'Approval' : 'Rejection'}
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
                <dd className="font-medium text-slate-800">{selectedRequest.gstOrRegNumber ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Email / Phone</dt>
                <dd className="text-slate-800">
                  {selectedRequest.email} · {selectedRequest.phone}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Estimated Fleet Size</dt>
                <dd className="font-medium text-slate-800">{selectedRequest.fleetSizeEstimate} machine(s)</dd>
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
