import { useState } from 'react';
import { CheckCircle2, Wrench } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { MaintenanceStatus, MaintenanceTask } from '@/types';
import { formatDate, formatDateTime } from '@/utils/format';

export function MaintenanceTasksPage() {
  const { user } = useAuth();
  const { maintenanceTasks, updateMaintenanceTask, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [editingTask, setEditingTask] = useState<MaintenanceTask | null>(null);
  const [nextStatus, setNextStatus] = useState<MaintenanceStatus>('IN_PROGRESS');
  const [repairNotes, setRepairNotes] = useState('');
  const [partsReplaced, setPartsReplaced] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  if (!user) return null;

  const myTasks = maintenanceTasks.filter((t) => t.assignedOperatorId === user.id);

  const openUpdateModal = (task: MaintenanceTask) => {
    setEditingTask(task);
    setNextStatus(task.status === 'SCHEDULED' ? 'IN_PROGRESS' : task.status);
    setRepairNotes(task.repairNotes ?? '');
    setPartsReplaced(task.partsReplaced ?? '');
    setNoteError(null);
  };

  const handleSaveTask = () => {
    if (!editingTask) return;
    if (nextStatus === 'COMPLETED' && repairNotes.trim().length < 5) {
      setNoteError('Add brief repair/completion notes before marking completed.');
      return;
    }

    updateMaintenanceTask(editingTask.id, {
      status: nextStatus,
      repairNotes: repairNotes.trim() || undefined,
      partsReplaced: partsReplaced.trim() || undefined,
    });
    toast.success(
      'Maintenance task updated',
      `${editingTask.title} set to ${nextStatus} (sample).`
    );
    setEditingTask(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance Tasks"
        description="View repair tasks assigned to you, log parts replaced, and record completion notes."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Tasks" showDot={false} /> : undefined}
      />

      {myTasks.length === 0 ? (
        <EmptyState
          title="No maintenance tasks assigned"
          description="Preventive servicing or breakdown repair tasks assigned to you will appear here."
          icon={<Wrench className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {myTasks.map((task) => (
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
                      <strong className="text-slate-900">Repair Notes:</strong>{' '}
                      {task.repairNotes}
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
                    onClick={() => openUpdateModal(task)}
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
        open={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        title="Update Maintenance Task"
        description={editingTask ? `${editingTask.title} — ${editingTask.equipmentName}` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setEditingTask(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleSaveTask} className="btn-primary">
              Save Update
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
