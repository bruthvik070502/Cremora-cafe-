'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { PizzaPhotorealStage } from '@/components/composer/PizzaPhotorealStage';
import { MagneticButton, TiltCard } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import {
  buildDefaultSelections,
  CATEGORY_LABELS,
  estimateClientPrice,
  formatMoney,
} from '@/lib/format';
import { getSocket } from '@/lib/socket';
import { useCartStore } from '@/stores/cartStore';
import { useUIStore } from '@/stores/uiStore';
import type { MenuCategory, MenuItem } from '@/types/cremora';

const CATEGORY_KEYS: ('all' | MenuCategory)[] = [
  'all',
  'signature-iced',
  'hot-coffee',
  'matcha-tea',
  'bakery',
  'savoury',
  'pizzas',
  'desserts',
];

export default function MenuPage() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<'all' | MenuCategory>('all');
  const [search, setSearch] = useState('');
  const addCartItem = useCartStore((s) => s.addItem);
  const triggerFlyToCart = useUIStore((s) => s.triggerFlyToCart);
  const pushToast = useUIStore((s) => s.pushToast);

  const { data: items = [], isLoading, error } = useQuery({
    queryKey: ['menu-all'],
    queryFn: () => apiFetch<MenuItem[]>('/menu'),
  });

  useEffect(() => {
    const socket = getSocket();
    const handler = () => {
      void queryClient.invalidateQueries({ queryKey: ['menu-all'] });
    };
    socket.on('menu:availability', handler);
    return () => {
      socket.off('menu:availability', handler);
    };
  }, [queryClient]);

  const customBuilders = useMemo(
    () => items.filter((i) => i.tags.includes('custom-builder')),
    [items],
  );

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (item.tags.includes('custom-builder')) return false;
      if (category !== 'all' && item.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [items, category, search]);

  const handleQuickAdd = (item: MenuItem, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = item.sizes[0];
    const defaults = buildDefaultSelections(item);
    const unitPrice = estimateClientPrice(item, size?.id ?? 'regular', defaults);
    const summaryLabels = item.steps.flatMap((step) =>
      (defaults[step.id] ?? []).flatMap((id) => {
        const opt = step.options.find((o) => o.id === id);
        return opt ? [opt.label] : [];
      }),
    );

    triggerFlyToCart(rect.left + rect.width / 2, rect.top + rect.height / 2, '#8FA84B');
    addCartItem({
      menuItemSlug: item.slug,
      name: item.name,
      vessel: item.vessel,
      sizeId: size?.id ?? 'regular',
      sizeLabel: size?.label ?? 'Regular',
      selections: defaults,
      summaryLabels,
      unitPrice,
      quantity: 1,
      accentColor: '#8FA84B',
    });
    pushToast({
      title: `Quick-added ${item.name}`,
      description: `${formatMoney(unitPrice)} · Signature house recipe.`,
    });
  };

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
            Cremora Roastery & Bakery
          </p>
          <h1 className="mt-2 font-serif text-5xl font-light italic text-ink">Menu</h1>
        </div>
        <div className="w-full sm:w-80">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pistachio, croissant, sandwich, matcha…"
            aria-label="Search menu"
            className="w-full rounded-full border border-[var(--hairline)] bg-[var(--surface-strong)] px-4 py-2.5 text-xs text-ink outline-none focus:border-ink"
          />
        </div>
      </div>

      {/* Build Any New Order From Scratch Strip */}
      {customBuilders.length > 0 && !search.trim() && category === 'all' && (
        <section className="mt-8 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted">
                Create From Scratch
              </p>
              <h2 className="font-serif text-2xl italic text-ink">
                Build Your Own Order — Bread, Fillings, Pours & Toppings
              </h2>
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {customBuilders.map((b) => (
              <Link
                key={b.slug}
                href={`/compose/${b.slug}`}
                className="group flex items-center gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-3 transition-all hover:border-ink"
              >
                <img
                  src={b.image}
                  alt={b.name}
                  className="h-20 w-20 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <p className="font-serif text-lg text-ink group-hover:italic">{b.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{b.description}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-ink">
                    Start building · from {formatMoney(b.basePrice)} →
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Category Filter Pills */}
      <div className="mt-7 flex flex-wrap gap-2">
        {CATEGORY_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setCategory(key)}
            className={`rounded-full border px-4 py-1.5 text-xs transition-colors ${
              category === key
                ? 'border-[var(--btn-border)] bg-[var(--btn-bg)] text-[var(--btn-text)]'
                : 'border-[var(--hairline)] bg-[var(--surface)] text-ink hover:border-ink'
            }`}
          >
            {key === 'all' ? 'All Items' : CATEGORY_LABELS[key]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-80 animate-pulse rounded-3xl border border-[var(--hairline)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-12 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center">
          <p className="font-serif text-2xl italic text-ink">Unable to load menu</p>
          <p className="mt-2 text-xs text-muted">
            Ensure the Cremora API server is running on port 4000.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center">
          <p className="font-serif text-2xl italic text-ink">
            No items match &ldquo;{search}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearch('');
            }}
            className="mt-3 text-xs underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const defaults = buildDefaultSelections(item);
            const defaultPrice = estimateClientPrice(
              item,
              item.sizes[0]?.id ?? 'regular',
              defaults,
            );

            return (
              <TiltCard key={item.slug} className="flex flex-col overflow-hidden">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-bg-2">
                  {item.category === 'pizzas' ? (
                    <div className="flex h-full w-full items-center justify-center p-2">
                      <PizzaPhotorealStage
                        compact
                        layers={item.steps.flatMap((s) => {
                          const o = s.options.find((opt) => opt.isDefault) ?? s.options[0];
                          return o ? [{ stepId: s.id, stepTitle: s.title, option: o }] : [];
                        })}
                      />
                    </div>
                  ) : (
                    <img
                      src={item.image || '/images/tiramisu-5-cream.jpg'}
                      alt={item.name}
                      className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  )}
                  <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                    <span className="rounded-full bg-[var(--surface-strong)] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-ink backdrop-blur-md">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    {!item.isAvailable && (
                      <span className="rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-semibold text-white">
                        Sold out
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h2 className="font-serif text-2xl text-ink">{item.name}</h2>
                  <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-muted">
                    {item.description}
                  </p>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-4">
                    <span className="font-serif text-xl tabular-nums text-ink">
                      {formatMoney(defaultPrice)}
                    </span>
                    <div className="flex items-center gap-2">
                      <MagneticButton
                        variant="secondary"
                        size="sm"
                        disabled={!item.isAvailable}
                        onClick={(e) => handleQuickAdd(item, e)}
                      >
                        Quick add
                      </MagneticButton>
                      <Link href={`/compose/${item.slug}`}>
                        <MagneticButton size="sm" disabled={!item.isAvailable}>
                          Customize
                        </MagneticButton>
                      </Link>
                    </div>
                  </div>
                </div>
              </TiltCard>
            );
          })}
        </div>
      )}
    </main>
  );
}
