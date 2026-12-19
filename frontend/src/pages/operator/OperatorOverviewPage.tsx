import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { operatorService } from '@/services';
import type {
  ApiError,
  BackendBreakdownReportResponse,
  BackendJobResponse,
  BackendMaintenanceTaskResponse,
  JobStatus,
  WorkVerificationStatus,
} from '@/types';
import { formatDate, formatDateTime, formatTime } from '@/utils/format';

interface OverviewJobItem {
  id: string;
  reference: string;
  equipmentName: string;
  farmerName: string;
  fieldLocation: string;
  scheduleLabel: string;
  targetAreaLabel: string;
  status: JobStatus;
  verificationStatus?: WorkVerificationStatus | null;
}

export function OperatorOverviewPage() {
  const { user } = useAuth();
  const { jobs, maintenanceTasks, breakdowns, isPreviewMode } = useAppData();

  const [liveJobs, setLiveJobs] = useState<BackendJobResponse[]>([]);
  const [liveTasks, setLiveTasks] = useState<BackendMaintenanceTaskResponse[]>([]);
  const [liveBreakdowns, setLiveBreakdowns] = useState<BackendBreakdownReportResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const loadLiveOverview = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [jobsRes, tasksRes, breakdownsRes] = await Promise.all([
        operatorService.getAssignedJobs(),
        operatorService.getMaintenanceTasks(),
        operatorService.getBreakdownReports(),
      ]);
      setLiveJobs(jobsRes.data);
      setLiveTasks(tasksRes.data);
      setLiveBreakdowns(breakdownsRes.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load operator workspace.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveOverview();
    }
  }, [isPreviewMode, user, loadLiveOverview]);

  if (!user) return null;

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading operator workspace..." />;
  }

  const allJobs: OverviewJobItem[] = isPreviewMode
    ? jobs
        .filter((j) => j.operatorId === user.id)
        .map((j) => ({
          id: j.id,
          reference: j.bookingId,
          equipmentName: j.equipmentName,
          farmerName: j.farmerName,
          fieldLocation: j.fieldLocation,
          scheduleLabel: `${formatDate(j.scheduledDate)} at ${formatTime(j.startTime)} · Est. ${j.estimatedDurationHours} hrs`,
          targetAreaLabel: `${j.targetAreaAcres} ac`,
          status: j.status,
          verificationStatus: j.verificationStatus,
        }))
    : liveJobs.map((j) => ({
        id: j.id,
        reference: j.bookingReference,
        equipmentName: j.equipmentName,
        farmerName: j.farmerName,
        fieldLocation: j.fieldLocation,
        scheduleLabel: `${formatDateTime(j.scheduledStartDateTime)}`,
        targetAreaLabel: `${Number(j.targetArea)} ${j.areaUnit || 'ac'}`,
        status: j.status,
        verificationStatus: j.verificationStatus,
      }));

  const pendingJobs = allJobs.filter((j) => j.status === 'ASSIGNED');
  const activeJobs = allJobs.filter((j) => j.status === 'IN_PROGRESS');
  const completedJobs = allJobs.filter((j) => j.status === 'COMPLETED');
  const pendingVerificationCount = completedJobs.filter(
    (j) => j.verificationStatus === 'PENDING_REVIEW'
  ).length;

  const openMaintenanceCount = isPreviewMode
    ? maintenanceTasks.filter(
        (t) =>
          t.assignedOperatorId === user.id &&
          (t.status === 'SCHEDULED' || t.status === 'IN_PROGRESS')
      ).length
    : liveTasks.filter((t) => t.status === 'SCHEDULED' || t.status === 'IN_PROGRESS').length;

  const breakdownCount = isPreviewMode
    ? breakdowns.filter((b) => b.reportedByOperatorId === user.id).length
    : liveBreakdowns.length;

  const upcomingJobs = [...pendingJobs, ...activeJobs].slice(0, 4);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Operator Workspace — ${user.fullName}`}
        description="Manage only jobs and maintenance tasks assigned to your operator account."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Data" showDot={false} />
          ) : undefined
        }
        actions={
          <Link to="/operator/execution" className="btn-primary">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Open Job Execution
          </Link>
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
            onClick={() => void loadLiveOverview()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {openMaintenanceCount > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Wrench className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {openMaintenanceCount} open maintenance task
                {openMaintenanceCount > 1 ? 's' : ''} assigned to you
              </p>
              <p className="text-xs text-amber-800">
                Update repair notes and status once work is underway or completed.
              </p>
            </div>
          </div>
          <Link to="/operator/maintenance" className="btn-secondary whitespace-nowrap">
            View tasks
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Assigned Jobs"
          value={allJobs.length}
          subtitle={`${pendingJobs.length} awaiting start`}
          icon={<ClipboardList className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="In Progress"
          value={activeJobs.length}
          subtitle="Active field jobs"
          icon={<Clock className="h-5 w-5" />}
          tone="info"
        />
        <StatCard
          title="Completed"
          value={completedJobs.length}
          subtitle={`${pendingVerificationCount} awaiting farmer check`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Maintenance Alerts"
          value={openMaintenanceCount}
          subtitle={`${breakdownCount} breakdown report${breakdownCount === 1 ? '' : 's'}`}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={openMaintenanceCount > 0 ? 'warning' : 'neutral'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard
          title="Active & Upcoming Assigned Jobs"
          description="Text-based locations only — no live GPS or machine telemetry."
          className="lg:col-span-2"
          actions={
            <Link
              to="/operator/jobs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-agri-700 hover:text-agri-800"
            >
              All jobs
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          {upcomingJobs.length === 0 ? (
            <EmptyState
              title="No pending or active jobs"
              description="All currently assigned jobs have been completed."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingJobs.map((job) => (
                <li
                  key={job.id}
                  className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{job.equipmentName}</p>
                      <StatusBadge status={job.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {job.reference} · Farmer: {job.farmerName} · {job.fieldLocation}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {job.scheduleLabel} · Target {job.targetAreaLabel}
                    </p>
                  </div>
                  <Link
                    to={`/operator/execution?jobId=${encodeURIComponent(job.id)}`}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    Manage Job
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Quick Actions" description="Field operator tools">
          <div className="space-y-2.5">
            <Link
              to="/operator/jobs"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <ClipboardList className="h-4 w-4 text-agri-700" aria-hidden="true" />
                View Assigned Jobs
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/operator/execution"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <ClipboardCheck className="h-4 w-4 text-agri-700" aria-hidden="true" />
                Record Job Completion
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/operator/breakdowns"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Report Machine Breakdown
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
            <Link
              to="/operator/maintenance"
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-800 transition-colors hover:border-agri-500 hover:bg-agri-50/50"
            >
              <span className="flex items-center gap-2.5">
                <Wrench className="h-4 w-4 text-agri-700" aria-hidden="true" />
                Update Maintenance Tasks
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
