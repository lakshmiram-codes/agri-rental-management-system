import type { MonthlyMetricPoint } from '@/types';
import { cn } from '@/utils/cn';

export interface SimpleLineChartProps {
  data: ReadonlyArray<MonthlyMetricPoint>;
  formatValue?: (value: number) => string;
  height?: number;
  strokeColor?: string;
  fillColor?: string;
  className?: string;
}

export function SimpleLineChart({
  data,
  formatValue = (val) => val.toLocaleString('en-IN'),
  height = 200,
  strokeColor = '#1f5434',
  fillColor = 'rgba(39, 105, 64, 0.10)',
  className,
}: SimpleLineChartProps) {
  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-slate-500">
        No chart data available.
      </p>
    );
  }

  const width = 560;
  const paddingX = 24;
  const paddingTop = 20;
  const paddingBottom = 18;
  const plotWidth = width - paddingX * 2;
  const plotHeight = height - paddingTop - paddingBottom;
  const maxValue = Math.max(1, ...data.map((point) => point.value));
  const stepX = data.length > 1 ? plotWidth / (data.length - 1) : 0;

  const points = data.map((point, index) => {
    const x =
      data.length > 1 ? paddingX + index * stepX : paddingX + plotWidth / 2;
    const y = paddingTop + plotHeight - (point.value / maxValue) * plotHeight;
    return { x, y, label: point.label, value: point.value };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');

  const firstPt = points[0];
  const lastPt = points[points.length - 1];
  const areaPath =
    firstPt && lastPt
      ? `${linePath} L ${lastPt.x} ${paddingTop + plotHeight} L ${firstPt.x} ${paddingTop + plotHeight} Z`
      : '';

  return (
    <div className={cn('w-full', className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="Trend line chart"
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = paddingTop + plotHeight * ratio;
          return (
            <line
              key={ratio}
              x1={paddingX}
              y1={y}
              x2={width - paddingX}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray={ratio === 1 ? undefined : '4 4'}
              strokeWidth="1"
            />
          );
        })}

        {areaPath && <path d={areaPath} fill={fillColor} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((pt) => (
          <g key={pt.label}>
            <circle cx={pt.x} cy={pt.y} r="4" fill="#ffffff" stroke={strokeColor} strokeWidth="2.5">
              <title>{`${pt.label}: ${formatValue(pt.value)}`}</title>
            </circle>
          </g>
        ))}
      </svg>

      <div className="mt-1 flex items-center justify-between px-4">
        {data.map((point) => (
          <span
            key={point.label}
            className="text-[11px] font-medium text-slate-500"
          >
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}

