import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type StatCardTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const ICON_TONE_CLASSES: Record<StatCardTone, string> = {
  primary: 'bg-agri-50 text-agri-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
  info: 'bg-sky-50 text-sky-700',
  neutral: 'bg-slate-100 text-slate-700',
};

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  tone?: StatCardTone;
  trend?: {
    label: string;
    positive?: boolean;
  };
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  tone = 'primary',
  trend,
  onClick,
  className,
}: StatCardProps) {
  const isInteractive = Boolean(onClick);
  const Wrapper = isInteractive ? 'button' : 'div';

  return (
    <Wrapper
      type={isInteractive ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'card flex w-full items-start justify-between gap-4 p-5 text-left',
        isInteractive && 'card-hover cursor-pointer focus-visible:ring-2 focus-visible:ring-agri-600',
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          {value}
        </p>
        {(subtitle || trend) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            {trend && (
              <span
                className={cn(
                  'font-medium',
                  trend.positive === false ? 'text-red-600' : 'text-emerald-700'
                )}
              >
                {trend.label}
              </span>
            )}
            {subtitle && <span className="text-slate-500">{subtitle}</span>}
          </div>
        )}
      </div>
      <div
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
          ICON_TONE_CLASSES[tone]
        )}
        aria-hidden="true"
      >
        {icon}
      </div>
    </Wrapper>
  );
}

