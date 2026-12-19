import { useId } from 'react';
import type { SelectOption } from '@/types';
import { cn } from '@/utils/cn';

export interface FilterDropdownProps<T extends string = string> {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<SelectOption<T>>;
  allLabel?: string;
  ariaLabel?: string;
  className?: string;
}

export function FilterDropdown<T extends string = string>({
  label,
  value,
  onChange,
  options,
  allLabel = 'All',
  ariaLabel,
  className,
}: FilterDropdownProps<T>) {
  const selectId = useId();

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="whitespace-nowrap text-xs font-medium text-slate-500"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel ?? label ?? 'Filter option'}
        className="input-base min-w-[140px] py-2 text-sm"
      >
        <option value="ALL">{allLabel}</option>
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

