'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ComposerExperience } from '@/components/composer/ComposerExperience';
import { MagneticButton, SpringToggle } from '@/components/ui/Primitives';
import { apiFetch, ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { getSocket } from '@/lib/socket';
import { soundEngine } from '@/lib/sound';
import { useUIStore } from '@/stores/uiStore';
import type {
  Coupon,
  MenuItem,
  OrderRecord,
  OrderStatus,
  Reservation,
  Review,
  UserProfile,
} from '@/types/cremora';

type AdminTab = 'kanban' | 'menu' | 'coupons' | 'reservations' | 'reviews' | 'customers' | 'analytics';

interface AnalyticsData {
  totalRevenue: number;
  totalOrders: number;
  avgOrderValue: number;
  topItems: { slug: string; name: string; count: number; revenue: number }[];
  popularAddons: { label: string; count: number }[];
  byStatus: { status: string; count: number }[];
}

interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  orderCount: number;
  totalSpent: number;
}

const KANBAN_COLS: OrderStatus[] = ['New', 'Brewing', 'Ready', 'Completed'];

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const pushToast = useUIStore((s) => s.pushToast);

  const [tab, setTab] = useState<AdminTab>('kanban');
  const [selectedSlug, setSelectedSlug] = useState('the-tiramisu-pour');
  const [signingIn, setSigningIn] = useState(false);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponVal, setNewCouponVal] = useState(15);

  const { data: meData, isLoading: meLoading } = useQuery({
    queryKey: ['admin-me'],
    queryFn: () => apiFetch<{ user: UserProfile }>('/auth/me'),
    retry: false,
  });

  const isStaff = meData?.user?.role === 'admin' || meData?.user?.role === 'staff';

  const { data: orders = [] } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => apiFetch<OrderRecord[]>('/admin/orders'),
    enabled: isStaff,
  });

  const { data: menuItems = [] } = useQuery({
    queryKey: ['admin-menu'],
    queryFn: () => apiFetch<MenuItem[]>('/menu'),
    enabled: isStaff,
  });

  const { data: coupons = [] } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () => apiFetch<Coupon[]>('/admin/coupons'),
    enabled: isStaff && tab === 'coupons',
  });

  const { data: reservations = [] } = useQuery({
    queryKey: ['admin-reservations'],
    queryFn: () => apiFetch<Reservation[]>('/admin/reservations'),
    enabled: isStaff && tab === 'reservations',
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ['admin-reviews'],
    queryFn: () => apiFetch<Review[]>('/admin/reviews'),
    enabled: isStaff && tab === 'reviews',
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: () => apiFetch<CustomerSummary[]>('/admin/customers'),
    enabled: isStaff && tab === 'customers',
  });

  const { data: analytics } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => apiFetch<AnalyticsData>('/admin/analytics'),
    enabled: isStaff && tab === 'analytics',
  });

  // Real-time Socket.IO subscription for incoming kitchen orders + sound alert
  useEffect(() => {
    if (!isStaff) return;
    const socket = getSocket();
    socket.emit('staff:join');

    const onCreated = (payload: { orderNumber: string; customerName: string; grandTotal: number }) => {
      soundEngine.play('chime');
      pushToast({
        title: `New Order · ${payload.orderNumber}`,
        description: `${payload.customerName} · ${formatMoney(payload.grandTotal)}`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    };

    const onStatus = () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    };

    socket.on('order:created', onCreated);
    socket.on('order:status', onStatus);
    return () => {
      socket.off('order:created', onCreated);
      socket.off('order:status', onStatus);
    };
  }, [isStaff, queryClient, pushToast]);

  const handleQuickAdminLogin = async () => {
    setSigningIn(true);
    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@cremora.cafe', password: 'Cremora@2026' }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-me'] });
      pushToast({ title: 'Signed in as Cremora Atelier Admin' });
    } catch (err) {
      pushToast({
        title: 'Admin login failed',
        description: err instanceof ApiError ? err.message : 'Unable to reach API',
        tone: 'warning',
      });
    } finally {
      setSigningIn(false);
    }
  };

  const advanceStatus = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      await apiFetch(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      pushToast({ title: `Order moved to ${nextStatus}` });
    } catch (err) {
      pushToast({
        title: 'Status update failed',
        description: err instanceof ApiError ? err.message : 'Invalid transition',
        tone: 'warning',
      });
    }
  };

  const toggleItemAvailability = async (item: MenuItem) => {
    await apiFetch(`/admin/menu/${item.id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    void queryClient.invalidateQueries({ queryKey: ['admin-menu'] });
    pushToast({
      title: `${item.name} ${!item.isAvailable ? 'back in stock' : 'marked sold out'}`,
      description: 'Broadcast live to all customers via Socket.IO.',
    });
  };

  const toggleOptionAvailability = async (
    item: MenuItem,
    stepId: string,
    optionId: string,
    nextAvailable: boolean,
  ) => {
    await apiFetch(`/admin/menu/${item.id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({
        optionUpdates: [{ stepId, optionId, available: nextAvailable }],
      }),
    });
    void queryClient.invalidateQueries({ queryKey: ['admin-menu'] });
    pushToast({
      title: `Option ${nextAvailable ? 'enabled' : 'marked sold out'}`,
      description: 'Customers viewing The Composer were synced instantly.',
    });
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;
    await apiFetch('/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({
        code: newCouponCode.trim().toUpperCase(),
        type: 'percent',
        value: newCouponVal,
        minOrderAmount: 15000,
        isActive: true,
      }),
    });
    setNewCouponCode('');
    void queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
    pushToast({ title: 'Coupon created' });
  };

  if (meLoading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center font-serif text-2xl italic text-muted">
        Checking atelier credentials…
      </main>
    );
  }

  if (!isStaff) {
    return (
      <main className="mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center px-6 text-center">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Staff & Admin Console</p>
        <h1 className="mt-2 font-serif text-4xl italic text-ink">Cremora Atelier Admin</h1>
        <p className="mt-3 text-xs text-muted">
          Live Kanban order board, real-time sold-out sync, and menu manager with embedded Composer
          preview.
        </p>
        <MagneticButton loading={signingIn} size="lg" className="mt-6" onClick={handleQuickAdminLogin}>
          Sign in as Demo Admin
        </MagneticButton>
      </main>
    );
  }

  const activeMenuItem = menuItems.find((m) => m.slug === selectedSlug) ?? menuItems[0];

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
            Live Operations · Socket.IO Connected
          </p>
          <h1 className="mt-1 font-serif text-4xl italic text-ink">Cremora Atelier Admin</h1>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            ['kanban', 'menu', 'analytics', 'coupons', 'reservations', 'reviews', 'customers'] as AdminTab[]
          ).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-full border px-3.5 py-1.5 text-xs capitalize transition-colors ${
                tab === t
                  ? 'border-ink bg-ink text-cream'
                  : 'border-[var(--hairline)] bg-[var(--surface)] text-ink hover:border-ink'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== 1. LIVE KANBAN BOARD ==================== */}
      {tab === 'kanban' && (
        <section className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {KANBAN_COLS.map((colStatus) => {
            const colOrders = orders.filter((o) => o.status === colStatus);
            const nextStatus: OrderStatus | null =
              colStatus === 'New'
                ? 'Brewing'
                : colStatus === 'Brewing'
                  ? 'Ready'
                  : colStatus === 'Ready'
                    ? 'Completed'
                    : null;

            return (
              <div
                key={colStatus}
                className="flex min-h-[420px] flex-col rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-4 backdrop-blur-md"
              >
                <div className="mb-3 flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                  <h2 className="font-serif text-xl italic text-ink">{colStatus}</h2>
                  <span className="rounded-full bg-bg-2 px-2.5 py-0.5 tabular-nums text-[11px] font-medium">
                    {colOrders.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colOrders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-4 text-xs shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-ink">{order.orderNumber}</strong>
                        <span className="tabular-nums font-medium text-ink">
                          {formatMoney(order.grandTotal)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted">
                        {order.customer.name} · {order.fulfillmentType}
                      </p>
                      <ul className="mt-2 space-y-1 border-t border-[var(--hairline)] pt-2 text-[11px]">
                        {order.items.map((item, idx) => (
                          <li key={idx} className="text-ink">
                            {item.quantity}× {item.name}{' '}
                            <span className="text-muted">({item.sizeLabel})</span>
                          </li>
                        ))}
                      </ul>
                      {nextStatus && (
                        <div className="mt-3 flex gap-1.5">
                          <MagneticButton
                            size="sm"
                            className="w-full"
                            onClick={() => advanceStatus(order.id, nextStatus)}
                          >
                            Move → {nextStatus}
                          </MagneticButton>
                        </div>
                      )}
                    </div>
                  ))}
                  {colOrders.length === 0 && (
                    <p className="py-10 text-center text-[11px] text-muted">No orders in {colStatus}</p>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* ==================== 2. MENU MANAGER + LIVE COMPOSER PREVIEW + SOLD-OUT SYNC ==================== */}
      {tab === 'menu' && (
        <section className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr_320px]">
          {/* 20-Item List */}
          <div className="max-h-[600px] space-y-1.5 overflow-y-auto rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-3">
            {menuItems.map((m) => (
              <button
                key={m.slug}
                type="button"
                onClick={() => setSelectedSlug(m.slug)}
                className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs transition-colors ${
                  activeMenuItem?.slug === m.slug
                    ? 'bg-ink text-cream'
                    : 'hover:bg-bg-2 text-ink'
                }`}
              >
                <span className="truncate">{m.name}</span>
                {!m.isAvailable && (
                  <span className="ml-2 rounded bg-red-600 px-1.5 py-0.5 text-[9px] text-white">
                    OUT
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Option Sold-Out Controls */}
          {activeMenuItem && (
            <div className="space-y-5 rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-4">
                <div>
                  <h2 className="font-serif text-3xl italic text-ink">{activeMenuItem.name}</h2>
                  <p className="text-xs text-muted">
                    Vessel: {activeMenuItem.vessel} · Base: {formatMoney(activeMenuItem.basePrice)}
                  </p>
                </div>
                <SpringToggle
                  checked={activeMenuItem.isAvailable}
                  onChange={() => void toggleItemAvailability(activeMenuItem)}
                  label={activeMenuItem.isAvailable ? 'In Stock (Live)' : 'Sold Out'}
                />
              </div>

              <div className="space-y-4">
                {activeMenuItem.steps.map((step) => (
                  <div key={step.id} className="rounded-2xl border border-[var(--hairline)] bg-bg/60 p-4">
                    <p className="text-xs font-medium text-ink">
                      {step.title}{' '}
                      <span className="font-normal text-muted">
                        (ghost: &ldquo;{step.ghostWord}&rdquo; · {step.selection})
                      </span>
                    </p>
                    <div className="mt-3 space-y-2">
                      {step.options.map((opt) => (
                        <div key={opt.id} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2">
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-ink/20"
                              style={{ backgroundColor: opt.swatchColor }}
                            />
                            <span className={opt.available ? 'text-ink' : 'text-muted line-through'}>
                              {opt.label}
                            </span>
                            <span className="text-[10px] text-muted">({opt.action.type})</span>
                          </span>
                          <SpringToggle
                            checked={opt.available}
                            onChange={(next) =>
                              void toggleOptionAvailability(activeMenuItem, step.id, opt.id, next)
                            }
                            label={opt.available ? 'Available' : 'Sold out'}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Embedded LIVE Composer Preview */}
          {activeMenuItem && (
            <div className="space-y-3">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted">
                Live Embedded Composer Preview
              </p>
              <ComposerExperience initialItem={activeMenuItem} compactPreview />
              <p className="text-[11px] text-muted">
                Toggling availability on the left broadcasts instant Socket.IO{' '}
                <code>menu:availability</code> events to every customer session.
              </p>
            </div>
          )}
        </section>
      )}

      {/* ==================== 3. ANALYTICS ==================== */}
      {tab === 'analytics' && analytics && (
        <section className="mt-8 space-y-8">
          <div className="grid gap-5 sm:grid-cols-3">
            {[
              { label: 'Total Revenue', val: formatMoney(analytics.totalRevenue) },
              { label: 'Total Orders', val: String(analytics.totalOrders) },
              { label: 'Average Order Value', val: formatMoney(analytics.avgOrderValue) },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-6"
              >
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted">{kpi.label}</p>
                <p className="mt-2 font-serif text-4xl tabular-nums text-ink">{kpi.val}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
              <h3 className="font-serif text-2xl italic text-ink">Top Composed Items</h3>
              <div className="mt-4 space-y-3">
                {analytics.topItems.map((item) => {
                  const maxRev = Math.max(1, ...analytics.topItems.map((t) => t.revenue));
                  return (
                    <div key={item.slug} className="text-xs">
                      <div className="flex justify-between">
                        <span>{item.name} ({item.count})</span>
                        <span className="tabular-nums font-medium">{formatMoney(item.revenue)}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg-2">
                        <div
                          className="h-full rounded-full bg-pistachio"
                          style={{ width: `${Math.round((item.revenue / maxRev) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6">
              <h3 className="font-serif text-2xl italic text-ink">Most Popular Add-Ons</h3>
              <div className="mt-4 space-y-3">
                {analytics.popularAddons.map((addon) => {
                  const maxC = Math.max(1, ...analytics.popularAddons.map((a) => a.count));
                  return (
                    <div key={addon.label} className="text-xs">
                      <div className="flex justify-between">
                        <span>{addon.label}</span>
                        <span className="tabular-nums text-muted">{addon.count}×</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg-2">
                        <div
                          className="h-full rounded-full bg-ink"
                          style={{ width: `${Math.round((addon.count / maxC) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 4. COUPONS ==================== */}
      {tab === 'coupons' && (
        <section className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4 text-xs"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-ink">{c.code}</p>
                  <p className="text-muted">
                    {c.type === 'percent' ? `${c.value}% off` : formatMoney(c.value)} · Used{' '}
                    {c.usedCount} times
                  </p>
                </div>
                <span className="rounded-full bg-bg-2 px-3 py-1 text-[11px]">
                  {c.isActive ? 'Active' : 'Paused'}
                </span>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateCoupon}
            className="h-fit space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-6"
          >
            <h3 className="font-serif text-2xl italic text-ink">New Percent Coupon</h3>
            <input
              type="text"
              placeholder="Code (e.g. MATCHA15)"
              value={newCouponCode}
              onChange={(e) => setNewCouponCode(e.target.value)}
              className="w-full rounded-full border border-[var(--hairline)] bg-bg/70 px-4 py-2 text-xs uppercase outline-none"
            />
            <input
              type="number"
              min={5}
              max={60}
              value={newCouponVal}
              onChange={(e) => setNewCouponVal(Number(e.target.value))}
              className="w-full rounded-full border border-[var(--hairline)] bg-bg/70 px-4 py-2 text-xs outline-none"
            />
            <MagneticButton type="submit" className="w-full">
              Create Coupon
            </MagneticButton>
          </form>
        </section>
      )}

      {/* ==================== 5. RESERVATIONS ==================== */}
      {tab === 'reservations' && (
        <section className="mt-8 space-y-3">
          {reservations.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 text-xs"
            >
              <div>
                <p className="font-medium text-ink">
                  {r.reservationCode} · {r.name} ({r.partySize} guests)
                </p>
                <p className="text-muted">
                  {r.dateTime} · {r.seatingPreference} seating · {r.email}
                </p>
              </div>
              <span className="rounded-full border border-[var(--hairline)] px-3 py-1 capitalize">
                {r.status}
              </span>
            </div>
          ))}
        </section>
      )}

      {/* ==================== 6. REVIEWS ==================== */}
      {tab === 'reviews' && (
        <section className="mt-8 space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 text-xs"
            >
              <div className="max-w-xl">
                <p className="font-medium text-ink">
                  {rev.userName} · {'★'.repeat(rev.rating)} · {rev.menuItemSlug}
                </p>
                <p className="mt-1 text-muted">{rev.comment}</p>
              </div>
              <span className="rounded-full bg-bg-2 px-3 py-1">
                {rev.isApproved ? 'Published' : 'Hidden'}
              </span>
            </div>
          ))}
        </section>
      )}

      {/* ==================== 7. CUSTOMERS ==================== */}
      {tab === 'customers' && (
        <section className="mt-8 space-y-3">
          {customers.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 text-xs"
            >
              <div>
                <p className="font-medium text-ink">
                  {c.name} <span className="text-muted">({c.role})</span>
                </p>
                <p className="text-muted">{c.email}</p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-medium text-ink">{c.orderCount} orders</p>
                <p className="text-muted">{formatMoney(c.totalSpent)} spent</p>
              </div>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
