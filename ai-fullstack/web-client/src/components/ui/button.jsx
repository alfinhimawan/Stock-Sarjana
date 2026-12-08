import { forwardRef } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[13.5px] font-semibold tracking-[-0.01em] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none active:scale-[0.985]',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-b from-[#F06514] to-[#DC4E04] text-white shadow-[0_2px_10px_-2px_rgba(234,88,12,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] hover:brightness-[1.04]',
        dark: 'bg-[#1D1D1F] text-white shadow-[0_2px_8px_-2px_rgba(29,29,31,0.3)] hover:bg-[#2C2C2E]',
        outline:
          'border border-black/[0.09] bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(28,25,23,0.04)] hover:bg-[#F7F6F2]',
        soft: 'bg-[#EA580C]/[0.10] text-[#C2410C] hover:bg-[#EA580C]/[0.16]',
        secondary: 'bg-[#F2F1EC] text-[#1D1D1F] hover:bg-[#E8E6DF]',
        ghost: 'text-[#4B5563] hover:bg-[#F2F1EC] hover:text-[#1D1D1F]',
        destructive: 'bg-[#DC2626] text-white hover:bg-[#B91C1C]',
        link: 'text-[#EA580C] underline-offset-4 hover:underline p-0 h-auto rounded-none',
      },
      size: {
        default: 'h-10 px-4.5 px-5 py-2',
        sm: 'h-9 px-3.5 text-[12.5px]',
        lg: 'h-11 px-6 text-[14px]',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export const Button = forwardRef(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
