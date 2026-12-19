import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Eye, Plus, RefreshCw, Wrench } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { equipmentService, ownerService } from '@/services';
import type {
  ApiError,
  BackendEquipmentResponse,
  BackendMaintenanceTaskResponse,
  BreakdownDetailResponse,
  BreakdownReport,
  BreakdownSeverity,
  BreakdownStatus,
  MaintenanceStatus,
  MaintenanceTask,
  OperatorProfileResponse,
} from '@/types';
import { formatDate } from '@/utils/format';

interface BreakdownRow {
  id: string;
  breakdownDate: string;
  equipmentId: string;
  equipmentName: string;
  issueTitle: string;
  description: string;
  reportedByOperatorName: string;
  replacementEquipmentName?: string | null;
  expectedAvailabilityDate?: string | null;
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  affectedCount?: number;
  rawPreview?: BreakdownReport;
  rawBackend?: BreakdownDetailResponse;
}

interface MaintenanceRow {
  id: string;
  title: string;
  equipmentName: string;
  assignedOperatorName?: string | null;
  scheduledDate: string;
  status: MaintenanceStatus;
  repairNotes?: string | null;
  rawPreview?: MaintenanceTask;
  rawBackend?: BackendMaintenanceTaskResponse;
}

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

  const [liveBreakdowns, setLiveBreakdowns] = useState<BreakdownDetailResponse[]>([]);
  const [liveTasks, setLiveTasks] = useState<BackendMaintenanceTaskResponse[]>([]);
  const [liveEquipment, setLiveEquipment] = useState<BackendEquipmentResponse[]>([]);
  const [liveOperators, setLiveOperators] = useState<OperatorProfileResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<BreakdownRow | null>(null);
  const [assignedOperatorId, setAssignedOperatorId] = useState('');
  const [replacementEqId, setReplacementEqId] = useState('');
  const [expectedDate, setExpectedDate] = useState(() =>
    new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10)
  );
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [detailBreakdown, setDetailBreakdown] = useState<BreakdownDetailResponse | null>(null);
  const [detailTask, setDetailTask] = useState<BackendMaintenanceTaskResponse | null>(null);
  const [standaloneOpen, setStandaloneOpen] = useState(false);
  const [standaloneEqId, setStandaloneEqId] = useState('');
  const [standaloneOpId, setStandaloneOpId] = useState('');
  const [standaloneTitle, setStandaloneTitle] = useState('');
  const [standaloneDate, setStandaloneDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [standaloneDesc, setStandaloneDesc] = useState('');

  const loadLiveData = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [brRes, tasksRes, eqRes, opRes] = await Promise.all([
        ownerService.getBreakdowns(),
        ownerService.getMaintenanceTasks(),
        equipmentService.getOwnerEquipment(),
        ownerService.getOperators(),
      ]);
      setLiveBreakdowns(brRes.data);
      setLiveTasks(tasksRes.data);
      setLiveEquipment(eqRes.data);
      setLiveOperators(opRes.data);
      if (!standaloneEqId && eqRes.data[0]) {
        setStandaloneEqId(eqRes.data[0].id);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load breakdown and maintenance records.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveData();
    }
  }, [isPreviewMode, user, loadLiveData]);

  if (!user) return null;

  const myPreviewEquipment = isPreviewMode ? equipment.filter((e) => e.ownerId === user.id) : [];
  const myPreviewOperators = isPreviewMode ? operators.filter((op) => op.ownerId === user.id) : [];

  const breakdownRows: BreakdownRow[] = isPreviewMode
    ? breakdowns
        .filter((b) => b.ownerId === user.id)
        .map((b) => ({
          id: b.id,
          breakdownDate: b.breakdownDate,
          equipmentId: b.equipmentId,
          equipmentName: b.equipmentName,
          issueTitle: b.issueTitle,
          description: b.description,
          reportedByOperatorName: b.reportedByOperatorName,
          replacementEquipmentName: b.replacementEquipmentName,
          expectedAvailabilityDate: b.expectedAvailabilityDate,
          severity: b.severity,
          status: b.status,
          rawPreview: b,
        }))
    : liveBreakdowns.map((b) => ({
        id: b.id,
        breakdownDate: b.breakdownDate,
        equipmentId: b.equipmentId,
        equipmentName: b.equipmentName,
        issueTitle: b.issueTitle,
        description: b.description,
        reportedByOperatorName: b.reportedByOperatorName,
        replacementEquipmentName: b.replacementEquipmentName,
        expectedAvailabilityDate: b.expectedAvailabilityDate,
        severity: b.severity,
        status: b.status,
        affectedCount: b.affectedBookings.length,
        rawBackend: b,
      }));

  const taskRows: MaintenanceRow[] = isPreviewMode
    ? maintenanceTasks
        .filter((t) => t.ownerId === user.id)
        .map((t) => ({
          id: t.id,
          title: t.title,
          equipmentName: t.equipmentName,
          assignedOperatorName: t.assignedOperatorName,
          scheduledDate: t.scheduledDate,
          status: t.status,
          repairNotes: t.repairNotes,
          rawPreview: t,
        }))
    : liveTasks.map((t) => ({
        id: t.id,
        title: t.title,
        equipmentName: t.equipmentName,
        assignedOperatorName: t.assignedOperatorName,
        scheduledDate: t.scheduledDate,
        status: t.status,
        repairNotes: t.records[t.records.length - 1]?.repairNotes,
        rawBackend: t,
      }));

  const openReview = (row: BreakdownRow) => {
    setReviewTarget(row);
    setAssignedOperatorId(
      isPreviewMode ? myPreviewOperators[0]?.id ?? '' : liveOperators[0]?.id ?? ''
    );
    setReplacementEqId('');
    setExpectedDate(
      row.expectedAvailabilityDate ??
        new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10)
    );
    setTaskTitle(`Repair: ${row.issueTitle}`);
    setTaskNotes('');
  };

  const handleAssignMaintenance = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reviewTarget) return;

    if (!isPreviewMode) {
      setSaving(true);
      try {
        await ownerService.reviewBreakdown(reviewTarget.id, {
          status: 'MAINTENANCE_ASSIGNED',
          replacementEquipmentId: replacementEqId || undefined,
          expectedAvailabilityDate: expectedDate,
          resolutionNotes: taskNotes.trim() || 'Maintenance task assigned.',
        });

        await ownerService.createMaintenanceTask({
          equipmentId: reviewTarget.equipmentId,
          assignedOperatorId: assignedOperatorId || undefined,
          breakdownReportId: reviewTarget.id,
          title: taskTitle.trim() || `Repair: ${reviewTarget.issueTitle}`,
          description: taskNotes.trim() || reviewTarget.description,
          scheduledDate: new Date().toISOString().slice(0, 10),
          expectedCompletionDate: expectedDate,
        });

        toast.success(
          'Maintenance assigned',
          `Maintenance task scheduled for ${reviewTarget.equipmentName}.`
        );
        setReviewTarget(null);
        await loadLiveData();
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Failed to assign maintenance', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    const assignedOp = myPreviewOperators.find((o) => o.id === assignedOperatorId);
    const replacementEq = myPreviewEquipment.find((e) => e.id === replacementEqId);

    addMaintenanceTask({
      equipmentId: reviewTarget.equipmentId,
      equipmentName: reviewTarget.equipmentName,
      ownerId: user.id,
      assignedOperatorId: assignedOp?.id,
      assignedOperatorName: assignedOp?.fullName,
      breakdownReportId: reviewTarget.id,
      title: taskTitle.trim() || `Repair: ${reviewTarget.issueTitle}`,
      description: taskNotes.trim() || reviewTarget.description,
      scheduledDate: expectedDate,
      expectedCompletionDate: expectedDate,
      status: 'SCHEDULED',
    });

    updateBreakdownReport(reviewTarget.id, {
      status: 'MAINTENANCE_ASSIGNED',
      expectedAvailabilityDate: expectedDate,
      replacementEquipmentId: replacementEq?.id,
      replacementEquipmentName: replacementEq?.name,
      resolutionNotes: taskNotes.trim() || 'Maintenance task scheduled (sample).',
    });

    updateEquipment(reviewTarget.equipmentId, {
      availability: 'MAINTENANCE',
      maintenanceStatus: 'NEEDS_SERVICE',
      quantityAvailable: 0,
    });

    toast.success(
      'Maintenance assigned',
      `${reviewTarget.equipmentName} set to Maintenance status (sample).`
    );
    setReviewTarget(null);
  };

  const handleResolveBreakdown = async (row: BreakdownRow) => {
    if (!isPreviewMode) {
      setSaving(true);
      try {
        await ownerService.reviewBreakdown(row.id, {
          status: 'RESOLVED',
          resolutionNotes: 'Resolved by owner.',
        });
        toast.success('Breakdown resolved', `${row.equipmentName} breakdown resolved.`);
        await loadLiveData();
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Could not resolve breakdown', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    updateBreakdownReport(row.id, {
      status: 'RESOLVED',
      resolutionNotes: 'Resolved by owner — machine returned to available status (sample).',
    });
    const eq = myPreviewEquipment.find((e) => e.id === row.equipmentId);
    if (eq) {
      updateEquipment(eq.id, {
        availability: 'AVAILABLE',
        maintenanceStatus: 'GOOD',
        quantityAvailable: Math.max(1, eq.quantityTotal),
      });
    }
    toast.success('Breakdown resolved', `${row.equipmentName} restored to Available (sample).`);
  };

  const handleCompleteTask = async (row: MaintenanceRow) => {
    if (!isPreviewMode) {
      setSaving(true);
      try {
        await ownerService.updateMaintenanceTask(row.id, {
          status: 'COMPLETED',
          repairNotes: row.repairNotes ?? 'Maintenance completed by owner.',
          conditionAfterRepair: 'GOOD',
        });
        toast.success('Task completed', `${row.title} marked COMPLETED and equipment updated.`);
        await loadLiveData();
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to complete task', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    updateMaintenanceTask(row.id, {
      status: 'COMPLETED',
      repairNotes: row.repairNotes ?? 'Marked completed by owner (sample).',
    });
    toast.success('Task completed', `${row.title} marked completed (sample).`);
  };

  const handleCreateStandaloneTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!standaloneEqId || !standaloneTitle.trim() || !standaloneDate) {
      toast.warning('Select equipment, title, and scheduled date.');
      return;
    }
    setSaving(true);
    try {
      await ownerService.createMaintenanceTask({
        equipmentId: standaloneEqId,
        assignedOperatorId: standaloneOpId || undefined,
        title: standaloneTitle.trim(),
        description: standaloneDesc.trim() || undefined,
        scheduledDate: standaloneDate,
      });
      toast.success('Maintenance task scheduled', standaloneTitle.trim());
      setStandaloneOpen(false);
      setStandaloneTitle('');
      setStandaloneDesc('');
      await loadLiveData();
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Unable to create maintenance task', apiErr.message);
    } finally {
      setSaving(false);
    }
  };

  const breakdownColumns: DataTableColumn<BreakdownRow>[] = [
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
          {row.replacementEquipmentName && (
            <p className="text-[11px] text-agri-700">
              Replacement: {row.replacementEquipmentName}
            </p>
          )}
          {row.affectedCount !== undefined && row.affectedCount > 0 && (
            <p className="text-[11px] text-amber-700">
              {row.affectedCount} active booking(s) affected
            </p>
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
          {row.rawBackend && (
            <button
              type="button"
              onClick={() => setDetailBreakdown(row.rawBackend!)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Affected
            </button>
          )}
          {row.status !== 'RESOLVED' && row.status !== 'CLOSED' && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => openReview(row)}
                className="btn-secondary px-2.5 py-1.5 text-xs"
              >
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                Assign Maint.
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleResolveBreakdown(row)}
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

  const taskColumns: DataTableColumn<MaintenanceRow>[] = [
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
      render: (row) => (
        <span className="text-xs text-slate-700">{row.assignedOperatorName ?? 'Unassigned'}</span>
      ),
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
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.rawBackend && (
            <button
              type="button"
              onClick={() => setDetailTask(row.rawBackend!)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              History ({row.rawBackend.records.length})
            </button>
          )}
          {row.status !== 'COMPLETED' && row.status !== 'CANCELLED' ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleCompleteTask(row)}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              Mark Done
            </button>
          ) : (
            <span className="text-xs font-medium text-emerald-700">Done</span>
          )}
        </div>
      ),
    },
  ];

  const operatorOptions = isPreviewMode
    ? myPreviewOperators.map((op) => ({ value: op.id, label: op.fullName }))
    : liveOperators.map((op) => ({ value: op.id, label: op.fullName }));

  const replacementOptions = isPreviewMode
    ? myPreviewEquipment
        .filter((eq) => eq.id !== reviewTarget?.equipmentId && eq.availability === 'AVAILABLE')
        .map((eq) => ({ value: eq.id, label: eq.name }))
    : liveEquipment
        .filter((eq) => eq.id !== reviewTarget?.equipmentId && eq.availability === 'AVAILABLE')
        .map((eq) => ({ value: eq.id, label: eq.name }));

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading breakdowns and maintenance tasks..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Breakdown & Maintenance"
        description="Connect operator breakdown reports to maintenance tasks, replacement units, and equipment availability."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Workflow" showDot={false} />
          ) : undefined
        }
        actions={
          !isPreviewMode && liveEquipment.length > 0 ? (
            <button
              type="button"
              onClick={() => setStandaloneOpen(true)}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Schedule Maintenance
            </button>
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

      <SectionCard
        title="Reported Breakdowns"
        description="Only reports for equipment owned by your business."
        bodyClassName="p-0"
      >
        <DataTable
          columns={breakdownColumns}
          data={breakdownRows}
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
          data={taskRows}
          keyExtractor={(row) => row.id}
          emptyTitle="No maintenance tasks yet"
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Assign Maintenance Task"
        description={
          reviewTarget ? `${reviewTarget.equipmentName} — ${reviewTarget.issueTitle}` : undefined
        }
        footer={
          <>
            <button type="button" onClick={() => setReviewTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              form="owner-maint-form"
              className="btn-primary"
            >
              {saving ? 'Saving...' : 'Create Task & Set Maintenance'}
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
              options={[{ value: '', label: 'Unassigned' }, ...operatorOptions]}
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
            options={[{ value: '', label: 'None assigned' }, ...replacementOptions]}
          />
          <FormTextarea
            label="Repair Instructions"
            value={taskNotes}
            onChange={(e) => setTaskNotes(e.target.value)}
            placeholder="Describe required inspection or part replacement..."
          />
        </form>
      </Modal>

      {/* Breakdown Affected Bookings Modal */}
      <Modal
        open={Boolean(detailBreakdown)}
        onClose={() => setDetailBreakdown(null)}
        title={detailBreakdown ? `Breakdown Details — ${detailBreakdown.equipmentName}` : 'Breakdown'}
        description={detailBreakdown ? `Precision: ${detailBreakdown.maintenanceCheckPrecision}` : undefined}
        footer={
          <button
            type="button"
            onClick={() => setDetailBreakdown(null)}
            className="btn-secondary"
          >
            Close
          </button>
        }
      >
        {detailBreakdown && (
          <div className="space-y-3 text-xs">
            <p className="text-slate-700">{detailBreakdown.description}</p>
            <h4 className="font-semibold text-slate-900">
              Affected Active Bookings ({detailBreakdown.affectedBookings.length})
            </h4>
            {detailBreakdown.affectedBookings.length === 0 ? (
              <p className="text-slate-500">No active bookings impacted.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {detailBreakdown.affectedBookings.map((ab) => (
                  <li key={ab.bookingId} className="flex items-center justify-between px-3 py-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {ab.bookingReference} · {ab.farmerName}
                      </p>
                      <p className="text-slate-500">
                        {formatDate(ab.startDateTime)} → {formatDate(ab.endDateTime)}
                      </p>
                    </div>
                    <StatusBadge status={ab.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      {/* Maintenance Task Repair Records Modal */}
      <Modal
        open={Boolean(detailTask)}
        onClose={() => setDetailTask(null)}
        title={detailTask ? `Repair History — ${detailTask.title}` : 'Repair History'}
        footer={
          <button type="button" onClick={() => setDetailTask(null)} className="btn-secondary">
            Close
          </button>
        }
      >
        {detailTask && (
          <div className="space-y-3 text-xs">
            {detailTask.records.length === 0 ? (
              <p className="text-slate-500">No repair history records appended yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {detailTask.records.map((rec) => (
                  <li key={rec.id} className="space-y-1 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {rec.performedByName ?? 'Staff'}
                      </span>
                      {rec.conditionAfterRepair && (
                        <StatusBadge status={rec.conditionAfterRepair} showDot={false} />
                      )}
                    </div>
                    {rec.repairNotes && <p className="text-slate-700">{rec.repairNotes}</p>}
                    {rec.partsReplaced && (
                      <p className="text-slate-500">Parts: {rec.partsReplaced}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>

      {/* Standalone Preventive Maintenance Modal */}
      <Modal
        open={standaloneOpen}
        onClose={() => setStandaloneOpen(false)}
        title="Schedule Preventive Maintenance"
        footer={
          <>
            <button
              type="button"
              onClick={() => setStandaloneOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              form="standalone-maint-form"
              className="btn-primary"
            >
              {saving ? 'Scheduling...' : 'Create Task'}
            </button>
          </>
        }
      >
        <form id="standalone-maint-form" onSubmit={handleCreateStandaloneTask} className="space-y-3">
          <FormSelect
            label="Equipment"
            value={standaloneEqId}
            onChange={(e) => setStandaloneEqId(e.target.value)}
            options={liveEquipment.map((eq) => ({ value: eq.id, label: eq.name }))}
          />
          <FormInput
            label="Task Title"
            value={standaloneTitle}
            onChange={(e) => setStandaloneTitle(e.target.value)}
            placeholder="e.g. 500-hour oil & filter service"
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormSelect
              label="Assign Operator (optional)"
              value={standaloneOpId}
              onChange={(e) => setStandaloneOpId(e.target.value)}
              options={[{ value: '', label: 'Unassigned' }, ...operatorOptions]}
            />
            <FormInput
              label="Scheduled Date"
              type="date"
              value={standaloneDate}
              onChange={(e) => setStandaloneDate(e.target.value)}
              required
            />
          </div>
          <FormTextarea
            label="Notes (optional)"
            value={standaloneDesc}
            onChange={(e) => setStandaloneDesc(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
}
