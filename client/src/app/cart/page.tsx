'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FloatingInput, MagneticButton } from '@/components/ui/Primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { useCartStore } from '@/stores/cartStore';
import { useUIStore } from '@/stores/uiStore';
import type { OrderRecord } from '@/types/cremora';

const checkoutSchema = z.object({
  name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().min(7, 'Enter a valid phone number'),
  tableNumber: z.string().optional(),
  deliveryAddress: z.string().optional(),
  notes: z.string().optional(),
});

type CheckoutForm = z.infer<typeof checkoutSchema>;

const TIME_SLOTS = ['Now (10–15 min)', 'In 30 min', 'Today · 13:00', 'Today · 16:30', 'Today · 18:00'];
const TIP_OPTIONS = [0, 2000, 4000, 7500];

export default function CartCheckoutPage() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const updateQty = useCartStore((s) => s.updateQty);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);
  const pushToast = useUIStore((s) => s.pushToast);

  const [fulfillmentType, setFulfillmentType] = useState<'pickup' | 'dine-in' | 'delivery'>('pickup');
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]!);
  const [tipAmount, setTipAmount] = useState(2000);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      name: 'Maya Kapoor',
      email: 'guest@cremora.cafe',
      phone: '+91 98200 10003',
    },
  });

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const discount = appliedCoupon?.discountAmount ?? 0;
  const tax = Math.round(Math.max(0, subtotal - discount) * 0.05);
  const grandTotal = Math.max(0, subtotal - discount) + tax + tipAmount;

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) return;
    try {
      const res = await apiFetch<{ code: string; discountAmount: number }>('/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });
      setAppliedCoupon(res);
      pushToast({ title: `Coupon ${res.code} applied`, description: `Saved ${formatMoney(res.discountAmount)}` });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof ApiError ? err.message : 'Invalid coupon');
    }
  };

  const onSubmit = async (data: CheckoutForm) => {
    if (items.length === 0) return;
    if (fulfillmentType === 'delivery' && !data.deliveryAddress?.trim()) {
      pushToast({ title: 'Delivery address required', tone: 'warning' });
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `cremora-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const order = await apiFetch<OrderRecord>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          customer: { name: data.name, email: data.email, phone: data.phone },
          fulfillmentType,
          timeSlot,
          tableNumber: fulfillmentType === 'dine-in' ? data.tableNumber || 'T4' : undefined,
          deliveryAddress: fulfillmentType === 'delivery' ? data.deliveryAddress : undefined,
          items: items.map((i) => ({
            menuItemSlug: i.menuItemSlug,
            sizeId: i.sizeId,
            selections: i.selections,
            quantity: i.quantity,
          })),
          couponCode: appliedCoupon?.code,
          tipAmount,
          notes: data.notes,
          autoConfirmTestPayment: true,
        }),
      });

      clearCart();
      pushToast({
        title: `Order ${order.orderNumber} Confirmed`,
        description: 'Test payment verified by server. Routing to live cup tracker.',
      });
      router.push(`/orders/${order.id}`);
    } catch (err) {
      pushToast({
        title: 'Checkout failed',
        description: err instanceof ApiError ? err.message : 'Unable to place order',
        tone: 'warning',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif text-4xl italic text-ink">Your bag is empty.</h1>
        <p className="mt-2 text-xs text-muted">
          Compose a bespoke drink or pastry first, then return here for test-mode checkout.
        </p>
        <Link href="/compose/the-tiramisu-pour" className="mt-6">
          <MagneticButton size="lg">Open The Composer</MagneticButton>
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
        Server-Verified Pricing · Test Mode Payment
      </p>
      <h1 className="mt-2 font-serif text-5xl font-light italic text-ink">Checkout</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-8">
          {/* Fulfillment Mode */}
          <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 backdrop-blur-md">
            <h2 className="font-serif text-2xl italic text-ink">Fulfillment</h2>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {(['pickup', 'dine-in', 'delivery'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFulfillmentType(mode)}
                  className={`rounded-2xl border py-2.5 text-xs font-medium capitalize transition-colors ${
                    fulfillmentType === mode
                      ? 'border-ink bg-ink text-cream'
                      : 'border-[var(--hairline)] bg-bg/60 text-ink'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="mt-5">
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Time Slot</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`rounded-full border px-3.5 py-1.5 text-[11px] ${
                      timeSlot === slot
                        ? 'border-ink bg-ink text-cream'
                        : 'border-[var(--hairline)] text-muted hover:text-ink'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            {fulfillmentType === 'dine-in' && (
              <div className="mt-4">
                <FloatingInput label="Table Number (optional)" {...register('tableNumber')} />
              </div>
            )}
            {fulfillmentType === 'delivery' && (
              <div className="mt-4">
                <FloatingInput label="Delivery Address" {...register('deliveryAddress')} />
              </div>
            )}
          </section>

          {/* Guest Details */}
          <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 backdrop-blur-md">
            <h2 className="font-serif text-2xl italic text-ink">Guest Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <FloatingInput label="Full Name" error={errors.name?.message} {...register('name')} />
              <FloatingInput label="Email" error={errors.email?.message} {...register('email')} />
              <FloatingInput label="Phone" error={errors.phone?.message} {...register('phone')} />
              <FloatingInput label="Barista Notes (optional)" {...register('notes')} />
            </div>
          </section>

          {/* Barista Tip */}
          <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 backdrop-blur-md">
            <h2 className="font-serif text-2xl italic text-ink">Barista Tip</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {TIP_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTipAmount(t)}
                  className={`rounded-full border px-4 py-1.5 text-xs tabular-nums ${
                    tipAmount === t
                      ? 'border-ink bg-ink text-cream'
                      : 'border-[var(--hairline)] text-ink'
                  }`}
                >
                  {t === 0 ? 'No tip' : formatMoney(t)}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Order Summary & Pay */}
        <aside className="h-fit rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-7 shadow-[var(--shadow-soft)]">
          <h2 className="font-serif text-2xl italic text-ink">Order Summary</h2>
          <ul className="mt-4 divide-y divide-[var(--hairline)]">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-medium text-ink">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="text-[11px] text-muted">{item.summaryLabels.join(' · ')}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <button type="button" onClick={() => updateQty(item.id, -1)} className="underline">
                      −
                    </button>
                    <button type="button" onClick={() => updateQty(item.id, 1)} className="underline">
                      +
                    </button>
                    <button type="button" onClick={() => removeItem(item.id)} className="text-muted underline">
                      Remove
                    </button>
                  </div>
                </div>
                <span className="tabular-nums font-medium text-ink">
                  {formatMoney(item.unitPrice * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          {/* Coupon Input (try WELCOME10 or POUR50) */}
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="Coupon (WELCOME10 or POUR50)"
              className="flex-1 rounded-full border border-[var(--hairline)] bg-bg/70 px-3.5 py-2 text-xs uppercase outline-none focus:border-ink"
            />
            <MagneticButton variant="secondary" size="sm" onClick={handleApplyCoupon}>
              Apply
            </MagneticButton>
          </div>
          {couponError && <p className="mt-1 text-[11px] text-red-600">{couponError}</p>}

          <dl className="mt-5 space-y-2 border-y border-[var(--hairline)] py-4 text-xs">
            <div className="flex justify-between text-muted">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-pistachio">
                <dt>Coupon ({appliedCoupon?.code})</dt>
                <dd className="tabular-nums">-{formatMoney(discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-muted">
              <dt>GST (5%)</dt>
              <dd className="tabular-nums">{formatMoney(tax)}</dd>
            </div>
            <div className="flex justify-between text-muted">
              <dt>Tip</dt>
              <dd className="tabular-nums">{formatMoney(tipAmount)}</dd>
            </div>
            <div className="flex justify-between pt-2 text-base font-medium text-ink">
              <dt>Total (server verified)</dt>
              <dd className="font-serif text-2xl tabular-nums">{formatMoney(grandTotal)}</dd>
            </div>
          </dl>

          <MagneticButton type="submit" loading={submitting} size="lg" className="mt-5 w-full">
            Pay {formatMoney(grandTotal)} (Test Mode)
          </MagneticButton>
          <p className="mt-2.5 text-center text-[10px] text-muted">
            Every price & coupon is recomputed by the Cremora server on submission.
          </p>
        </aside>
      </form>
    </main>
  );
}
