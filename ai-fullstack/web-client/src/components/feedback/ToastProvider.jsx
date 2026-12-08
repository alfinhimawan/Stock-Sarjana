import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const ToastContext = createContext(null);

let toastIdCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, variant = 'success', duration = 3800 }) => {
      const id = ++toastIdCounter;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      if (duration > 0) {
        window.setTimeout(() => {
          dismiss(id);
        }, duration);
      }
      return id;
    },
    [dismiss]
  );

  const iconBadge = {
    success: (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#16A34A]/[0.12] text-[#15803D]">
        <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
      </span>
    ),
    error: (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DC2626]/[0.12] text-[#DC2626]">
        <AlertCircle aria-hidden="true" className="h-4 w-4" />
      </span>
    ),
    info: (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EA580C]/[0.12] text-[#C2410C]">
        <Info aria-hidden="true" className="h-4 w-4" />
      </span>
    ),
  };

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-2xl border border-black/[0.07] bg-white/95 p-3.5 shadow-popover backdrop-blur-xl transition-all'
            )}
          >
            {iconBadge[toast.variant] || iconBadge.info}
            <div className="min-w-0 flex-1 pt-0.5">
              {toast.title && (
                <p className="text-[13.5px] font-semibold text-[#1D1D1F] leading-snug">
                  {toast.title}
                </p>
              )}
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#6E6E73] leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#86868B] hover:bg-[#F3F2EE] hover:text-[#1D1D1F]"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus digunakan di dalam ToastProvider.');
  }
  return ctx;
}
