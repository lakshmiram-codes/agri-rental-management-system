import { useState, type FormEvent } from 'react';
import { CheckCircle2, Wrench } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { BreakdownReport, MaintenanceTask } from '@/types';
import { formatDate } from '@/utils/format';

export function BreakdownMaintenancePage() {
  const { user } = useAuth();
  const {
    breakdowns,
    maintenanceTasks,
    equipment,
    operators,
    updateBreakdownReport,
    updateEquipment,
    addMaintenanceTask,
    updateMaintenanceTask,
    isPreviewMode,
  } = useAppData();
  const { toast } = useToastContext();

  const [reviewReport, setReviewReport] = useState<BreakdownReport | null>(null);
  const [assignedOperatorId, setAssignedOperatorId] = useState('');
  const [replacementEqId, setReplacementEqId] = useState('');
  const [expectedDate, setExpectedDate] = useState('2026-12-23');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');

  if (!user) return null;

  // Strict business isolation
  const myBreakdowns = breakdowns.filter((b) => b.ownerId === user.id);
  const myTasks = maintenanceTasks.filter((t) => t.ownerId === user.id);
  const myEquipment = equipment.filter((e) => e.ownerId === user.id);
  const myOperators = operators.filter((op) => op.ownerId === user.id);

  const openReview = (report: BreakdownReport) => {
    setReviewReport(report);
    setAssignedOperatorId(myOperators[0]?.id ?? '');
    setReplacementEqId('');
    setExpectedDate(report.expectedAvailabilityDate ?? '2026-12-23');
    setTaskTitle(`Repair: ${report.issueTitle}`);
    setTaskNotes('');
  };

  const handleAssignMaintenance = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reviewReport) return;

    const assignedOp = myOperators.find((o) => o.id === assignedOperatorId);
    const replacementEq = myEquipment.find((e) => e.id === replacementEqId);

    // Connect breakdown -> maintenance task -> equipment status
    addMaintenanceTask({
      equipmentId: reviewReport.equipmentId,
      equipmentName: reviewReport.equipmentName,
      ownerId: user.id,
      assignedOperatorId: assignedOp?.id,
      assignedOperatorName: assignedOp?.fullName,
      breakdownReportId: reviewReport.id,
      title: taskTitle.trim() || `Repair: ${reviewReport.issueTitle}`,
      description: taskNotes.trim() || reviewReport.description,
      scheduledDate: expectedDate,
      expectedCompletionDate: expectedDate,
      status: 'SCHEDULED',
    });

    updateBreakdownReport(reviewReport.id, {
      status: 'MAINTENANCE_ASSIGNED',
      expectedAvailabilityDate: expectedDate,
      replacementEquipmentId: replacementEq?.id,
      replacementEquipmentName: replacementEq?.name,
      resolutionNotes: taskNotes.trim() || 'Maintenance task scheduled (sample).',
    });

    updateEquipment(reviewReport.equipmentId, {
      availability: 'MAINTENANCE',
      maintenanceStatus: 'NEEDS_SERVICE',
      quantityAvailable: 0,
    });

    toast.success(
      'Maintenance assigned',
      `${reviewReport.equipmentName} set to Maintenance status (sample).`
    );
    setReviewReport(null);
  };

  const handleResolveBreakdown = (report: BreakdownReport) => {
    updateBreakdownReport(report.id, {
      status: 'RESOLVED',
      resolutionNotes: 'Resolved by owner — machine returned to available status (sample).',
    });
    const eq = myEquipment.find((e) => e.id === report.equipmentId);
    if (eq) {
      updateEquipment(eq.id, {
        availability: 'AVAILABLE',
        maintenanceStatus: 'GOOD',
        quantityAvailable: Math.max(1, eq.quantityTotal),
      });
    }
    toast.success('Breakdown resolved', `${report.equipmentName} restored to Available (sample).`);
  };

  const breakdownColumns: DataTableColumn<BreakdownReport>[] = [
    {
      key: 'id',
      header: 'Report',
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
          {row.replacementEquipmentName && (
            <p className="text-[11px] text-agri-700">Replacement: {row.replacementEquipmentName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'reporter',
      header: 'Reported By',
      render: (row) => <span className="text-xs text-slate-700">{row.reportedByOperatorName}</span>,
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => <StatusBadge status={row.severity} />,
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
          {row.status !== 'RESOLVED' && (
            <>
              <button
                type="button"
                onClick={() => openReview(row)}
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                Assign Maint.
              </button>
              <button
                type="button"
                onClick={() => handleResolveBreakdown(row)}
                className="btn-primary px-2.5 py-1.5 text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Resolve
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const taskColumns: DataTableColumn<MaintenanceTask>[] = [
    {
      key: 'title',
      header: 'Task',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.title}</p>
          <p className="text-xs text-slate-500">{row.equipmentName}</p>
        </div>
      ),
    },
    {
      key: 'operator',
      header: 'Assigned Operator',
      render: (row) => <span className="text-xs text-slate-700">{row.assignedOperatorName ?? 'Unassigned'}</span>,
    },
    {
      key: 'date',
      header: 'Scheduled',
      render: (row) => <span className="text-xs text-slate-700">{formatDate(row.scheduledDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) =>
        row.status !== 'COMPLETED' ? (
          <button
            type="button"
            onClick={() => {
              updateMaintenanceTask(row.id, {
                status: 'COMPLETED',
                repairNotes: row.repairNotes ?? 'Marked completed by owner (sample).',
              });
              toast.success('Task completed', `${row.title} marked completed (sample).`);
            }}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            Mark Done
          </button>
        ) : (
          <span className="text-xs font-medium text-emerald-700">Done</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Breakdown & Maintenance"
        description="Connect operator breakdown reports to maintenance tasks, replacement units, and equipment availability."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Workflow" showDot={false} /> : undefined}
      />

      <SectionCard
        title="Reported Breakdowns"
        description="Only reports for equipment owned by your business."
        bodyClassName="p-0"
      >
        <DataTable
          columns={breakdownColumns}
          data={myBreakdowns}
          keyExtractor={(row) => row.id}
          emptyTitle="No breakdowns reported"
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      <SectionCard
        title="Maintenance Tasks"
        description="Scheduled and completed repair records."
        bodyClassName="p-0"
      >
        <DataTable
          columns={taskColumns}
          data={myTasks}
          keyExtractor={(row) => row.id}
          emptyTitle="No maintenance tasks yet"
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      <Modal
        open={Boolean(reviewReport)}
        onClose={() => setReviewReport(null)}
        title="Assign Maintenance Task"
        description={reviewReport ? `${reviewReport.equipmentName} — ${reviewReport.issueTitle}` : undefined}
        footer={
          <>
            <button type="button" onClick={() => setReviewReport(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" form="owner-maint-form" className="btn-primary">
              Create Task & Set Maintenance
            </button>
          </>
        }
      >
        <form id="owner-maint-form" onSubmit={handleAssignMaintenance} className="space-y-3">
          <FormInput
            label="Task Title"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormSelect
              label="Assign Operator"
              value={assignedOperatorId}
              onChange={(e) => setAssignedOperatorId(e.target.value)}
              options={myOperators.map((op) => ({ value: op.id, label: op.fullName }))}
            />
            <FormInput
              label="Expected Availability Date"
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              required
            />
          </div>
          <FormSelect
            label="Replacement Equipment (optional)"
            value={replacementEqId}
            onChange={(e) => setReplacementEqId(e.target.value)}
            options={[
              { value: '', label: 'None assigned' },
              ...myEquipment
                .filter((eq) => eq.id !== reviewReport?.equipmentId && eq.availability === 'AVAILABLE')
                .map((eq) => ({ value: eq.id, label: eq.name })),
            ]}
          />
          <FormTextarea
            label="Repair Instructions"
            value={taskNotes}
            onChange={(e) => setTaskNotes(e.target.value)}
            placeholder="Describe required inspection or part replacement..."
          />
        </form>
      </Modal>
    </div>
  );
}
