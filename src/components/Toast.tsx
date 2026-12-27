import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastNotice {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface ToastBannerProps {
  toast: ToastNotice | null;
  onDismiss: () => void;
}

export function ToastRegion({ toast, onDismiss }: ToastBannerProps) {
  useEffect(() => {
    if (!toast || toast.type === 'error') return;
    const timer = window.setTimeout(onDismiss, 5000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div
      role="region"
      aria-label="Notifikasi"
      aria-live={toast?.type === 'error' ? 'assertive' : 'polite'}
      className="fixed bottom-5 right-5 z-50 w-[min(92vw,23rem)] pointer-events-none"
    >
      {toast && (
        <div
          className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm shadow-[0_12px_36px_-8px_rgba(15,23,42,0.16)] backdrop-blur-md transition-all ${
            toast.type === 'error'
              ? 'bg-white/95 border-red-200 text-red-900'
              : toast.type === 'success'
                ? 'bg-white/95 border-emerald-200 text-emerald-950'
                : 'bg-white/95 border-slate-200 text-editorial-dark'
          }`}
        >
          <span className="mt-0.5 shrink-0" aria-hidden="true">
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-editorial-red" />
            ) : toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Info className="w-4 h-4 text-lentera-blue" />
            )}
          </span>
          <p className="flex-1 leading-relaxed break-words text-[13px] font-medium">{toast.message}</p>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup notifikasi"
            className="shrink-0 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
