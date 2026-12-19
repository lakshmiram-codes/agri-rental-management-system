import type { MonthlyMetricPoint } from '@/types';
import { cn } from '@/utils/cn';

export interface SimpleBarChartProps {
  data: ReadonlyArray<MonthlyMetricPoint>;
  formatValue?: (value: number) => string;
  height?: number;
  barColorClass?: string;
  className?: string;
}

export function SimpleBarChart({
  data,
  formatValue = (val) => val.toLocaleString('en-IN'),
  height = 200,
  barColorClass = 'bg-agri-700 hover:bg-agri-800',
  className,
}: SimpleBarChartProps) {
  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-slate-500">
        No chart data available.
      </p>
    );
  }

  const maxValue = Math.max(1, ...data.map((point) => point.value));

  return (
    <div className={cn('w-full', className)}>
      <div
        className="flex items-end justify-between gap-2 border-b border-slate-200 px-1 pb-2"
        style={{ height }}
        role="img"
        aria-label="Bar chart"
      >
        {data.map((point) => {
          const percent = Math.max(4, Math.round((point.value / maxValue) * 100));
          return (
            <div
              key={point.label}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            >
              <span className="text-[11px] font-medium text-slate-600 opacity-0 transition-opacity group-hover:opacity-100">
                {formatValue(point.value)}
              </span>
              <div
                className={cn(
                  'w-full max-w-[44px] rounded-t-md transition-colors',
                  barColorClass
                )}
                style={{ height: `${percent}%` }}
                title={`${point.label}: ${formatValue(point.value)}`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 px-1">
        {data.map((point) => (
          <span
            key={point.label}
            className="flex-1 truncate text-center text-[11px] font-medium text-slate-500"
          >
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}

