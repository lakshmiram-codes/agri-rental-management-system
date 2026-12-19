import { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileImage } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { Job } from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';

export function WorkVerificationPage() {
  const { user } = useAuth();
  const { jobs, verifyOrDisputeJob, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [actionType, setActionType] = useState<'VERIFIED' | 'DISPUTED'>('VERIFIED');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const farmerJobs = jobs.filter(
    (j) => j.farmerId === user.id && j.status === 'COMPLETED'
  );

  const openActionModal = (job: Job, decision: 'VERIFIED' | 'DISPUTED') => {
    setActiveJob(job);
    setActionType(decision);
    setNote('');
    setError(null);
  };

  const handleSubmit = () => {
    if (!activeJob) return;
    if (actionType === 'DISPUTED' && note.trim().length < 8) {
      setError('Please describe the issue (at least 8 characters) to raise a dispute.');
      return;
    }
    verifyOrDisputeJob(
      activeJob.id,
      actionType,
      note.trim() || 'Work verified by farmer (sample).',
      user.fullName
    );
    toast.success(
      actionType === 'VERIFIED' ? 'Work verified' : 'Dispute raised',
      `Job ${activeJob.id} updated in local preview state.`
    );
    setActiveJob(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Work Verification"
        description="Review operator-recorded working hours, meter readings, area covered, and diesel usage before confirming completion."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Jobs" showDot={false} /> : undefined}
      />

      {farmerJobs.length === 0 ? (
        <EmptyState
          title="No completed jobs to verify"
          description="Once an operator finishes an assigned job and submits completion metrics, it will appear here for review."
        />
      ) : (
        <div className="space-y-5">
          {farmerJobs.map((job) => {
            const metrics = job.completionMetrics;
            const awaitingReview = job.verificationStatus === 'PENDING_REVIEW';

            return (
              <SectionCard
                key={job.id}
                title={`${job.equipmentName} — ${job.bookingId}`}
                description={`Operator: ${job.operatorName} · ${job.fieldLocation} · ${formatDate(job.scheduledDate)}`}
                actions={
                  <StatusBadge status={job.verificationStatus ?? 'PENDING_REVIEW'} />
                }
              >
                {metrics ? (
                  <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-5">
                    <div>
                      <dt className="text-slate-400">Working Hours</dt>
                      <dd className="mt-0.5 text-sm font-bold text-slate-900">
                        {metrics.workingHours} hrs
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Start Meter</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {metrics.startMeterReading}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">End Meter</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {metrics.endMeterReading}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Area Covered</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {metrics.areaCoveredAcres} acres
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Diesel Used</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {metrics.dieselConsumptionLiters} L
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-xs text-slate-500">No completion metrics attached.</p>
                )}

                {metrics?.workNotes && (
                  <p className="mt-3 text-sm text-slate-700">
                    <strong className="text-slate-900">Operator Notes:</strong> {metrics.workNotes}
                  </p>
                )}

                {metrics && metrics.evidenceFileNames.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-medium text-slate-500">Evidence files (sample labels):</span>
                    {metrics.evidenceFileNames.map((fileName) => (
                      <span
                        key={fileName}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5"
                      >
                        <FileImage className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                        {fileName}
                      </span>
                    ))}
                  </div>
                )}

                {job.verificationStatus === 'VERIFIED' && (
                  <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                    <strong>Verified</strong>
                    {job.verifiedAt ? ` on ${formatDateTime(job.verifiedAt)}` : ''}
                    {job.verificationNotes ? ` — ${job.verificationNotes}` : ''}
                  </div>
                )}

                {job.verificationStatus === 'DISPUTED' && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                    <strong>Disputed:</strong> {job.disputeReason}
                  </div>
                )}

                {awaitingReview && (
                  <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => openActionModal(job, 'DISPUTED')}
                      className="btn-secondary text-red-600 hover:border-red-200 hover:bg-red-50"
                    >
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      Raise Dispute
                    </button>
                    <button
                      type="button"
                      onClick={() => openActionModal(job, 'VERIFIED')}
                      className="btn-primary"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Confirm Work Completed
                    </button>
                  </div>
                )}
              </SectionCard>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(activeJob)}
        onClose={() => setActiveJob(null)}
        title={actionType === 'VERIFIED' ? 'Confirm Work Completion' : 'Raise a Work Dispute'}
        description={activeJob ? `${activeJob.equipmentName} (${activeJob.bookingId})` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setActiveJob(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className={actionType === 'VERIFIED' ? 'btn-primary' : 'btn-danger'}
            >
              {actionType === 'VERIFIED' ? 'Confirm & Verify' : 'Submit Dispute'}
            </button>
          </>
        }
      >
        <FormTextarea
          label={actionType === 'VERIFIED' ? 'Verification Notes (optional)' : 'Reason for Dispute'}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setError(null);
          }}
          placeholder={
            actionType === 'VERIFIED'
              ? 'e.g. Work matches agreed acreage and quality.'
              : 'Explain discrepancies in hours, area covered, or work quality...'
          }
          required={actionType === 'DISPUTED'}
          error={error ?? undefined}
        />
      </Modal>
    </div>
  );
}
