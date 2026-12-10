'use client';

import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { PizzaPhotorealStage } from '@/components/composer/PizzaPhotorealStage';
import { VesselScene, type ActiveLayerItem } from '@/components/composer/VesselScene';
import { MagneticButton, TiltCard } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import { CATEGORY_LABELS, formatMoney } from '@/lib/format';
import { useUIStore } from '@/stores/uiStore';
import type { MenuItem, Review } from '@/types/cremora';

const CUSTOM_BUILDERS = [
  {
    slug: 'custom-pizza-builder',
    badge: '8" · 10" · 12" Wood-Fired',
    title: 'Build Your Own Sourdough Pizza',
    desc: 'Pick sourdough crust, San Marzano tomato, pistachio pesto or truffle cream, fresh mozzarella or whole burrata, gourmet toppings & basil.',
    image: '/images/sourdough-melt.jpg',
    price: 36000,
  },
  {
    slug: 'custom-sandwich-builder',
    badge: 'Bread → Spread → Protein → Cheese',
    title: 'Build Your Own Sandwich',
    desc: 'Start from butter croissant, country sourdough, or sesame bagel and layer spreads, grilled halloumi, smoked salmon, Gruyère & greens.',
    image: '/images/croissant-sandwich.jpg',
    price: 24000,
  },
  {
    slug: 'custom-drink-builder',
    badge: '300 ml · 420 ml · 500 ml',
    title: 'Build Your Own Signature Pour',
    desc: 'Pick your crystal glass size, drop ice, pour barista milk, swirl pistachio or dark ganache, pull ristretto or Uji matcha, and crown with cream.',
    image: '/images/tiramisu-5-cream.jpg',
    price: 23000,
  },
  {
    slug: 'custom-croissant-builder',
    badge: 'Warm · Sliced · Piped · Dusted',
    title: 'Build Your Own Croissant',
    desc: 'Choose butter croissant or pain au chocolat, slice open, pipe Sicilian pistachio cream, almond frangipane, or Nutella, and finish with crunch.',
    image: '/images/pistachio-croissant.jpg',
    price: 19500,
  },
];

export default function HomePage() {
  const [heroStage, setHeroStage] = useState(1);
  const skipAnimations = useUIStore((s) => s.skipAnimations);

  const { data: menuItems = [] } = useQuery({
    queryKey: ['home-menu'],
    queryFn: () => apiFetch<MenuItem[]>('/menu'),
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ['home-reviews'],
    queryFn: () => apiFetch<Review[]>('/reviews'),
  });

  const tiramisu = useMemo(
    () => menuItems.find((i) => i.slug === 'the-tiramisu-pour'),
    [menuItems],
  );

  const featured = useMemo(
    () =>
      menuItems
        .filter((i) => i.isFeatured && !i.tags.includes('custom-builder'))
        .slice(0, 6),
    [menuItems],
  );

  const bakeryItems = useMemo(
    () =>
      menuItems
        .filter(
          (i) =>
            (i.category === 'bakery' || i.category === 'savoury') &&
            !i.tags.includes('custom-builder'),
        )
        .slice(0, 4),
    [menuItems],
  );

  useEffect(() => {
    if (!tiramisu || skipAnimations) {
      setHeroStage(tiramisu?.steps.length ?? 7);
      return;
    }
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setHeroStage((prev) => (prev >= tiramisu.steps.length + 1 ? 1 : prev + 1));
    }, 1750);
    return () => window.clearInterval(timer);
  }, [tiramisu, skipAnimations]);

  const heroLayers: ActiveLayerItem[] = useMemo(() => {
    if (!tiramisu) return [];
    const count = Math.min(tiramisu.steps.length, heroStage);
    return tiramisu.steps.slice(0, count).flatMap((step) => {
      const opt = step.options.find((o) => o.isDefault) ?? step.options[0];
      return opt ? [{ stepId: step.id, stepTitle: step.title, option: opt }] : [];
    });
  }, [tiramisu, heroStage]);

  const heroGhostWord = useMemo(() => {
    if (!tiramisu) return 'on ice';
    if (heroStage > tiramisu.steps.length) return tiramisu.finalGhostWord;
    return tiramisu.steps[Math.max(0, heroStage - 1)]?.ghostWord ?? 'on ice';
  }, [tiramisu, heroStage]);

  const activeStepOpt = useMemo(() => {
    if (!tiramisu || heroStage > tiramisu.steps.length) return null;
    const step = tiramisu.steps[Math.max(0, heroStage - 1)];
    const opt = step?.options.find((o) => o.isDefault) ?? step?.options[0];
    return opt ? { option: opt, key: heroStage } : null;
  }, [tiramisu, heroStage]);

  return (
    <main className="relative overflow-x-clip">
      {/* ==================== CINEMATIC HERO ==================== */}
      <section className="relative mx-auto grid min-h-[86vh] max-w-7xl items-center gap-10 px-6 py-12 lg:grid-cols-[1fr_1.1fr]">
        {/* Left Editorial Pitch — completely clear, zero overlapping ghost text */}
        <div className="relative z-20 max-w-lg text-center lg:text-left">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-muted">
            Cremora Roastery Atelier
          </p>
          <h1 className="mt-4 font-serif text-5xl font-light leading-[1.06] text-ink sm:text-7xl">
            Every pour, <span className="italic">composed</span> by you.
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-muted">
            Build specialty iced pours, ceremonial matcha, French croissants, and artisan
            sandwiches step by step — watching every layer come together live before you order.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link href="/compose/the-tiramisu-pour">
              <MagneticButton size="lg">Compose The Tiramisu Pour</MagneticButton>
            </Link>
            <Link href="/menu">
              <MagneticButton variant="secondary" size="lg">
                Menu
              </MagneticButton>
            </Link>
          </div>
          <div className="mt-7 flex items-center justify-center gap-2 lg:justify-start">
            {(tiramisu?.steps ?? []).map((step, idx) => (
              <button
                key={step.id}
                type="button"
                aria-label={`Preview step ${step.title}`}
                onClick={() => setHeroStage(idx + 1)}
                className={`h-1.5 rounded-full transition-all ${
                  heroStage === idx + 1 ? 'w-7 bg-[var(--btn-bg)]' : 'w-2 bg-ink/20 hover:bg-ink/45'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Right Photorealistic Glass Showcase — subtle ghost word strictly behind the glass! */}
        <div className="relative flex flex-col items-center justify-center py-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={heroGhostWord}
                initial={{ y: 32, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -28, opacity: 0 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                style={{ color: 'var(--ghost-ink)' }}
                className="select-none whitespace-nowrap font-serif text-[16vw] font-light leading-none tracking-[-0.03em] lg:text-[9.5vw]"
              >
                {heroGhostWord}
              </motion.span>
            </AnimatePresence>
          </div>

          <div className="relative z-10 h-[430px] w-[330px] sm:h-[520px] sm:w-[400px]">
            {tiramisu ? (
              <VesselScene
                item={tiramisu}
                layers={heroLayers}
                activeAction={activeStepOpt}
                sizeId="large"
                skipAnimations={skipAnimations}
                uid="home-hero"
              />
            ) : (
              <div className="flex h-full items-center justify-center font-serif text-xl italic text-muted">
                Warming the espresso bar…
              </div>
            )}
          </div>

          <Link
            href="/compose/the-tiramisu-pour"
            className="relative z-20 -mt-3 rounded-full border border-[var(--hairline)] bg-[var(--surface-strong)] px-4 py-1.5 text-[11px] text-ink shadow-sm backdrop-blur-md transition-colors hover:border-ink"
          >
            Signature · <span className="font-serif italic">The Tiramisu Pour</span> ·{' '}
            <span className="tabular-nums text-muted">₹450</span>
          </Link>
        </div>
      </section>

      {/* ==================== BUILD ANY NEW ORDER FROM SCRATCH ==================== */}
      <section className="mx-auto max-w-7xl px-6 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
              Create From Scratch Studio
            </p>
            <h2 className="mt-1 font-serif text-4xl font-light italic text-ink">
              Compose Any New Order
            </h2>
          </div>
          <Link href="/menu" className="text-xs font-medium text-ink underline underline-offset-4">
            Open Full Menu →
          </Link>
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {CUSTOM_BUILDERS.map((builder) => (
            <TiltCard key={builder.slug} className="flex flex-col overflow-hidden">
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-bg-2">
                {builder.slug === 'custom-pizza-builder' ? (
                  <div className="flex h-full w-full items-center justify-center p-2">
                    <PizzaPhotorealStage
                      compact
                      layers={
                        menuItems
                          .find((m) => m.slug === 'custom-pizza-builder')
                          ?.steps.flatMap((s) => {
                            const o = s.options.find((opt) => opt.isDefault) ?? s.options[0];
                            return o ? [{ stepId: s.id, stepTitle: s.title, option: o }] : [];
                          }) ?? []
                      }
                    />
                  </div>
                ) : (
                  <img
                    src={builder.image}
                    alt={builder.title}
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                )}
                <span className="absolute left-4 top-4 rounded-full bg-[var(--surface-strong)] px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-ink backdrop-blur-md">
                  {builder.badge}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="font-serif text-2xl text-ink">{builder.title}</h3>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-muted">{builder.desc}</p>
                <div className="mt-5 flex items-center justify-between border-t border-[var(--hairline)] pt-4">
                  <span className="font-serif text-xl tabular-nums text-ink">
                    from {formatMoney(builder.price)}
                  </span>
                  <Link href={`/compose/${builder.slug}`}>
                    <MagneticButton size="sm">Build Now</MagneticButton>
                  </Link>
                </div>
              </div>
            </TiltCard>
          ))}
        </div>
      </section>

      {/* ==================== FEATURED CREATIONS (REAL STUDIO PHOTOGRAPHY) ==================== */}
      <section className="mx-auto max-w-7xl px-6 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted">House Favorites</p>
            <h2 className="mt-1 font-serif text-4xl font-light italic text-ink">
              Signature Pours, Croissants & Plates
            </h2>
          </div>
          <Link href="/menu" className="text-xs font-medium text-ink underline underline-offset-4">
            Explore Menu →
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((item) => (
            <TiltCard key={item.slug} className="flex flex-col overflow-hidden">
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-bg-2">
                <img
                  src={item.image || '/images/tiramisu-5-cream.jpg'}
                  alt={item.name}
                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <span className="absolute left-4 top-4 rounded-full bg-[var(--surface-strong)] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-ink backdrop-blur-md">
                  {CATEGORY_LABELS[item.category]}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="font-serif text-2xl text-ink">{item.name}</h3>
                <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-muted">
                  {item.description}
                </p>
                <div className="mt-5 flex items-center justify-between border-t border-[var(--hairline)] pt-4">
                  <span className="font-serif text-xl tabular-nums text-ink">
                    from {formatMoney(item.basePrice)}
                  </span>
                  <Link href={`/compose/${item.slug}`}>
                    <MagneticButton size="sm">Customize</MagneticButton>
                  </Link>
                </div>
              </div>
            </TiltCard>
          ))}
        </div>
      </section>

      {/* ==================== ARTISANAL BAKERY & SAVOURY SPOTLIGHT ==================== */}
      <section className="mx-auto max-w-7xl px-6 py-12">
        <div className="rounded-[2rem] border border-[var(--hairline)] bg-[var(--surface)] p-8 backdrop-blur-md sm:p-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
                72-Hour Viennoiserie & Artisan Sandwiches
              </p>
              <h2 className="mt-2 font-serif text-4xl font-light italic text-ink">
                Sliced open & filled to order.
              </h2>
            </div>
            <Link href="/menu">
              <MagneticButton variant="secondary" size="sm">
                View Menu
              </MagneticButton>
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {bakeryItems.map((item) => (
              <Link
                key={item.slug}
                href={`/compose/${item.slug}`}
                className="group overflow-hidden rounded-2xl border border-[var(--hairline)] bg-bg/70 transition-colors hover:border-ink"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-bg-2">
                  <img
                    src={item.image || '/images/butter-croissant.jpg'}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <p className="font-serif text-xl text-ink group-hover:italic">{item.name}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted">{item.description}</p>
                  <p className="mt-3 tabular-nums text-xs font-medium text-ink">
                    {formatMoney(item.basePrice)} · Customize →
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== TESTIMONIALS & ATELIER HOURS ==================== */}
      <section className="mx-auto grid max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Guest Notes</p>
          <h2 className="mt-1 font-serif text-4xl italic text-ink">From the morning table</h2>
          <div className="mt-6 space-y-4">
            {reviews.slice(0, 3).map((rev) => (
              <blockquote
                key={rev.id}
                className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 backdrop-blur-md"
              >
                <p className="text-sm leading-relaxed text-ink">&ldquo;{rev.comment}&rdquo;</p>
                <footer className="mt-3 flex items-center justify-between text-[11px] text-muted">
                  <span>{rev.userName}</span>
                  <span>{'★'.repeat(rev.rating)}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-8 shadow-[var(--shadow-soft)]">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Visit the Roastery</p>
            <h2 className="mt-2 font-serif text-3xl italic text-ink">Pali Hill Courtyard</h2>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              14 Pali Hill Courtyard, Bandra West, Mumbai 400050. Sunlit stone terrace, slow bar,
              and morning viennoiserie straight from the deck oven.
            </p>
            <dl className="mt-6 space-y-2 border-y border-[var(--hairline)] py-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted">Monday – Friday</dt>
                <dd className="font-medium text-ink">07:30 – 22:30</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Saturday – Sunday</dt>
                <dd className="font-medium text-ink">08:00 – 23:30</dd>
              </div>
            </dl>
          </div>
          <div className="mt-6 flex gap-2">
            <Link href="/reservations" className="flex-1">
              <MagneticButton className="w-full">Reserve a Table</MagneticButton>
            </Link>
            <Link href="/contact">
              <MagneticButton variant="secondary">Directions</MagneticButton>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
