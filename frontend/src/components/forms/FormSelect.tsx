import { useId, type SelectHTMLAttributes } from 'react';
import type { SelectOption } from '@/types';
import { cn } from '@/utils/cn';

export interface FormSelectProps<T extends string = string>
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string;
  options: ReadonlyArray<SelectOption<T>>;
  placeholder?: string;
  error?: string;
  helperText?: string;
  containerClassName?: string;
}

export function FormSelect<T extends string = string>({
  label,
  options,
  placeholder,
  error,
  helperText,
  id,
  required,
  className,
  containerClassName,
  ...rest
}: FormSelectProps<T>) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const helperId = `${selectId}-helper`;

  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label htmlFor={selectId} className="label-base">
          {label}
          {required && (
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <select
        id={selectId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : helperText ? helperId : undefined}
        className={cn(
          'input-base pr-8',
          Boolean(error) &&
            'border-red-400 focus:border-red-500 focus:ring-red-500/20',
          className
        )}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        )}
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
      {error ? (
        <p id={errorId} className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1 text-xs text-slate-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

