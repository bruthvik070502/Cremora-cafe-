'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MagneticButton } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { useUIStore } from '@/stores/uiStore';
import type { OrderRecord, SavedCreation, UserProfile } from '@/types/cremora';

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pushToast = useUIStore((s) => s.pushToast);

  const { data: meData, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<{ user: UserProfile }>('/auth/me'),
    retry: false,
  });

  const { data: saved = [] } = useQuery({
    queryKey: ['saved-creations'],
    queryFn: () => apiFetch<SavedCreation[]>('/saved-creations'),
    enabled: Boolean(meData?.user),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => apiFetch<OrderRecord[]>('/orders'),
    enabled: Boolean(meData?.user),
  });

  const handleLogout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' });
    queryClient.clear();
    pushToast({ title: 'Signed out' });
    router.push('/');
  };

  const handleDeleteSaved = async (id: string) => {
    await apiFetch(`/saved-creations/${id}`, { method: 'DELETE' });
    void queryClient.invalidateQueries({ queryKey: ['saved-creations'] });
  };

  if (isLoading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center font-serif text-2xl italic text-muted">
        Opening your member dossier…
      </main>
    );
  }

  if (!meData?.user) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif text-4xl italic text-ink">Sign in to view your pours.</h1>
        <p className="mt-2 text-xs text-muted">
          Save custom recipes, reorder your usual in one tap, and view order history.
        </p>
        <Link href="/auth/login" className="mt-6">
          <MagneticButton size="lg">Sign in</MagneticButton>
        </Link>
      </main>
    );
  }

  const usual = saved.find((s) => s.isUsual) ?? saved[0];

  return (
    <main className="mx-auto max-w-5xl space-y-10 px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
            {meData.user.role} member
          </p>
          <h1 className="mt-1 font-serif text-4xl italic text-ink">{meData.user.name}</h1>
          <p className="mt-1 text-xs text-muted">{meData.user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {usual && (
            <Link
              href={`/compose/${usual.menuItemSlug}?size=${usual.sizeId}&sel=${encodeURIComponent(JSON.stringify(usual.selections))}`}
            >
              <MagneticButton>Reorder my usual</MagneticButton>
            </Link>
          )}
          <MagneticButton variant="secondary" onClick={handleLogout}>
            Sign out
          </MagneticButton>
        </div>
      </div>

      {/* Saved Creations */}
      <section>
        <h2 className="font-serif text-3xl italic text-ink">Saved Creations</h2>
        {saved.length === 0 ? (
          <p className="mt-3 text-xs text-muted">
            No saved creations yet — click &ldquo;Save my creation&rdquo; inside The Composer.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {saved.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5"
              >
                <div>
                  <p className="font-serif text-xl text-ink">{item.name}</p>
                  <p className="text-[11px] text-muted">
                    {item.menuItemSlug.replace(/-/g, ' ')} · {item.sizeId}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/compose/${item.menuItemSlug}?size=${item.sizeId}&sel=${encodeURIComponent(JSON.stringify(item.selections))}`}
                  >
                    <MagneticButton size="sm">Open</MagneticButton>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(item.id)}
                    className="text-xs text-muted hover:text-ink"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Order History */}
      <section>
        <h2 className="font-serif text-3xl italic text-ink">Recent Orders</h2>
        {orders.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No orders placed yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 transition-colors hover:border-ink"
              >
                <div>
                  <p className="font-medium text-ink">
                    {order.orderNumber} · {order.items.map((i) => i.name).join(', ')}
                  </p>
                  <p className="text-[11px] text-muted">
                    {order.fulfillmentType} · {order.timeSlot}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-[var(--hairline)] px-3 py-1 text-[11px]">
                    {order.status}
                  </span>
                  <span className="font-serif text-xl tabular-nums text-ink">
                    {formatMoney(order.grandTotal)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
