import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface SectionCardProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
  className?: string;
}

export function SectionCard({
  title,
  description,
  actions,
  children,
  bodyClassName,
  className,
}: SectionCardProps) {
  const hasHeader = Boolean(title || description || actions);

  return (
    <section className={cn('card overflow-hidden', className)}>
      {hasHeader && (
        <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {title && (
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            )}
            {description && (
              <p className="mt-0.5 text-xs text-slate-500">{description}</p>
            )}
          </div>
          {actions && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          )}
        </div>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

