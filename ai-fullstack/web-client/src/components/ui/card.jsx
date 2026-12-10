import { cn } from '@/lib/utils';

export function Card({ className, ...props }) {
  return (
    <section
      className={cn(
        'rounded-[22px] border border-black/[0.06] bg-white shadow-card min-w-0 transition-shadow duration-200',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }) {
  return <div className={cn('flex flex-col space-y-1 p-5 sm:p-6', className)} {...props} />;
}

export function CardTitle({ className, ...props }) {
  return (
    <h2
      className={cn(
        'text-[16px] sm:text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]',
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }) {
  return <p className={cn('text-[13px] text-[#6E6E73]', className)} {...props} />;
}

export function CardContent({ className, ...props }) {
  return <div className={cn('p-5 sm:p-6 pt-0 sm:pt-0', className)} {...props} />;
}

export function CardFooter({ className, ...props }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 px-5 sm:px-6 pb-5 sm:pb-6 pt-0',
        className
      )}
      {...props}
    />
  );
}
