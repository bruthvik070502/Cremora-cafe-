'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { MagneticButton } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { getSocket } from '@/lib/socket';
import type { OrderRecord, OrderStatus } from '@/types/cremora';

const TRACK_STAGES: { status: OrderStatus; label: string; fillPct: number }[] = [
  { status: 'New', label: 'Received', fillPct: 26 },
  { status: 'Brewing', label: 'Brewing', fillPct: 60 },
  { status: 'Ready', label: 'Serving', fillPct: 88 },
  { status: 'Completed', label: 'Ready & Enjoyed', fillPct: 100 },
];

export default function LiveOrderTrackingPage() {
  const params = useParams();
  const orderId = String(params?.id ?? '');
  const queryClient = useQueryClient();

  const { data: order, isLoading, error } = useQuery({
    queryKey: ['order-track', orderId],
    queryFn: () => apiFetch<OrderRecord>(`/orders/${orderId}`),
    enabled: Boolean(orderId),
  });

  useEffect(() => {
    if (!orderId) return;
    const socket = getSocket();
    socket.emit('order:subscribe', { orderId });
    const onStatus = (payload: { orderId: string; status: OrderStatus }) => {
      if (payload.orderId === orderId || payload.orderId === order?.id) {
        void queryClient.invalidateQueries({ queryKey: ['order-track', orderId] });
      }
    };
    socket.on('order:status', onStatus);
    return () => {
      socket.off('order:status', onStatus);
    };
  }, [orderId, order?.id, queryClient]);

  if (isLoading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center font-serif text-2xl italic text-muted">
        Connecting to the espresso bar…
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif text-4xl italic text-ink">Order not found.</h1>
        <Link href="/menu" className="mt-5">
          <MagneticButton>Back to Menu</MagneticButton>
        </Link>
      </main>
    );
  }

  const stageIndex = Math.max(
    0,
    TRACK_STAGES.findIndex((s) => s.status === order.status),
  );
  const fillPct = order.status === 'Cancelled' ? 0 : TRACK_STAGES[stageIndex]?.fillPct ?? 26;

  return (
    <main className="mx-auto max-w-4xl px-6 py-14">
      <div className="rounded-[2rem] border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)] sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
              Live Order Tracking · {order.orderNumber}
            </p>
            <h1 className="mt-1 font-serif text-4xl italic text-ink">
              {order.status === 'Cancelled'
                ? 'Order Cancelled'
                : order.status === 'Brewing'
                  ? "It's brewing…"
                  : order.status === 'Ready'
                    ? 'Serving… Ready for pickup!'
                    : order.status === 'Completed'
                      ? 'Enjoy your pour.'
                      : 'Received by our baristas.'}
            </h1>
          </div>
          <span className="rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-cream">
            {order.status}
          </span>
        </div>

        {/* Animated Cup Filling Through Stages */}
        <div className="my-10 flex flex-col items-center gap-8 sm:flex-row sm:justify-around">
          <div className="relative h-44 w-28 overflow-hidden rounded-b-3xl border-2 border-ink/25 bg-cream/35">
            <motion.div
              animate={{ height: `${fillPct}%` }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-espresso via-pistachio/80 to-cream"
            />
            <span className="absolute inset-0 flex items-center justify-center font-serif text-2xl text-ink mix-blend-difference">
              {fillPct}%
            </span>
          </div>

          <ol className="space-y-4">
            {TRACK_STAGES.map((stage, idx) => {
              const reached = order.status !== 'Cancelled' && idx <= stageIndex;
              return (
                <li key={stage.status} className="flex items-center gap-3 text-xs">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-semibold ${
                      reached
                        ? 'border-ink bg-ink text-cream'
                        : 'border-[var(--hairline)] text-muted'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className={reached ? 'font-medium text-ink' : 'text-muted'}>
                    {stage.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="border-t border-[var(--hairline)] pt-6 text-xs">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Composed Items</p>
          <ul className="mt-3 space-y-2">
            {order.items.map((item, idx) => (
              <li key={idx} className="flex justify-between">
                <span>
                  <strong className="text-ink">
                    {item.name} × {item.quantity}
                  </strong>{' '}
                  <span className="text-muted">({item.sizeLabel})</span>
                </span>
                <span className="tabular-nums text-ink">{formatMoney(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--hairline)] pt-3 text-sm font-medium text-ink">
            <span>Total Paid ({order.paymentStatus})</span>
            <span className="font-serif text-2xl tabular-nums">{formatMoney(order.grandTotal)}</span>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/compose/the-tiramisu-pour">
            <MagneticButton>Compose Another Pour</MagneticButton>
          </Link>
          <Link href="/admin">
            <MagneticButton variant="secondary">Open Staff Kanban (Advance Status)</MagneticButton>
          </Link>
        </div>
      </div>
    </main>
  );
}
