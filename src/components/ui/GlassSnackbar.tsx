import React from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const GlassSnackbarHost: React.FC = () => {
  const { toasts, dismissToast } = useStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-8"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="glass-panel pointer-events-auto animate-sheet-in flex w-full max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm text-[var(--on-surface)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E8262B]" />
          <span className="flex-1 font-medium leading-snug">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                dismissToast(toast.id);
              }}
              className="shrink-0 rounded-lg bg-[#E8262B]/15 px-2.5 py-1 text-xs font-bold text-[#E8262B] hover:bg-[#E8262B]/25"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss"
            className="text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
