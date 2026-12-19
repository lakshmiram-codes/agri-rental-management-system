import { useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { BreakdownReport, BreakdownSeverity } from '@/types';
import { formatDate } from '@/utils/format';
import type { ValidationErrors } from '@/utils/validation';

export function BreakdownReportPage() {
  const { user } = useAuth();
  const { equipment, breakdowns, addBreakdownReport, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [equipmentId, setEquipmentId] = useState(equipment[0]?.id ?? '');
  const [breakdownDate, setBreakdownDate] = useState('2026-12-19');
  const [severity, setSeverity] = useState<BreakdownSeverity>('MEDIUM');
  const [issueTitle, setIssueTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<
    ValidationErrors<'equipmentId' | 'breakdownDate' | 'issueTitle' | 'description'>
  >({});

  if (!user) return null;

  const myReports = breakdowns.filter((b) => b.reportedByOperatorId === user.id);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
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

  const columns: DataTableColumn<BreakdownReport>[] = [
    {
      key: 'id',
      header: 'Report ID',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.id}</p>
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Breakdown Reporting"
        description="Log machine issues with severity and description so owners can arrange maintenance."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Reports" showDot={false} /> : undefined}
      />

      <SectionCard
        title="Submit New Breakdown Report"
        description="Recorded locally in local preview state — no live equipment telemetry."
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormSelect
              label="Affected Equipment"
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
              error={errors.equipmentId}
              required
              options={equipment.map((eq) => ({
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
            <button type="submit" className="btn-primary">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Submit Breakdown Report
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
          data={myReports}
          keyExtractor={(row) => row.id}
          emptyTitle="No breakdown reports submitted"
          emptyDescription="Reports you submit will appear here for status tracking."
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>
    </div>
  );
}
