import { createContext, useContext, type ReactNode } from 'react';
import { ToastContainer } from '@/components/common/Toast';
import { useToast, type ToastItem, type ToastVariant } from '@/hooks/useToast';

export interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (toast: Omit<ToastItem, 'id'>) => string;
  toast: {
    success: (title: string, description?: string) => string;
    error: (title: string, description?: string) => string;
    warning: (title: string, description?: string) => string;
    info: (title: string, description?: string) => string;
  };
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { toasts, showToast, dismissToast, clearToasts } = useToast();

  const createHelper =
    (variant: ToastVariant) => (title: string, description?: string) =>
      showToast({ variant, title, description });

  const value: ToastContextValue = {
    toasts,
    showToast,
    toast: {
      success: createHelper('success'),
      error: createHelper('error'),
      warning: createHelper('warning'),
      info: createHelper('info'),
    },
    dismissToast,
    clearToasts,
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToastContext(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToastContext must be used within a ToastProvider');
  }
  return context;
}
