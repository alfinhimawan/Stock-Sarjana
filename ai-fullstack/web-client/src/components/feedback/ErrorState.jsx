import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function ErrorState({
  title = 'Terjadi kesalahan',
  message = 'Gagal memuat data. Silakan coba beberapa saat lagi.',
  onRetry,
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-6 py-10 text-center',
        className
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#DC2626] shadow-xs"
      >
        <AlertCircle className="h-5 w-5" />
      </span>
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-semibold text-[#991B1B]">{title}</p>
        <p className="text-xs text-[#B91C1C]">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-1">
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}
