import { useState, type FormEvent } from 'react';
import { Info, RotateCcw, Save } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { FormInput } from '@/components/forms/FormInput';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { formatDateTime } from '@/utils/format';
import { isPositiveNumber, isValidEmail, type ValidationErrors } from '@/utils/validation';

export function PlatformSettingsPage() {
  const { user } = useAuth();
  const { settings, updatePlatformSettings, resetPreviewData, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [platformName, setPlatformName] = useState(settings.platformName);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [maxDuration, setMaxDuration] = useState(String(settings.maxBookingDurationHours));
  const [requireOwnerApproval, setRequireOwnerApproval] = useState(settings.requireOwnerApproval);
  const [allowGroupBookings, setAllowGroupBookings] = useState(settings.allowGroupBookings);
  const [enableConflictWarnings, setEnableConflictWarnings] = useState(
    settings.enableConflictWarnings
  );
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [errors, setErrors] = useState<
    ValidationErrors<'platformName' | 'supportEmail' | 'maxDuration'>
  >({});
  const [resetOpen, setResetOpen] = useState(false);

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!platformName.trim()) next.platformName = 'Platform name is required.';
    if (!isValidEmail(supportEmail)) next.supportEmail = 'Enter a valid support email.';
    if (!isPositiveNumber(maxDuration)) next.maxDuration = 'Must be greater than 0 hours.';

    setErrors(next);
    if (Object.keys(next).length > 0 || !user) return;

    updatePlatformSettings(
      {
        platformName: platformName.trim(),
        supportEmail: supportEmail.trim(),
        supportPhone: supportPhone.trim(),
        maxBookingDurationHours: Math.round(Number(maxDuration)),
        requireOwnerApproval,
        allowGroupBookings,
        enableConflictWarnings,
        maintenanceMode,
      },
      user.fullName
    );
    toast.success(
      'Settings saved (local preview state)',
      'No live backend or production configuration was modified.'
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings"
        description={`Last updated ${formatDateTime(settings.updatedAt)}`}
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Config" showDot={false} /> : undefined}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          Changes here are stored strictly in browser local preview state and <strong>do not</strong> modify a
          live platform or Spring Boot configuration.
        </p>
      </div>

      <SectionCard title="General Settings">
        <form onSubmit={handleSave} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              label="Platform Display Name"
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              error={errors.platformName}
              required
            />
            <FormInput
              label="Support Email"
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              error={errors.supportEmail}
              required
            />
            <FormInput
              label="Support Phone"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
            />
            <FormInput
              label="Max Booking Duration (hours)"
              type="number"
              min="1"
              max="72"
              value={maxDuration}
              onChange={(e) => setMaxDuration(e.target.value)}
              error={errors.maxDuration}
              required
            />
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4 text-sm">
            <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3">
              <div>
                <p className="font-medium text-slate-900">Require Admin Approval for Owners</p>
                <p className="text-xs text-slate-500">New rental vendors remain pending until reviewed.</p>
              </div>
              <input
                type="checkbox"
                checked={requireOwnerApproval}
                onChange={(e) => setRequireOwnerApproval(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-agri-700 focus:ring-agri-600"
              />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3">
              <div>
                <p className="font-medium text-slate-900">Allow Group Bookings</p>
                <p className="text-xs text-slate-500">Enable shared collective requests by farmers.</p>
              </div>
              <input
                type="checkbox"
                checked={allowGroupBookings}
                onChange={(e) => setAllowGroupBookings(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-agri-700 focus:ring-agri-600"
              />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3">
              <div>
                <p className="font-medium text-slate-900">Enable Booking Conflict Warnings</p>
                <p className="text-xs text-slate-500">Warn users and block overlapping approvals in local preview mode.</p>
              </div>
              <input
                type="checkbox"
                checked={enableConflictWarnings}
                onChange={(e) => setEnableConflictWarnings(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-agri-700 focus:ring-agri-600"
              />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3">
              <div>
                <p className="font-medium text-slate-900">Maintenance Mode Flag (Sample)</p>
                <p className="text-xs text-slate-500">Visual toggle only — does not take down any live server.</p>
              </div>
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-agri-700 focus:ring-agri-600"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {isPreviewMode && (
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="btn-secondary text-red-600 hover:border-red-200 hover:bg-red-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reset Sample Data
              </button>
            )}
            <button type="submit" className="btn-primary ml-auto">
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Settings
            </button>
          </div>
        </form>
      </SectionCard>

      <ConfirmationDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetPreviewData();
          setResetOpen(false);
          toast.info('Sample data restored', 'All sample records returned to their initial state.');
        }}
        title="Reset Sample Data"
        description="This resets all in-browser sample bookings, equipment, users, tasks, and settings back to the default sample dataset."
        confirmLabel="Reset Sample Data"
        variant="danger"
      />
    </div>
  );
}
