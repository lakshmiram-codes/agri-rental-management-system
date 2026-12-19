import {
  AlertTriangle,
  Bell,
  BellOff,
  Briefcase,
  Calendar,
  CheckCheck,
  CreditCard,
  Receipt,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { BackendNotificationType, Notification } from '@/types';
import { formatDateTime } from '@/utils/format';
import { cn } from '@/utils/cn';

const TYPE_STYLES: Record<BackendNotificationType, string> = {
  BOOKING: 'bg-agri-50 text-agri-700',
  JOB: 'bg-sky-50 text-sky-700',
  MAINTENANCE: 'bg-amber-50 text-amber-700',
  BREAKDOWN: 'bg-red-50 text-red-700',
  PAYMENT: 'bg-emerald-50 text-emerald-700',
  INVOICE: 'bg-emerald-50 text-emerald-700',
  APPROVAL: 'bg-purple-50 text-purple-700',
  SYSTEM: 'bg-slate-100 text-slate-600',
};

function NotificationIcon({ type }: { type: BackendNotificationType }) {
  const cls = 'h-4 w-4';
  switch (type) {
    case 'BOOKING':
      return <Calendar className={cls} aria-hidden="true" />;
    case 'JOB':
      return <Briefcase className={cls} aria-hidden="true" />;
    case 'MAINTENANCE':
      return <Wrench className={cls} aria-hidden="true" />;
    case 'BREAKDOWN':
      return <AlertTriangle className={cls} aria-hidden="true" />;
    case 'PAYMENT':
      return <CreditCard className={cls} aria-hidden="true" />;
    case 'INVOICE':
      return <Receipt className={cls} aria-hidden="true" />;
    case 'APPROVAL':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    default:
      return <Bell className={cls} aria-hidden="true" />;
  }
}

export interface NotificationPanelProps {
  notifications: ReadonlyArray<Notification>;
  unavailable?: boolean;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onSelectNotification?: (notification: Notification) => void;
  onClose?: () => void;
  className?: string;
}

export function NotificationPanel({
  notifications,
  unavailable = false,
  onMarkAsRead,
  onMarkAllAsRead,
  onSelectNotification,
  onClose,
  className,
}: NotificationPanelProps) {
  const unreadCount = notifications.filter((item) => !item.read).length;

  return (
    <div
      className={cn(
        'w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96',
        className
      )}
      role="region"
      aria-label="Notifications"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
          {unreadCount > 0 && (
            <span className="rounded-full bg-agri-100 px-2 py-0.5 text-xs font-semibold text-agri-800">
              {unreadCount} new
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            className="inline-flex items-center gap-1 text-xs font-medium text-agri-700 hover:text-agri-800"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Mark all read
          </button>
        )}
      </div>

      <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
        {unavailable ? (
          <div className="px-4 py-8 text-center">
            <BellOff className="mx-auto mb-2 h-6 w-6 text-amber-500" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-800">
              Notification feed unavailable
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Live notification list/read endpoints (<code>GET /api/notifications</code>) are not
              configured in this release. Check your booking, job, and approval queues directly.
            </p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Bell className="mx-auto mb-2 h-6 w-6 text-slate-300" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700">All caught up</p>
            <p className="mt-0.5 text-xs text-slate-500">
              You have no notifications right now.
            </p>
          </div>
        ) : (
          notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (!item.read) {
                  onMarkAsRead(item.id);
                }
                onSelectNotification?.(item);
                onClose?.();
              }}
              className={cn(
                'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50',
                !item.read && 'bg-agri-50/40'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                  TYPE_STYLES[item.type]
                )}
              >
                <NotificationIcon type={item.type} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p
                    className={cn(
                      'text-sm leading-snug',
                      item.read ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'
                    )}
                  >
                    {item.title}
                  </p>
                  {!item.read && (
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-agri-600"
                      aria-label="Unread"
                    />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                  {item.message}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {formatDateTime(item.createdAt)}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

