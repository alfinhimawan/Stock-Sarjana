import { cn } from '@/lib/utils';

/**
 * Kontrol pemilihan rentang waktu bergaya Apple Stocks / Apple Health (1Mgg, 1Bln, 3Bln, YTD, dll).
 */
export function TimeframeTabs({
  options,
  value,
  onChange,
  ariaLabel = 'Pilih rentang waktu grafik',
  size = 'default',
  className,
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-0.5 rounded-full bg-[#F2F1EC] p-1',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'rounded-full font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]',
              size === 'sm' ? 'px-2.5 py-1 text-[11.5px]' : 'px-3.5 py-1.5 text-xs',
              active
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(28,25,23,0.10)]'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
