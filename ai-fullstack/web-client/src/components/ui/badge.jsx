import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold tracking-[-0.005em] leading-none whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-[#1D1D1F] text-white',
        brand: 'bg-[#EA580C]/[0.11] text-[#C2410C]',
        neutral: 'bg-[#F2F1EC] text-[#57534E]',
        info: 'bg-[#0071E3]/[0.10] text-[#0066CC]',
        success: 'bg-[#16A34A]/[0.11] text-[#15803D]',
        danger: 'bg-[#DC2626]/[0.10] text-[#DC2626]',
        warning: 'bg-[#F59E0B]/[0.14] text-[#B45309]',
        outline: 'border border-black/[0.09] bg-white text-[#3F3F46]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
