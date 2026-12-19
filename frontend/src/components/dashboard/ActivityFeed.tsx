import type { ReactNode } from 'react';
import { formatDateTime } from '@/utils/format';
import { cn } from '@/utils/cn';

export interface ActivityFeedItem {
  id: string;
  title: string;
  description?: string;
  timestamp: string;
  icon?: ReactNode;
  badge?: ReactNode;
}

export interface ActivityFeedProps {
  items: ReadonlyArray<ActivityFeedItem>;
  emptyMessage?: string;
  className?: string;
}

export function ActivityFeed({
  items,
  emptyMessage = 'No recent activity recorded yet.',
  className,
}: ActivityFeedProps) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">{emptyMessage}</p>;
  }

  return (
    <ul className={cn('divide-y divide-slate-100', className)}>
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
          {item.icon && (
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-agri-50 text-agri-700">
              {item.icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-900">{item.title}</p>
              {item.badge}
            </div>
            {item.description && (
              <p className="mt-0.5 text-xs text-slate-600">{item.description}</p>
            )}
            <p className="mt-1 text-[11px] text-slate-400">
              {formatDateTime(item.timestamp)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

