import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem, ToastVariant } from '@/hooks/useToast';
import { cn } from '@/utils/cn';

const VARIANT_CLASSES: Record<ToastVariant, string> = {
  success: 'border-emerald-200 bg-white text-slate-900',
  error: 'border-red-200 bg-white text-slate-900',
  warning: 'border-amber-200 bg-white text-slate-900',
  info: 'border-sky-200 bg-white text-slate-900',
};

const ICON_CLASSES: Record<ToastVariant, string> = {
  success: 'text-emerald-600',
  error: 'text-red-600',
  warning: 'text-amber-600',
  info: 'text-sky-600',
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  const iconClass = cn('h-5 w-5 shrink-0', ICON_CLASSES[variant]);
  if (variant === 'success') return <CheckCircle2 className={iconClass} aria-hidden="true" />;
  if (variant === 'error') return <AlertCircle className={iconClass} aria-hidden="true" />;
  if (variant === 'warning') return <AlertTriangle className={iconClass} aria-hidden="true" />;
  return <Info className={iconClass} aria-hidden="true" />;
}

export interface ToastContainerProps {
  toasts: ReadonlyArray<ToastItem>;
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-lg',
            VARIANT_CLASSES[toast.variant]
          )}
        >
          <ToastIcon variant={toast.variant} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-slate-600">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

