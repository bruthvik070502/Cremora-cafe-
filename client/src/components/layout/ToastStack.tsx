'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useUIStore } from '@/stores/uiStore';

export function ToastStack() {
  const toasts = useUIStore((s) => s.toasts);
  const dismissToast = useUIStore((s) => s.dismissToast);
  const flyBursts = useUIStore((s) => s.flyBursts);

  return (
    <>
      {/* Fly-to-cart curved droplet bursts */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[85]">
        {flyBursts.map((burst) => (
          <motion.span
            key={burst.id}
            initial={{ x: burst.x, y: burst.y, scale: 1, opacity: 1 }}
            animate={{
              x: typeof window !== 'undefined' ? window.innerWidth - 52 : 900,
              y: 28,
              scale: 0.35,
              opacity: 0.2,
            }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            style={{ backgroundColor: burst.color }}
            className="fixed h-4 w-4 rounded-full shadow-lg"
          />
        ))}
      </div>

      {/* Editorial toast stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-6 right-6 z-[80] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className="pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-strong)] px-4 py-3 shadow-[var(--shadow-soft)] backdrop-blur-md"
            >
              <div>
                <p className="text-xs font-medium text-ink">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-[11px] text-muted">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="text-xs text-muted hover:text-ink"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
