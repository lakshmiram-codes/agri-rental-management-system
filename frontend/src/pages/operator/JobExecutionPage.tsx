import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileImage, Info, Play, ShieldAlert } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { FormInput } from '@/components/forms/FormInput';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { formatDate, formatDateTime, formatTime } from '@/utils/format';
import { isNonNegativeNumber, isPositiveNumber, type ValidationErrors } from '@/utils/validation';

export function JobExecutionPage() {
  const { user } = useAuth();
  const { jobs, startJob, updateJobProgress, completeJob, isPreviewMode } = useAppData();
  const { toast } = useToastContext();
  const [searchParams, setSearchParams] = useSearchParams();

  // Strictly scoped to logged-in operator
  const myJobs = useMemo(
    () => jobs.filter((job) => job.operatorId === user?.id),
    [jobs, user?.id]
  );

  const selectedIdParam = searchParams.get('jobId');
  const activeJob =
    myJobs.find((job) => job.id === selectedIdParam) ??
    myJobs.find((job) => job.status === 'IN_PROGRESS') ??
    myJobs.find((job) => job.status === 'ASSIGNED') ??
    myJobs[0] ??
    null;

  const [progressDraft, setProgressDraft] = useState<number>(activeJob?.progressPercent ?? 0);
  const [workingHours, setWorkingHours] = useState('');
  const [startMeter, setStartMeter] = useState('');
  const [endMeter, setEndMeter] = useState('');
  const [areaCovered, setAreaCovered] = useState('');
  const [dieselLiters, setDieselLiters] = useState('');
  const [workNotes, setWorkNotes] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<string[]>([]);
  const [errors, setErrors] = useState<
    ValidationErrors<'workingHours' | 'startMeter' | 'endMeter' | 'areaCovered' | 'dieselLiters'>
  >({});

  useEffect(() => {
    setProgressDraft(activeJob?.progressPercent ?? 0);
    setAreaCovered(activeJob ? String(activeJob.targetAreaAcres) : '');
    setWorkingHours(activeJob ? String(activeJob.estimatedDurationHours) : '');
    setStartMeter('');
    setEndMeter('');
    setDieselLiters('');
    setWorkNotes('');
    setEvidenceFiles([]);
    setErrors({});
  }, [activeJob?.id]);

  if (!user) return null;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    const names = Array.from(files).map((f) => f.name);
    setEvidenceFiles((prev) => Array.from(new Set([...prev, ...names])));
  };

  const handleStartJob = () => {
    if (!activeJob) return;
    startJob(activeJob.id);
    toast.success('Job started', `${activeJob.id} is now marked In Progress (sample).`);
  };

  const handleUpdateProgress = () => {
    if (!activeJob) return;
    updateJobProgress(activeJob.id, progressDraft);
    toast.info('Progress updated', `${activeJob.id} set to ${progressDraft}% (sample).`);
  };

  const handleCompleteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeJob) return;

    const next: typeof errors = {};
    if (!isPositiveNumber(workingHours)) next.workingHours = 'Enter valid working hours (> 0).';
    if (!isNonNegativeNumber(startMeter) || startMeter === '') {
      next.startMeter = 'Enter start meter reading (≥ 0).';
    }
    if (!isNonNegativeNumber(endMeter) || endMeter === '') {
      next.endMeter = 'Enter end meter reading (≥ 0).';
    } else if (Number(endMeter) < Number(startMeter)) {
      next.endMeter = 'End meter reading cannot be lower than start reading.';
    }
    if (!isPositiveNumber(areaCovered)) next.areaCovered = 'Enter covered area in acres (> 0).';
    if (!isNonNegativeNumber(dieselLiters) || dieselLiters === '') {
      next.dieselLiters = 'Enter diesel consumption in liters (≥ 0).';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    completeJob(activeJob.id, {
      workingHours: Number(workingHours),
      startMeterReading: Number(startMeter),
      endMeterReading: Number(endMeter),
      areaCoveredAcres: Number(areaCovered),
      dieselConsumptionLiters: Number(dieselLiters),
      workNotes: workNotes.trim() || 'Completed as scheduled (sample log).',
      evidenceFileNames: evidenceFiles,
      submittedAt: new Date().toISOString(),
    });

    toast.success(
      'Job marked completed',
      'Submitted for Farmer work verification (operators cannot self-approve).'
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Execution"
        description="Start assigned jobs, track progress, and submit completion metrics for farmer verification."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample State" showDot={false} /> : undefined}
      />

      {myJobs.length === 0 ? (
        <EmptyState
          title="No jobs assigned to you"
          description="Once an owner assigns a job to your account, you can execute it here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Job Selector */}
          <SectionCard title="My Assigned Jobs" className="h-fit">
            <ul className="space-y-2">
              {myJobs.map((job) => {
                const selected = activeJob?.id === job.id;
                return (
                  <li key={job.id}>
                    <button
                      type="button"
                      onClick={() => setSearchParams({ jobId: job.id })}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        selected
                          ? 'border-agri-700 bg-agri-50 ring-1 ring-agri-700'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">{job.bookingId}</span>
                        <StatusBadge status={job.status} showDot={false} />
                      </div>
                      <p className="mt-1 truncate text-xs font-medium text-slate-700">
                        {job.equipmentName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {job.farmerName} · {formatDate(job.scheduledDate)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </SectionCard>

          {/* Execution Panel */}
          <div className="space-y-6 lg:col-span-2">
            {activeJob && (
              <SectionCard
                title={`${activeJob.equipmentName} (${activeJob.bookingId})`}
                description={`Farmer: ${activeJob.farmerName} (${activeJob.farmerPhone}) · ${activeJob.fieldLocation}`}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={activeJob.status} />
                    {activeJob.status === 'COMPLETED' && activeJob.verificationStatus && (
                      <StatusBadge
                        status={activeJob.verificationStatus}
                        label={
                          activeJob.verificationStatus === 'PENDING_REVIEW'
                            ? 'Pending Farmer Verification'
                            : undefined
                        }
                      />
                    )}
                  </div>
                }
              >
                <dl className="mb-5 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-400">Date</dt>
                    <dd className="font-semibold text-slate-900">{formatDate(activeJob.scheduledDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Start Time</dt>
                    <dd className="font-semibold text-slate-900">{formatTime(activeJob.startTime)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Est. Duration</dt>
                    <dd className="font-semibold text-slate-900">{activeJob.estimatedDurationHours} hrs</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Target Area</dt>
                    <dd className="font-semibold text-slate-900">{activeJob.targetAreaAcres} acres</dd>
                  </div>
                </dl>

                {/* ASSIGNED -> Start Job */}
                {activeJob.status === 'ASSIGNED' && (
                  <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-agri-200 bg-agri-50 p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-agri-900">Ready to begin?</p>
                      <p className="text-xs text-agri-800">
                        Starting this job marks it In Progress in local preview state (no live telemetry).
                      </p>
                    </div>
                    <button type="button" onClick={handleStartJob} className="btn-primary shrink-0">
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Start Job
                    </button>
                  </div>
                )}

                {/* IN_PROGRESS -> Progress Slider + Completion Form */}
                {activeJob.status === 'IN_PROGRESS' && (
                  <div className="space-y-6">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Progress Update (Manual Sample Entry)</span>
                        <span>{progressDraft}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={95}
                        step={5}
                        value={progressDraft}
                        onChange={(e) => setProgressDraft(Number(e.target.value))}
                        className="w-full accent-agri-700"
                        aria-label="Job progress percentage"
                      />
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={handleUpdateProgress}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          Save Progress
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleCompleteSubmit} className="space-y-4" noValidate>
                      <h4 className="text-sm font-semibold text-slate-900">
                        Completion Log Form
                      </h4>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <FormInput
                          label="Working Hours"
                          type="number"
                          min="0.5"
                          step="0.1"
                          value={workingHours}
                          onChange={(e) => setWorkingHours(e.target.value)}
                          error={errors.workingHours}
                          required
                        />
                        <FormInput
                          label="Area Covered (acres)"
                          type="number"
                          min="0.1"
                          step="0.1"
                          value={areaCovered}
                          onChange={(e) => setAreaCovered(e.target.value)}
                          error={errors.areaCovered}
                          required
                        />
                        <FormInput
                          label="Start Meter Reading"
                          type="number"
                          min="0"
                          step="0.1"
                          value={startMeter}
                          onChange={(e) => setStartMeter(e.target.value)}
                          error={errors.startMeter}
                          placeholder="e.g. 1420.5"
                          required
                        />
                        <FormInput
                          label="End Meter Reading"
                          type="number"
                          min="0"
                          step="0.1"
                          value={endMeter}
                          onChange={(e) => setEndMeter(e.target.value)}
                          error={errors.endMeter}
                          placeholder="e.g. 1424.7"
                          required
                        />
                        <FormInput
                          label="Diesel Consumption (Liters)"
                          type="number"
                          min="0"
                          step="0.5"
                          value={dieselLiters}
                          onChange={(e) => setDieselLiters(e.target.value)}
                          error={errors.dieselLiters}
                          placeholder="e.g. 18.5"
                          required
                        />
                      </div>

                      <div>
                        <label htmlFor="evidence-upload" className="label-base">
                          Evidence Files (captures filenames only — no backend upload)
                        </label>
                        <input
                          id="evidence-upload"
                          type="file"
                          multiple
                          accept="image/*,.pdf"
                          onChange={handleFileChange}
                          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-agri-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-agri-800 hover:file:bg-agri-100"
                        />
                        {evidenceFiles.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {evidenceFiles.map((file) => (
                              <span
                                key={file}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                              >
                                <FileImage className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                                {file}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <FormTextarea
                        label="Work Notes"
                        value={workNotes}
                        onChange={(e) => setWorkNotes(e.target.value)}
                        placeholder="Soil condition, any stops, or completion remarks..."
                      />

                      <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                        <p>
                          Submitting completion marks the job <strong>Pending Farmer Verification</strong>.
                          Operators cannot approve or verify their own work.
                        </p>
                      </div>

                      <div className="flex justify-end">
                        <button type="submit" className="btn-primary">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Submit Completion Log
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* COMPLETED -> Read-only summary (no self-approval) */}
                {activeJob.status === 'COMPLETED' && (
                  <div className="space-y-4">
                    <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-agri-700" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-slate-900">
                          {activeJob.verificationStatus === 'VERIFIED'
                            ? 'Work Verified by Farmer'
                            : activeJob.verificationStatus === 'DISPUTED'
                              ? 'Dispute Raised by Farmer'
                              : 'Awaiting Farmer Verification'}
                        </p>
                        <p className="mt-0.5">
                          {activeJob.verificationStatus === 'VERIFIED'
                            ? `Verified ${activeJob.verifiedAt ? formatDateTime(activeJob.verifiedAt) : ''}. ${activeJob.verificationNotes ?? ''}`
                            : activeJob.verificationStatus === 'DISPUTED'
                              ? activeJob.disputeReason
                              : 'Completion metrics are locked for review. Only the farmer can verify or dispute this work.'}
                        </p>
                      </div>
                    </div>

                    {activeJob.completionMetrics && (
                      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 text-xs sm:grid-cols-5">
                        <div>
                          <dt className="text-slate-400">Hours</dt>
                          <dd className="font-bold text-slate-900">
                            {activeJob.completionMetrics.workingHours} hrs
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">Start Meter</dt>
                          <dd className="font-semibold text-slate-800">
                            {activeJob.completionMetrics.startMeterReading}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">End Meter</dt>
                          <dd className="font-semibold text-slate-800">
                            {activeJob.completionMetrics.endMeterReading}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">Area</dt>
                          <dd className="font-semibold text-slate-800">
                            {activeJob.completionMetrics.areaCoveredAcres} ac
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">Diesel</dt>
                          <dd className="font-semibold text-slate-800">
                            {activeJob.completionMetrics.dieselConsumptionLiters} L
                          </dd>
                        </div>
                      </dl>
                    )}

                    {activeJob.completionMetrics?.evidenceFileNames.length ? (
                      <div className="flex flex-wrap gap-2 text-xs">
                        {activeJob.completionMetrics.evidenceFileNames.map((file) => (
                          <span
                            key={file}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-600"
                          >
                            <FileImage className="h-3.5 w-3.5 text-agri-700" aria-hidden="true" />
                            {file}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </SectionCard>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
