import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm',
  {
    variants: {
      variant: {
        warning: 'border-[#F4A938] bg-[#FFF8EC] text-[#B45309]',
        error: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
        success: 'border-[#BBF7D0] bg-[#ECFDF3] text-[#15803D]',
        info: 'border-[#EAECEF] bg-[#F6F7F9] text-[#4B5563]',
      },
    },
    defaultVariants: {
      variant: 'info',
    },
  }
);

export function Alert({ className, variant, role = 'status', ...props }) {
  return <div role={role} className={cn(alertVariants({ variant }), className)} {...props} />;
}
