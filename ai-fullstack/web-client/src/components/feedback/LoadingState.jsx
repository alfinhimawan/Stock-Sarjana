import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function LoadingState({ message = 'Memuat data...', className }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-[22px] border border-black/[0.06] bg-white px-6 py-12 text-center shadow-card',
        className
      )}
    >
      <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-[#EA580C]" />
      <p className="text-sm font-medium text-[#6E6E73]">{message}</p>
    </div>
  );
}
