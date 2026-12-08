import { cn } from '@/lib/utils';

export function ResponsiveTable({
  ariaLabel,
  ariaLabelledBy,
  maxHeightClass = 'max-h-[420px]',
  className,
  children,
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={cn('responsive-table-wrapper apple-scrollbar', maxHeightClass, className)}
    >
      <table className="responsive-table">{children}</table>
    </div>
  );
}

export function TableHeader({ className, ...props }) {
  return <thead className={cn('bg-[#F8F7F4]', className)} {...props} />;
}

export function TableBody({ className, ...props }) {
  return <tbody className={cn('divide-y divide-black/[0.05]', className)} {...props} />;
}

export function TableRow({ className, ...props }) {
  return <tr className={cn('transition-colors hover:bg-[#FAF9F6]', className)} {...props} />;
}

export function TableHead({ className, ...props }) {
  return (
    <th
      scope="col"
      className={cn(
        'bg-[#F8F7F4] px-3.5 py-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6E6E73] first:rounded-l-xl last:rounded-r-xl whitespace-nowrap',
        className
      )}
      {...props}
    />
  );
}

export function TableCell({ className, dataLabel, ...props }) {
  return (
    <td
      data-label={dataLabel}
      className={cn('px-3.5 py-3 text-[13.5px] text-[#1D1D1F] align-middle', className)}
      {...props}
    />
  );
}
