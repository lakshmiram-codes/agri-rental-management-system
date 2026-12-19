import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, FileImage, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { bookingService, farmerService } from '@/services';
import type {
  ApiError,
  BackendBookingResponse,
  Job,
  WorkVerificationResponse,
} from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';

interface LiveVerificationItem {
  booking: BackendBookingResponse;
  verification: WorkVerificationResponse;
}

export function WorkVerificationPage() {
  const { user } = useAuth();
  const { jobs, verifyOrDisputeJob, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveItems, setLiveItems] = useState<LiveVerificationItem[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [activePreviewJob, setActivePreviewJob] = useState<Job | null>(null);
  const [activeLiveItem, setActiveLiveItem] = useState<LiveVerificationItem | null>(null);
  const [actionType, setActionType] = useState<'VERIFIED' | 'DISPUTED'>('VERIFIED');
  const [note, setNote] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const loadLiveVerifications = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const bookingsRes = await bookingService.getBookings({ page: 0, size: 50 });
      const candidates = bookingsRes.data.items.filter((bk) =>
        ['COMPLETED', 'VERIFIED', 'DISPUTED'].includes(bk.status)
      );
      const settled = await Promise.allSettled(
        candidates.map(async (bk) => {
          const verRes = await farmerService.getWorkVerification(bk.id);
          return { booking: bk, verification: verRes.data };
        })
      );
      const loaded = settled
        .filter((r): r is PromiseFulfilledResult<LiveVerificationItem> => r.status === 'fulfilled')
        .map((r) => r.value);
      setLiveItems(loaded);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load completed jobs for verification.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveVerifications();
    }
  }, [isPreviewMode, user, loadLiveVerifications]);

  if (!user) return null;

  const farmerJobs = isPreviewMode
    ? jobs.filter((j) => j.farmerId === user.id && j.status === 'COMPLETED')
    : [];

  const openPreviewModal = (job: Job, decision: 'VERIFIED' | 'DISPUTED') => {
    setActivePreviewJob(job);
    setActiveLiveItem(null);
    setActionType(decision);
    setNote('');
    setModalError(null);
  };

  const openLiveModal = (item: LiveVerificationItem, decision: 'VERIFIED' | 'DISPUTED') => {
    setActiveLiveItem(item);
    setActivePreviewJob(null);
    setActionType(decision);
    setNote('');
    setModalError(null);
  };

  const handleSubmit = async () => {
    if (actionType === 'DISPUTED' && note.trim().length < 8) {
      setModalError('Please describe the issue (at least 8 characters) to raise a dispute.');
      return;
    }

    if (!isPreviewMode && activeLiveItem) {
      setSubmitting(true);
      try {
        if (actionType === 'VERIFIED') {
          await farmerService.verifyWork(activeLiveItem.booking.id, {
            notes: note.trim() || undefined,
          });
          toast.success(
            'Work verified',
            `Booking ${activeLiveItem.booking.bookingReference} confirmed as VERIFIED.`
          );
        } else {
          await farmerService.raiseDispute(activeLiveItem.booking.id, {
            reason: note.trim(),
          });
          toast.info(
            'Dispute submitted',
            `Booking ${activeLiveItem.booking.bookingReference} marked DISPUTED.`
          );
        }
        setActiveLiveItem(null);
        await loadLiveVerifications();
      } catch (err) {
        const apiErr = err as ApiError;
        setModalError(apiErr.message || 'Unable to submit work verification.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!activePreviewJob) return;
    verifyOrDisputeJob(
      activePreviewJob.id,
      actionType,
      note.trim() || 'Work verified by farmer (sample).',
      user.fullName
    );
    toast.success(
      actionType === 'VERIFIED' ? 'Work verified' : 'Dispute raised',
      `Job ${activePreviewJob.id} updated in local preview state.`
    );
    setActivePreviewJob(null);
  };

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading work verification queue..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Work Verification"
        description="Review operator-recorded working hours, meter readings, area covered, and diesel usage before confirming completion."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Jobs" showDot={false} />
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
            onClick={() => void loadLiveVerifications()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!isPreviewMode ? (
        liveItems.length === 0 ? (
          <EmptyState
            title="No completed jobs to verify"
            description="Once an operator finishes an assigned job and submits completion metrics, it will appear here for review."
          />
        ) : (
          <div className="space-y-5">
            {liveItems.map((item) => {
              const { booking, verification } = item;
              const record = verification.executionRecord;
              const awaitingReview = verification.verificationStatus === 'PENDING_REVIEW';

              return (
                <SectionCard
                  key={booking.id}
                  title={`${booking.equipmentName} — ${booking.bookingReference}`}
                  description={`${booking.fieldLocation} · ${formatDate(booking.startDateTime)}`}
                  actions={<StatusBadge status={verification.verificationStatus} />}
                >
                  {record ? (
                    <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-5">
                      <div>
                        <dt className="text-slate-400">Working Hours</dt>
                        <dd className="mt-0.5 text-sm font-bold text-slate-900">
                          {Number(record.workingHours)} hrs
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Start Meter</dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">
                          {Number(record.startMeterReading)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">End Meter</dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">
                          {Number(record.endMeterReading)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Area Covered</dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">
                          {Number(record.areaCovered)} {booking.areaUnit || 'acres'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Diesel Used</dt>
                        <dd className="mt-0.5 font-semibold text-slate-800">
                          {Number(record.dieselConsumptionLiters)} L
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-xs text-slate-500">No completion metrics attached.</p>
                  )}

                  {record?.workNotes && (
                    <p className="mt-3 text-sm text-slate-700">
                      <strong className="text-slate-900">Operator Notes:</strong> {record.workNotes}
                    </p>
                  )}

                  {record && record.evidence.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-medium text-slate-500">Evidence files:</span>
                      {record.evidence.map((ev) => (
                        <span
                          key={ev.id}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5"
                        >
                          <FileImage className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                          {ev.fileName}
                        </span>
                      ))}
                    </div>
                  )}

                  {verification.verificationStatus === 'VERIFIED' && (
                    <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                      <strong>Verified</strong>
                      {verification.verifiedAt ? ` on ${formatDateTime(verification.verifiedAt)}` : ''}
                      {verification.verificationNotes ? ` — ${verification.verificationNotes}` : ''}
                    </div>
                  )}

                  {verification.verificationStatus === 'DISPUTED' && (
                    <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <strong>Disputed:</strong> {verification.disputeReason}
                    </div>
                  )}

                  {awaitingReview && (
                    <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => openLiveModal(item, 'DISPUTED')}
                        className="btn-secondary text-red-600 hover:bg-red-50 hover:border-red-200"
                      >
                        Raise Dispute
                      </button>
                      <button
                        type="button"
                        onClick={() => openLiveModal(item, 'VERIFIED')}
                        className="btn-primary"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Verify Work Completed
                      </button>
                    </div>
                  )}
                </SectionCard>
              );
            })}
          </div>
        )
      ) : farmerJobs.length === 0 ? (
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
                actions={<StatusBadge status={job.verificationStatus ?? 'PENDING_REVIEW'} />}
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
                      onClick={() => openPreviewModal(job, 'DISPUTED')}
                      className="btn-secondary text-red-600 hover:bg-red-50 hover:border-red-200"
                    >
                      Raise Dispute
                    </button>
                    <button
                      type="button"
                      onClick={() => openPreviewModal(job, 'VERIFIED')}
                      className="btn-primary"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Verify Work Completed
                    </button>
                  </div>
                )}
              </SectionCard>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(activePreviewJob || activeLiveItem)}
        onClose={() => {
          setActivePreviewJob(null);
          setActiveLiveItem(null);
        }}
        title={actionType === 'VERIFIED' ? 'Confirm Work Verification' : 'Raise Work Dispute'}
        description={
          activeLiveItem
            ? `${activeLiveItem.booking.equipmentName} · ${activeLiveItem.booking.bookingReference}`
            : activePreviewJob
              ? `${activePreviewJob.equipmentName} · ${activePreviewJob.bookingId}`
              : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setActivePreviewJob(null);
                setActiveLiveItem(null);
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className={actionType === 'VERIFIED' ? 'btn-primary' : 'btn-danger'}
            >
              {submitting
                ? 'Submitting...'
                : actionType === 'VERIFIED'
                  ? 'Confirm Verified'
                  : 'Submit Dispute'}
            </button>
          </>
        }
      >
        <FormTextarea
          label={actionType === 'VERIFIED' ? 'Verification Note (optional)' : 'Dispute Reason'}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setModalError(null);
          }}
          placeholder={
            actionType === 'VERIFIED'
              ? 'e.g. Acreage and hours match field work.'
              : 'Describe discrepancy in hours, meter reading, or coverage...'
          }
          error={modalError ?? undefined}
          required={actionType === 'DISPUTED'}
        />
      </Modal>
    </div>
  );
}
