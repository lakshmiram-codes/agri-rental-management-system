import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Info, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { FormInput } from '@/components/forms/FormInput';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { adminService } from '@/services';
import type { ApiError } from '@/types';
import { formatDateTime } from '@/utils/format';
import { isPositiveNumber, isValidEmail, type ValidationErrors } from '@/utils/validation';

export function PlatformSettingsPage() {
  const { user } = useAuth();
  const { settings, updatePlatformSettings, resetPreviewData, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [platformName, setPlatformName] = useState(settings.platformName);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [defaultCurrency, setDefaultCurrency] = useState(settings.defaultCurrency || 'INR');
  const [maxDuration, setMaxDuration] = useState(String(settings.maxBookingDurationHours));
  const [requireOwnerApproval, setRequireOwnerApproval] = useState(settings.requireOwnerApproval);
  const [allowGroupBookings, setAllowGroupBookings] = useState(settings.allowGroupBookings);
  const [enableConflictWarnings, setEnableConflictWarnings] = useState(
    settings.enableConflictWarnings
  );
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [updatedAt, setUpdatedAt] = useState(settings.updatedAt);

  const [errors, setErrors] = useState<
    ValidationErrors<'platformName' | 'supportEmail' | 'maxDuration'>
  >({});
  const [resetOpen, setResetOpen] = useState(false);

  const loadLiveSettings = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getSettings();
      const s = res.data;
      setPlatformName(s.platformName);
      setSupportEmail(s.supportEmail);
      setSupportPhone(s.supportPhone);
      setDefaultCurrency(s.defaultCurrency || 'INR');
      setMaxDuration(String(s.maxBookingDurationHours));
      setRequireOwnerApproval(s.requireOwnerApproval);
      setAllowGroupBookings(s.allowGroupBookings);
      setEnableConflictWarnings(s.enableConflictWarnings);
      setMaintenanceMode(s.maintenanceMode);
      setUpdatedAt(s.updatedAt);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load platform settings.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode) {
      void loadLiveSettings();
    }
  }, [isPreviewMode, loadLiveSettings]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!platformName.trim()) next.platformName = 'Platform name is required.';
    if (!isValidEmail(supportEmail)) next.supportEmail = 'Enter a valid support email.';
    if (!isPositiveNumber(maxDuration)) next.maxDuration = 'Must be greater than 0 hours.';

    setErrors(next);
    if (Object.keys(next).length > 0 || !user) return;

    if (!isPreviewMode) {
      setSaving(true);
      try {
        const res = await adminService.updateSettings({
          platformName: platformName.trim(),
          supportEmail: supportEmail.trim(),
          supportPhone: supportPhone.trim(),
          defaultCurrency: defaultCurrency.trim() || 'INR',
          requireOwnerApproval,
          allowGroupBookings,
          enableConflictWarnings,
          maintenanceMode,
          maxBookingDurationHours: Math.round(Number(maxDuration)),
        });
        setUpdatedAt(res.data.updatedAt);
        toast.success('Platform settings saved', 'Configuration updated and audit logged.');
      } catch (err) {
        const apiErr = err as ApiError;
        toast.error('Unable to save settings', apiErr.message);
      } finally {
        setSaving(false);
      }
      return;
    }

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

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading platform settings..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings"
        description={`Last updated ${formatDateTime(updatedAt)}`}
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Config" showDot={false} />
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
            onClick={() => void loadLiveSettings()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {isPreviewMode && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            Changes here are stored strictly in browser local preview state and{' '}
            <strong>do not</strong> modify a live platform or Spring Boot configuration.
          </p>
        </div>
      )}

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
                <p className="text-xs text-slate-500">
                  New rental vendors remain pending until reviewed.
                </p>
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
                <p className="text-xs text-slate-500">
                  Enable shared collective requests by farmers.
                </p>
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
                <p className="text-xs text-slate-500">
                  Surface overlapping schedule warnings across booking flows.
                </p>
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
                <p className="font-medium text-slate-900">Maintenance Mode Flag</p>
                <p className="text-xs text-slate-500">
                  Platform-wide maintenance flag persisted in singleton settings.
                </p>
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
            <button type="submit" disabled={saving} className="btn-primary ml-auto">
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Settings'}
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
