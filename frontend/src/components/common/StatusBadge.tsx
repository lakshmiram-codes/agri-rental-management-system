import type { StatusTone } from '@/types';
import { cn } from '@/utils/cn';
import { formatStatusLabel } from '@/utils/format';

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  warning: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  danger: 'bg-red-50 text-red-700 ring-red-600/20',
  info: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  primary: 'bg-agri-50 text-agri-800 ring-agri-600/20',
};

const DOT_CLASSES: Record<StatusTone, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-sky-500',
  neutral: 'bg-slate-400',
  primary: 'bg-agri-600',
};

const STATUS_TONE_MAP: Record<string, StatusTone> = {
  // Positive
  ACTIVE: 'success',
  APPROVED: 'success',
  AVAILABLE: 'success',
  COMPLETED: 'success',
  VERIFIED: 'success',
  CONFIRMED: 'success',
  PAID: 'success',
  SETTLED: 'success',
  CONVERTED: 'success',
  RESOLVED: 'success',
  CLOSED: 'neutral',
  EXCELLENT: 'success',
  GOOD: 'primary',
  SUCCESS: 'success',

  // Active / In progress
  SCHEDULED: 'info',
  IN_PROGRESS: 'info',
  IN_USE: 'info',
  ON_JOB: 'info',
  ASSIGNED: 'info',
  ISSUED: 'info',
  BOOKED: 'primary',
  FORMING: 'info',
  NOTIFIED: 'info',
  ALTERNATIVE_SUGGESTED: 'info',
  ALTERNATIVE_PROPOSED: 'info',

  // Warning / Pending
  PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  PENDING_REVIEW: 'warning',
  WAITING: 'warning',
  INVITED: 'warning',
  PARTIAL: 'warning',
  PARTIALLY_PAID: 'warning',
  PARTIALLY_SETTLED: 'warning',
  NEEDS_SERVICE: 'warning',
  MEDIUM: 'warning',
  REQUESTED: 'warning',
  WAITLISTED: 'warning',
  UNDER_REVIEW: 'warning',
  MAINTENANCE: 'warning',
  MAINTENANCE_ASSIGNED: 'warning',
  ON_LEAVE: 'neutral',
  OPEN: 'warning',
  WARNING: 'warning',
  DETECTED: 'warning',

  // Negative / Urgent
  REJECTED: 'danger',
  DECLINED: 'danger',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  REMOVED: 'neutral',
  DISPUTED: 'danger',
  OVERDUE: 'danger',
  HIGH: 'danger',
  CRITICAL: 'danger',
  REPORTED: 'danger',
  OUT_OF_ORDER: 'danger',
  UNAVAILABLE: 'neutral',
  INACTIVE: 'neutral',
  FAILED: 'danger',
  LOW: 'neutral',

  // Roles
  FARMER: 'primary',
  OPERATOR: 'info',
  OWNER: 'warning',
  ADMIN: 'danger',
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
  tone?: StatusTone;
  showDot?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  label,
  tone,
  showDot = true,
  className,
}: StatusBadgeProps) {
  const normalized = status.trim().toUpperCase().replace(/\s+/g, '_');
  const resolvedTone: StatusTone = tone ?? STATUS_TONE_MAP[normalized] ?? 'neutral';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        TONE_CLASSES[resolvedTone],
        className
      )}
    >
      {showDot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[resolvedTone])}
          aria-hidden="true"
        />
      )}
      {label ?? formatStatusLabel(status)}
    </span>
  );
}

