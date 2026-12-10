'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { MagneticButton } from '@/components/ui/Primitives';
import { formatMoney } from '@/lib/format';
import { useCartStore } from '@/stores/cartStore';
import { useUIStore } from '@/stores/uiStore';

export function CartDrawer() {
  const open = useUIStore((s) => s.cartOpen);
  const setOpen = useUIStore((s) => s.setCartOpen);
  const items = useCartStore((s) => s.items);
  const updateQty = useCartStore((s) => s.updateQty);
  const removeItem = useCartStore((s) => s.removeItem);

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[70] bg-ink/35 backdrop-blur-xs"
          />

          <motion.aside
            role="dialog"
            aria-label="Order Bag"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed bottom-0 right-0 top-0 z-[75] flex w-full max-w-md flex-col border-l border-[var(--hairline)] bg-[var(--surface-strong)] shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-6 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted">Your Order Bag</p>
                <h2 className="font-serif text-2xl italic text-ink">Composed selections</h2>
              </div>
              <button
                type="button"
                aria-label="Close bag"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] text-xs text-ink hover:bg-ink hover:text-cream"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="font-serif text-2xl italic text-muted">Your glass is empty.</p>
                  <p className="mt-2 text-xs text-muted">
                    Start with The Tiramisu Pour or explore our 20 customizable cafe creations.
                  </p>
                  <Link href="/compose/the-tiramisu-pour" onClick={() => setOpen(false)} className="mt-5">
                    <MagneticButton>Open The Composer</MagneticButton>
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  <AnimatePresence initial={false}>
                    {items.map((item, idx) => (
                      <motion.li
                        key={item.id}
                        layout
                        drag="x"
                        dragConstraints={{ left: -120, right: 0 }}
                        onDragEnd={(_e, info) => {
                          if (info.offset.x < -80) removeItem(item.id);
                        }}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -60 }}
                        transition={{ delay: idx * 0.04 }}
                        className="rounded-2xl border border-[var(--hairline)] bg-bg/70 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-serif text-lg font-medium text-ink">{item.name}</p>
                            <p className="text-[11px] text-muted">{item.sizeLabel}</p>
                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                              {item.summaryLabels.join(' · ')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="text-[11px] text-muted hover:text-ink"
                          >
                            Remove
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2 py-0.5">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => updateQty(item.id, -1)}
                              className="px-1.5 text-sm text-ink"
                            >
                              −
                            </button>
                            <motion.span
                              key={item.quantity}
                              initial={{ y: -4, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              className="min-w-[16px] text-center tabular-nums text-xs font-medium text-ink"
                            >
                              {item.quantity}
                            </motion.span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => updateQty(item.id, 1)}
                              className="px-1.5 text-sm text-ink"
                            >
                              +
                            </button>
                          </div>
                          <span className="tabular-nums text-xs font-semibold text-ink">
                            {formatMoney(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-[var(--hairline)] bg-bg/60 px-6 py-5">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>Estimated subtotal (verified at checkout)</span>
                  <span className="tabular-nums text-base font-semibold text-ink">
                    {formatMoney(subtotal)}
                  </span>
                </div>
                <Link href="/cart" onClick={() => setOpen(false)} className="mt-4 block">
                  <MagneticButton className="w-full" size="lg">
                    Proceed to Checkout
                  </MagneticButton>
                </Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
