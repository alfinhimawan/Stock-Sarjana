import { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Select = forwardRef(
  ({ className, wrapperClassName, icon: Icon, children, ...props }, ref) => {
    return (
      <div className={cn('relative inline-flex items-center', wrapperClassName)}>
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3 h-4 w-4 text-[#6E6E73]"
          />
        )}
        <select
          ref={ref}
          className={cn(
            'h-10 w-full appearance-none rounded-[12px] border border-black/[0.09] bg-white pr-9 text-sm text-[#1D1D1F] shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition-all',
            'hover:border-black/[0.15] hover:bg-[#FAF9F6] focus:outline-none focus:border-[#EA580C] focus:ring-4 focus:ring-[#EA580C]/12',
            Icon ? 'pl-9' : 'pl-3.5',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 h-4 w-4 text-[#6E6E73]"
        />
      </div>
    );
  }
);

Select.displayName = 'Select';
