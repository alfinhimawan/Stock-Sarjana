import { cn } from '@/lib/utils';

const TONE_STYLES = {
  brand:
    'bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#EA580C] ring-1 ring-inset ring-[#EA580C]/15 shadow-[0_2px_8px_-2px_rgba(234,88,12,0.16)]',
  success:
    'bg-gradient-to-br from-[#F0FDF4] to-[#DCFCE7] text-[#15803D] ring-1 ring-inset ring-[#16A34A]/15 shadow-[0_2px_8px_-2px_rgba(22,163,74,0.14)]',
  amber:
    'bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7] text-[#B45309] ring-1 ring-inset ring-[#F59E0B]/20 shadow-[0_2px_8px_-2px_rgba(245,158,11,0.16)]',
  ink: 'bg-[#F3F2EE] text-[#1D1D1F] ring-1 ring-inset ring-black/[0.06]',
};

/**
 * Bilah header halaman bergaya Apple frosted glass yang ringan dan konsisten di semua menu.
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  tone = 'brand',
  actions,
  className,
}) {
  return (
    <header
      className={cn(
        'relative overflow-hidden rounded-[22px] border border-black/[0.06] bg-white/80 px-5 py-4 shadow-[0_2px_10px_-4px_rgba(28,25,23,0.05),0_1px_2px_rgba(28,25,23,0.025)] backdrop-blur-xl sm:px-6 sm:py-5',
        className
      )}
    >
      {/* Subtle warm brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-10 -top-12 h-36 w-64 rounded-full bg-gradient-to-br from-[#F59E0B]/[0.11] via-[#EA580C]/[0.05] to-transparent blur-2xl"
      />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
          {Icon && (
            <span
              aria-hidden="true"
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] sm:h-12 sm:w-12',
                TONE_STYLES[tone] || TONE_STYLES.brand
              )}
            >
              <Icon className="h-[21px] w-[21px] stroke-[1.9]" />
            </span>
          )}

          <div className="min-w-0 flex-1">
            {eyebrow && (
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#EA580C]">
                {eyebrow}
              </p>
            )}
            <h1 className="mt-0.5 text-[22px] font-bold leading-tight tracking-[-0.028em] text-[#1D1D1F] sm:text-[26px]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-[13px] leading-snug text-[#6E6E73] sm:text-[13.5px]">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </header>
  );
}
