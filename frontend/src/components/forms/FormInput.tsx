import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
  rightAdornment?: ReactNode;
  containerClassName?: string;
}

export function FormInput({
  label,
  error,
  helperText,
  leftIcon,
  rightAdornment,
  id,
  required,
  className,
  containerClassName,
  ...rest
}: FormInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="label-base">
          {label}
          {required && (
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3 text-slate-400">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={cn(
            'input-base',
            Boolean(leftIcon) && 'pl-9',
            Boolean(rightAdornment) && 'pr-10',
            Boolean(error) &&
              'border-red-400 focus:border-red-500 focus:ring-red-500/20',
            className
          )}
          {...rest}
        />
        {rightAdornment && (
          <span className="absolute right-2.5 flex items-center text-slate-500">
            {rightAdornment}
          </span>
        )}
      </div>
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

