import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { equipmentService, operatorService } from '@/services';
import type {
  ApiError,
  BackendBreakdownReportResponse,
  BackendJobResponse,
  BreakdownSeverity,
  BreakdownStatus,
} from '@/types';
import { formatDate } from '@/utils/format';
import type { ValidationErrors } from '@/utils/validation';

interface BreakdownRowItem {
  id: string;
  breakdownDate: string;
  equipmentName: string;
  issueTitle: string;
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  resolutionNotes?: string | null;
  expectedAvailabilityDate?: string | null;
}

interface EquipmentOption {
  id: string;
  name: string;
  relatedJobId?: string;
  affectedBookingId?: string;
}

export function BreakdownReportPage() {
  const { user } = useAuth();
  const { equipment, breakdowns, addBreakdownReport, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveEquipmentOptions, setLiveEquipmentOptions] = useState<EquipmentOption[]>([]);
  const [liveReports, setLiveReports] = useState<BackendBreakdownReportResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [equipmentId, setEquipmentId] = useState(isPreviewMode ? equipment[0]?.id ?? '' : '');
  const [breakdownDate, setBreakdownDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [severity, setSeverity] = useState<BreakdownSeverity>('MEDIUM');
  const [issueTitle, setIssueTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<
    ValidationErrors<'equipmentId' | 'breakdownDate' | 'issueTitle' | 'description'>
  >({});

  const loadLiveBreakdowns = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [profileRes, jobsRes, reportsRes, publicEqRes] = await Promise.all([
        operatorService.getProfile(),
        operatorService.getAssignedJobs(),
        operatorService.getBreakdownReports(),
        equipmentService.getEquipment({ page: 0, size: 100 }),
      ]);

      const ownerBizId = profileRes.data.ownerBusinessId;
      const optionMap = new Map<string, EquipmentOption>();

      jobsRes.data.forEach((j: BackendJobResponse) => {
        if (!optionMap.has(j.equipmentId)) {
          optionMap.set(j.equipmentId, {
            id: j.equipmentId,
            name: `${j.equipmentName} (Job ${j.bookingReference})`,
            relatedJobId: j.id,
            affectedBookingId: j.bookingId,
          });
        }
      });

      publicEqRes.data.items
        .filter((eq) => eq.ownerBusinessId === ownerBizId)
        .forEach((eq) => {
          if (!optionMap.has(eq.id)) {
            optionMap.set(eq.id, { id: eq.id, name: eq.name });
          }
        });

      const opts = Array.from(optionMap.values());
      setLiveEquipmentOptions(opts);
      setLiveReports(reportsRes.data);
      if (!equipmentId && opts[0]) {
        setEquipmentId(opts[0].id);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load breakdown reports.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveBreakdowns();
    }
  }, [isPreviewMode, user, loadLiveBreakdowns]);

  if (!user) return null;

  const rows: BreakdownRowItem[] = isPreviewMode
    ? breakdowns
        .filter((b) => b.reportedByOperatorId === user.id)
        .map((b) => ({
          id: b.id,
          breakdownDate: b.breakdownDate,
          equipmentName: b.equipmentName,
          issueTitle: b.issueTitle,
          severity: b.severity,
          status: b.status,
          resolutionNotes: b.resolutionNotes,
          expectedAvailabilityDate: b.expectedAvailabilityDate,
        }))
    : liveReports.map((b) => ({
        id: b.id,
        breakdownDate: b.breakdownDate,
        equipmentName: b.equipmentName,
        issueTitle: b.issueTitle,
        severity: b.severity,
        status: b.status,
        resolutionNotes: b.resolutionNotes,
        expectedAvailabilityDate: b.expectedAvailabilityDate,
      }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!equipmentId) next.equipmentId = 'Select affected equipment.';
    if (!breakdownDate) next.breakdownDate = 'Select the breakdown date.';
    if (issueTitle.trim().length < 4) next.issueTitle = 'Enter a brief issue summary.';
    if (description.trim().length < 10) {
      next.description = 'Describe the issue in at least 10 characters.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!isPreviewMode) {
      const selectedOpt = liveEquipmentOptions.find((opt) => opt.id === equipmentId);
      setSubmitting(true);
      try {
        const res = await operatorService.submitBreakdownReport({
          equipmentId,
          relatedJobId: selectedOpt?.relatedJobId,
          affectedBookingId: selectedOpt?.affectedBookingId,
          breakdownDate,
          issueTitle: issueTitle.trim(),
          description: description.trim(),
          severity,
        });
        setLiveReports((prev) => [res.data, ...prev]);
        toast.warning(
          'Breakdown report submitted',
          severity === 'HIGH' || severity === 'CRITICAL'
            ? 'Equipment marked as MAINTENANCE and owner notified.'
            : 'Status set to REPORTED and owner notified.'
        );
        setIssueTitle('');
        setDescription('');
        setSeverity('MEDIUM');
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Failed to submit breakdown report', apiErr.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const targetEq = equipment.find((eq) => eq.id === equipmentId);
    if (!targetEq) return;

    const created = addBreakdownReport({
      equipmentId: targetEq.id,
      equipmentName: targetEq.name,
      ownerId: targetEq.ownerId,
      reportedByOperatorId: user.id,
      reportedByOperatorName: user.fullName,
      breakdownDate,
      issueTitle: issueTitle.trim(),
      description: description.trim(),
      severity,
    });

    toast.warning(
      `Breakdown ${created.id} reported`,
      'Status set to Reported and owner notified in local preview state.'
    );
    setIssueTitle('');
    setDescription('');
    setSeverity('MEDIUM');
  };

  const columns: DataTableColumn<BreakdownRowItem>[] = [
    {
      key: 'id',
      header: 'Report',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.id.slice(0, 12)}</p>
          <p className="text-xs text-slate-500">{formatDate(row.breakdownDate)}</p>
        </div>
      ),
    },
    {
      key: 'equipment',
      header: 'Equipment & Issue',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.equipmentName}</p>
          <p className="text-xs text-slate-600">{row.issueTitle}</p>
        </div>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => <StatusBadge status={row.severity} />,
    },
    {
      key: 'status',
      header: 'Report Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'resolution',
      header: 'Notes / Expected Return',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.resolutionNotes ??
            (row.expectedAvailabilityDate
              ? `Expected: ${formatDate(row.expectedAvailabilityDate)}`
              : 'Awaiting owner review')}
        </span>
      ),
    },
  ];

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading breakdown reports..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Breakdown Reporting"
        description="Log machine issues with severity and description so owners can arrange maintenance."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Reports" showDot={false} />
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
            onClick={() => void loadLiveBreakdowns()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <SectionCard
        title="Submit New Breakdown Report"
        description={
          isPreviewMode
            ? 'Recorded locally in local preview state — no live equipment telemetry.'
            : 'HIGH or CRITICAL reports automatically set the equipment status to MAINTENANCE.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormSelect
              label="Affected Equipment"
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
              error={errors.equipmentId}
              required
              options={(isPreviewMode ? equipment : liveEquipmentOptions).map((eq) => ({
                value: eq.id,
                label: eq.name,
              }))}
            />
            <FormInput
              label="Breakdown Date"
              type="date"
              value={breakdownDate}
              onChange={(e) => setBreakdownDate(e.target.value)}
              error={errors.breakdownDate}
              required
            />
            <FormSelect
              label="Severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as BreakdownSeverity)}
              options={[
                { value: 'LOW', label: 'Low — minor wear / alert' },
                { value: 'MEDIUM', label: 'Medium — service required' },
                { value: 'HIGH', label: 'High — stops work' },
                { value: 'CRITICAL', label: 'Critical — safety risk' },
              ]}
            />
          </div>

          <FormInput
            label="Issue Summary"
            value={issueTitle}
            onChange={(e) => setIssueTitle(e.target.value)}
            placeholder="e.g. Hydraulic pressure drop or coolant leak"
            error={errors.issueTitle}
            required
          />

          <FormTextarea
            label="Detailed Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe symptoms, noises, when it started, and whether the machine can be moved safely..."
            error={errors.description}
            required
          />

          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="btn-primary">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Submitting...' : 'Submit Breakdown Report'}
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="My Breakdown Reports"
        description="Track review and maintenance assignment status."
        bodyClassName="p-0"
      >
        <DataTable
          columns={columns}
          data={rows}
          keyExtractor={(row) => row.id}
          emptyTitle="No breakdown reports submitted"
          emptyDescription="Reports you submit will appear here for status tracking."
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>
    </div>
  );
}
