import { cn } from '@/lib/utils';

export function BrandLogo({ size = 'md', className }) {
  const sizes = {
    sm: 'h-8 w-8 rounded-[10px]',
    md: 'h-10 w-10 rounded-[12px]',
    lg: 'h-16 w-16 rounded-[18px]',
    xl: 'h-[72px] w-[72px] rounded-[20px]',
  };

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-[#FBBF24] to-[#EA580C] ring-1 ring-inset ring-black/10 shadow-[0_4px_12px_-2px_rgba(234,88,12,0.32)]',
        sizes[size],
        className
      )}
    >
      <img
        src="/logo-ags.jpg"
        alt="Logo Ayam Geprek Sarjana"
        className="h-full w-full object-cover"
      />
    </span>
  );
}
