import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef(({ className, type = 'text', error = false, ...props }, ref) => {
  return (
    <input
      ref={ref}
      type={type}
      aria-invalid={error ? 'true' : undefined}
      className={cn(
        'field-input flex h-11 w-full rounded-[12px] border bg-[#FAF9F6] px-3.5 text-sm text-[#1D1D1F] placeholder:text-[#A1A1AA] transition-all',
        'hover:border-black/[0.14] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EA580C]/12 focus:border-[#EA580C]',
        'disabled:cursor-not-allowed disabled:bg-[#F3F2EE] disabled:text-[#86868B]',
        error
          ? 'border-[#EF4444] bg-[#FEF2F2]/60 text-[#DC2626] focus:border-[#EF4444] focus:ring-[#EF4444]/15'
          : 'border-black/[0.09]',
        className
      )}
      {...props}
    />
  );
});

Input.displayName = 'Input';

export const Textarea = forwardRef(({ className, error = false, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      aria-invalid={error ? 'true' : undefined}
      className={cn(
        'field-input flex min-h-[92px] w-full rounded-[12px] border bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1D1D1F] placeholder:text-[#A1A1AA] transition-all resize-y',
        'hover:border-black/[0.14] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#EA580C]/12 focus:border-[#EA580C]',
        'disabled:cursor-not-allowed disabled:bg-[#F3F2EE] disabled:text-[#86868B]',
        error
          ? 'border-[#EF4444] bg-[#FEF2F2]/60 focus:border-[#EF4444] focus:ring-[#EF4444]/15'
          : 'border-black/[0.09]',
        className
      )}
      {...props}
    />
  );
});

Textarea.displayName = 'Textarea';

export function Label({ className, ...props }) {
  return (
    <label
      className={cn('block text-[13px] font-medium text-[#3F3F46] mb-1.5', className)}
      {...props}
    />
  );
}

/**
 * Input dengan satuan di sisi kanan (seperti "potong") bergaya Apple inset.
 */
export const InputWithSuffix = forwardRef(
  ({ suffix, withDivider = false, error = false, className, wrapperClassName, ...props }, ref) => {
    return (
      <div
        className={cn(
          'flex h-11 w-full items-center rounded-[12px] border bg-[#FAF9F6] transition-all overflow-hidden',
          'hover:border-black/[0.14] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#EA580C]/12 focus-within:border-[#EA580C]',
          error
            ? 'border-[#EF4444] bg-[#FEF2F2]/60 focus-within:border-[#EF4444] focus-within:ring-[#EF4444]/15'
            : 'border-black/[0.09]',
          wrapperClassName
        )}
      >
        <input
          ref={ref}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            'h-full w-full min-w-0 bg-transparent px-3.5 text-sm font-semibold focus:outline-none placeholder:font-normal placeholder:text-[#A1A1AA] tabular-nums',
            error ? 'text-[#DC2626]' : 'text-[#1D1D1F]',
            className
          )}
          {...props}
        />
        {suffix && (
          <span
            className={cn(
              'shrink-0 px-3.5 text-[13px] font-medium text-[#6E6E73] select-none',
              withDivider && 'border-l border-black/[0.07] h-full inline-flex items-center bg-black/[0.015]'
            )}
          >
            {suffix}
          </span>
        )}
      </div>
    );
  }
);

InputWithSuffix.displayName = 'InputWithSuffix';
