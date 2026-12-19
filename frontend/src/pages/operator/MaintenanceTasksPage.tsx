import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, Wrench } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { operatorService } from '@/services';
import type {
  ApiError,
  BackendMaintenanceTaskResponse,
  MaintenanceCondition,
  MaintenanceStatus,
  MaintenanceTask,
} from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';

export function MaintenanceTasksPage() {
  const { user } = useAuth();
  const { maintenanceTasks, updateMaintenanceTask, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveTasks, setLiveTasks] = useState<BackendMaintenanceTaskResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingPreviewTask, setEditingPreviewTask] = useState<MaintenanceTask | null>(null);
  const [editingLiveTask, setEditingLiveTask] = useState<BackendMaintenanceTaskResponse | null>(
    null
  );

  const [nextStatus, setNextStatus] = useState<MaintenanceStatus>('IN_PROGRESS');
  const [repairNotes, setRepairNotes] = useState('');
  const [partsReplaced, setPartsReplaced] = useState('');
  const [conditionAfterRepair, setConditionAfterRepair] = useState<MaintenanceCondition>('GOOD');
  const [noteError, setNoteError] = useState<string | null>(null);

  const loadLiveTasks = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await operatorService.getMaintenanceTasks();
      setLiveTasks(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load maintenance tasks.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveTasks();
    }
  }, [isPreviewMode, user, loadLiveTasks]);

  if (!user) return null;

  const myPreviewTasks = isPreviewMode
    ? maintenanceTasks.filter((t) => t.assignedOperatorId === user.id)
    : [];

  const openPreviewModal = (task: MaintenanceTask) => {
    setEditingPreviewTask(task);
    setEditingLiveTask(null);
    setNextStatus(task.status === 'SCHEDULED' ? 'IN_PROGRESS' : task.status);
    setRepairNotes(task.repairNotes ?? '');
    setPartsReplaced(task.partsReplaced ?? '');
    setNoteError(null);
  };

  const openLiveModal = (task: BackendMaintenanceTaskResponse) => {
    setEditingLiveTask(task);
    setEditingPreviewTask(null);
    setNextStatus(task.status === 'SCHEDULED' ? 'IN_PROGRESS' : task.status);
    setRepairNotes('');
    setPartsReplaced('');
    setConditionAfterRepair('GOOD');
    setNoteError(null);
  };

  const handleSaveTask = async () => {
    if (nextStatus === 'COMPLETED' && repairNotes.trim().length < 5) {
      setNoteError('Add brief repair/completion notes before marking completed.');
      return;
    }

    if (!isPreviewMode && editingLiveTask) {
      setSaving(true);
      try {
        const res = await operatorService.updateMaintenanceTask(editingLiveTask.id, {
          status: nextStatus,
          repairNotes: repairNotes.trim() || undefined,
          partsReplaced: partsReplaced.trim() || undefined,
          conditionAfterRepair: nextStatus === 'COMPLETED' ? conditionAfterRepair : undefined,
        });
        setLiveTasks((prev) => prev.map((t) => (t.id === res.data.id ? res.data : t)));
        toast.success('Maintenance task updated', `${editingLiveTask.title} set to ${nextStatus}.`);
        setEditingLiveTask(null);
      } catch (err) {
        const apiErr = err as ApiError;
        setNoteError(apiErr.message || 'Unable to update maintenance task.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!editingPreviewTask) return;
    updateMaintenanceTask(editingPreviewTask.id, {
      status: nextStatus,
      repairNotes: repairNotes.trim() || undefined,
      partsReplaced: partsReplaced.trim() || undefined,
    });
    toast.success(
      'Maintenance task updated',
      `${editingPreviewTask.title} set to ${nextStatus} (sample).`
    );
    setEditingPreviewTask(null);
  };

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading maintenance tasks..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance Tasks"
        description="View repair tasks assigned to you, log parts replaced, and record completion notes."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Tasks" showDot={false} />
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
            onClick={() => void loadLiveTasks()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!isPreviewMode ? (
        liveTasks.length === 0 ? (
          <EmptyState
            title="No maintenance tasks assigned"
            description="Preventive servicing or breakdown repair tasks assigned to you will appear here."
            icon={<Wrench className="h-6 w-6" />}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {liveTasks.map((task) => {
              const latestRecord = task.records[task.records.length - 1];
              return (
                <SectionCard
                  key={task.id}
                  title={task.title}
                  description={`${task.equipmentName} · Scheduled ${formatDate(task.scheduledDate)}`}
                  actions={<StatusBadge status={task.status} />}
                >
                  <p className="text-sm text-slate-600">
                    {task.description || 'No description provided.'}
                  </p>

                  {(latestRecord || task.completedAt) && (
                    <div className="mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                      {latestRecord?.partsReplaced && (
                        <p>
                          <strong className="text-slate-900">Parts Replaced:</strong>{' '}
                          {latestRecord.partsReplaced}
                        </p>
                      )}
                      {latestRecord?.repairNotes && (
                        <p>
                          <strong className="text-slate-900">Latest Repair Notes:</strong>{' '}
                          {latestRecord.repairNotes}
                        </p>
                      )}
                      {task.completedAt && (
                        <p className="text-[11px] text-slate-500">
                          Completed {formatDateTime(task.completedAt)}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                    {task.status === 'COMPLETED' || task.status === 'CANCELLED' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {task.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openLiveModal(task)}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        Update Task
                      </button>
                    )}
                  </div>
                </SectionCard>
              );
            })}
          </div>
        )
      ) : myPreviewTasks.length === 0 ? (
        <EmptyState
          title="No maintenance tasks assigned"
          description="Preventive servicing or breakdown repair tasks assigned to you will appear here."
          icon={<Wrench className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {myPreviewTasks.map((task) => (
            <SectionCard
              key={task.id}
              title={task.title}
              description={`${task.equipmentName} · Scheduled ${formatDate(task.scheduledDate)}`}
              actions={<StatusBadge status={task.status} />}
            >
              <p className="text-sm text-slate-600">{task.description}</p>

              {(task.partsReplaced || task.repairNotes || task.completedAt) && (
                <div className="mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  {task.partsReplaced && (
                    <p>
                      <strong className="text-slate-900">Parts Replaced:</strong>{' '}
                      {task.partsReplaced}
                    </p>
                  )}
                  {task.repairNotes && (
                    <p>
                      <strong className="text-slate-900">Repair Notes:</strong> {task.repairNotes}
                    </p>
                  )}
                  {task.completedAt && (
                    <p className="text-[11px] text-slate-500">
                      Completed {formatDateTime(task.completedAt)}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                {task.status === 'COMPLETED' ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Completed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openPreviewModal(task)}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                    Update Task
                  </button>
                )}
              </div>
            </SectionCard>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editingPreviewTask || editingLiveTask)}
        onClose={() => {
          setEditingPreviewTask(null);
          setEditingLiveTask(null);
        }}
        title="Update Maintenance Task"
        description={
          editingLiveTask
            ? `${editingLiveTask.title} — ${editingLiveTask.equipmentName}`
            : editingPreviewTask
              ? `${editingPreviewTask.title} — ${editingPreviewTask.equipmentName}`
              : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setEditingPreviewTask(null);
                setEditingLiveTask(null);
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveTask()}
              className="btn-primary"
            >
              {saving ? 'Saving...' : 'Save Update'}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <FormSelect
            label="Task Status"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as MaintenanceStatus)}
            options={[
              { value: 'SCHEDULED', label: 'Scheduled' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'COMPLETED', label: 'Completed' },
            ]}
          />
          {!isPreviewMode && nextStatus === 'COMPLETED' && (
            <FormSelect
              label="Condition After Repair"
              value={conditionAfterRepair}
              onChange={(e) => setConditionAfterRepair(e.target.value as MaintenanceCondition)}
              options={[
                { value: 'EXCELLENT', label: 'Excellent' },
                { value: 'GOOD', label: 'Good' },
                { value: 'NEEDS_SERVICE', label: 'Needs Service' },
              ]}
            />
          )}
          <FormInput
            label="Parts Replaced (optional)"
            value={partsReplaced}
            onChange={(e) => setPartsReplaced(e.target.value)}
            placeholder="e.g. Hose clamp, pressure seal"
          />
          <FormTextarea
            label="Repair / Completion Notes"
            value={repairNotes}
            onChange={(e) => {
              setRepairNotes(e.target.value);
              setNoteError(null);
            }}
            placeholder="Describe checks performed and repair outcome..."
            error={noteError ?? undefined}
            required={nextStatus === 'COMPLETED'}
          />
        </div>
      </Modal>
    </div>
  );
}
