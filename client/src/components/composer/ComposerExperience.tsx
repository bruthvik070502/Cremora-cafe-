'use client';

import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MagneticButton, OptionChip, SpringToggle } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import {
  buildDefaultSelections,
  estimateClientPrice,
  formatDelta,
  formatMoney,
} from '@/lib/format';
import { getSocket } from '@/lib/socket';
import { soundEngine } from '@/lib/sound';
import { useCartStore } from '@/stores/cartStore';
import { useUIStore } from '@/stores/uiStore';
import type { CompositionQuote, MenuItem, OptionDef } from '@/types/cremora';
import { ParticleCanvas, type ParticleBurstEvent } from './ParticleCanvas';
import {
  computeLayerAnnotations,
  VesselScene,
  type ActiveLayerItem,
} from './VesselScene';

interface ComposerExperienceProps {
  initialItem: MenuItem;
  compactPreview?: boolean;
  onFpsSample?: (fps: number) => void;
}

export function ComposerExperience({
  initialItem,
  compactPreview = false,
  onFpsSample,
}: ComposerExperienceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [item, setItem] = useState<MenuItem>(initialItem);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [sizeId, setSizeId] = useState<string>(initialItem.sizes[0]?.id ?? 'regular');
  const [selections, setSelections] = useState<Record<string, string[]>>(() => {
    if (compactPreview) return buildDefaultSelections(initialItem);
    // Start fresh at Step 1 so every ingredient falls/pours in step-by-step as selected!
    const empty: Record<string, string[]> = {};
    for (const s of initialItem.steps) empty[s.id] = [];
    return empty;
  });

  // Ghost preview & Before/After slider
  const [previewTarget, setPreviewTarget] = useState<{
    stepId: string;
    option: OptionDef;
  } | null>(null);
  const [compareMode, setCompareMode] = useState<'after' | 'before' | 'split'>('after');
  const [splitPct, setSplitPct] = useState(50);

  // Action animation queue
  const [activeAction, setActiveAction] = useState<{ option: OptionDef; key: number } | null>(null);
  const [particleBurst, setParticleBurst] = useState<ParticleBurstEvent | null>(null);
  const actionQueueRef = useRef<OptionDef[]>([]);
  const runningActionRef = useRef(false);

  // Server-authoritative quote & order card states ("composed" -> "brewing" -> "serving")
  const [quote, setQuote] = useState<CompositionQuote | null>(null);
  const [orderCardPhase, setOrderCardPhase] = useState<'composed' | 'brewing' | 'serving'>(
    'composed',
  );
  const [mobileSheetDetent, setMobileSheetDetent] = useState<'peek' | 'half' | 'full'>('half');
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);

  const { data: allMenuItems = [] } = useQuery({
    queryKey: ['composer-switcher-menu'],
    queryFn: () => apiFetch<MenuItem[]>('/menu'),
    enabled: !compactPreview,
  });

  const skipAnimations = useUIStore((s) => s.skipAnimations);
  const setSkipAnimations = useUIStore((s) => s.setSkipAnimations);
  const pushToast = useUIStore((s) => s.pushToast);
  const triggerFlyToCart = useUIStore((s) => s.triggerFlyToCart);
  const setCartOpen = useUIStore((s) => s.setCartOpen);
  const addCartItem = useCartStore((s) => s.addItem);

  // Hydrate from URL deep-link query params if present
  useEffect(() => {
    setItem(initialItem);
    const paramSize = searchParams?.get('size');
    const paramSel = searchParams?.get('sel');
    if (paramSize && initialItem.sizes.some((s) => s.id === paramSize)) {
      setSizeId(paramSize);
    } else {
      setSizeId(initialItem.sizes[0]?.id ?? 'regular');
    }
    if (paramSel) {
      try {
        const parsed = JSON.parse(decodeURIComponent(paramSel)) as Record<string, string[]>;
        setSelections(parsed);
        return;
      } catch {
        // Fallback to defaults
      }
    }
    if (compactPreview) {
      setSelections(buildDefaultSelections(initialItem));
    } else {
      const empty: Record<string, string[]> = {};
      for (const s of initialItem.steps) empty[s.id] = [];
      setSelections(empty);
    }
    setActiveStepIdx(0);
    setOrderCardPhase('composed');
  }, [initialItem, searchParams, compactPreview]);

  // Real-time Socket.IO sold-out option sync from Admin dashboard
  useEffect(() => {
    if (compactPreview) return;
    const socket = getSocket();
    const handler = (payload: {
      menuItemSlug: string;
      isAvailable: boolean;
      optionUpdates?: { stepId: string; optionId: string; available: boolean }[];
    }) => {
      if (payload.menuItemSlug !== item.slug) return;
      setItem((prev) => ({
        ...prev,
        isAvailable: payload.isAvailable,
        steps: prev.steps.map((step) => ({
          ...step,
          options: step.options.map((opt) => {
            const u = payload.optionUpdates?.find(
              (x) => x.stepId === step.id && x.optionId === opt.id,
            );
            return u ? { ...opt, available: u.available } : opt;
          }),
        })),
      }));

      if (payload.optionUpdates?.some((u) => !u.available)) {
        pushToast({
          title: 'Live Menu Update',
          description: 'An option was just marked sold out by our baristas.',
          tone: 'warning',
        });
      }
    };

    socket.on('menu:availability', handler);
    return () => {
      socket.off('menu:availability', handler);
    };
  }, [item.slug, compactPreview, pushToast]);

  // Live server-verified pricing via POST /api/v1/compose/price
  useEffect(() => {
    if (compactPreview) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      apiFetch<CompositionQuote>('/compose/price', {
        method: 'POST',
        body: JSON.stringify({
          menuItemSlug: item.slug,
          sizeId,
          selections,
          quantity: 1,
        }),
      })
        .then((q) => {
          if (!cancelled) setQuote(q);
        })
        .catch(() => {
          // Keep last valid quote / client estimate during partial builds
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [item.slug, sizeId, selections, compactPreview]);

  // FIFO GSAP physical action queue
  const runNextAction = useCallback(() => {
    if (runningActionRef.current) return;
    const next = actionQueueRef.current.shift();
    if (!next) return;

    runningActionRef.current = true;
    const speedFactor = actionQueueRef.current.length >= 1 ? 0.65 : 1;
    const durationMs = skipAnimations ? 120 : Math.round(next.action.durationMs * speedFactor);

    setActiveAction({ option: next, key: Date.now() + Math.random() });
    setParticleBurst({
      id: Date.now() + Math.random(),
      actionType: next.action.type,
      colors: next.layer.colors,
      count: Math.max(12, next.action.particleCount || 18),
      targetY: next.layer.kind === 'foam' || next.layer.kind === 'topping' ? 168 : 295,
    });

    if (next.action.type === 'drop') soundEngine.play('clink');
    else if (next.action.type === 'sift' || next.action.type === 'sprinkle') soundEngine.play('sift');
    else soundEngine.play('pour');

    if (stageRef.current && !skipAnimations) {
      gsap.fromTo(
        stageRef.current,
        { scale: 1 },
        {
          scale: 1.018,
          duration: 0.18,
          yoyo: true,
          repeat: 1,
          ease: 'power2.out',
        },
      );
    }

    window.setTimeout(() => {
      runningActionRef.current = false;
      setActiveAction(null);
      if (actionQueueRef.current.length > 0) {
        runNextAction();
      }
    }, durationMs);
  }, [skipAnimations]);

  const enqueueAction = useCallback(
    (option: OptionDef) => {
      actionQueueRef.current.push(option);
      runNextAction();
    },
    [runNextAction],
  );

  const handleToggleOption = (stepId: string, option: OptionDef) => {
    if (!option.available) return;
    const step = item.steps.find((s) => s.id === stepId);
    if (!step) return;

    setOrderCardPhase('composed');
    setPreviewTarget(null);

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }

    setSelections((prev) => {
      const current = prev[stepId] ?? [];
      const exists = current.includes(option.id);

      if (step.selection === 'single') {
        if (exists) {
          if (step.required) return prev;
          return { ...prev, [stepId]: [] };
        }
        enqueueAction(option);
        // Smoothly guide to the next step after pouring/dropping this layer
        const curIdx = item.steps.findIndex((s) => s.id === stepId);
        if (curIdx >= 0 && curIdx < item.steps.length - 1 && !compactPreview) {
          window.setTimeout(() => {
            setActiveStepIdx((i) => (i === curIdx ? curIdx + 1 : i));
          }, skipAnimations ? 120 : 620);
        }
        return { ...prev, [stepId]: [option.id] };
      }

      if (exists) {
        return { ...prev, [stepId]: current.filter((id) => id !== option.id) };
      }
      if (current.length >= step.max) {
        enqueueAction(option);
        return { ...prev, [stepId]: [...current.slice(1), option.id] };
      }
      enqueueAction(option);
      return { ...prev, [stepId]: [...current, option.id] };
    });
  };

  const handleLoadSignature = () => {
    const defaults = buildDefaultSelections(item);
    setSelections(defaults);
    const lastStep = item.steps[item.steps.length - 1];
    const lastOpt = lastStep?.options.find((o) => o.isDefault) ?? lastStep?.options[0];
    if (lastOpt) enqueueAction(lastOpt);
    setActiveStepIdx(Math.max(0, item.steps.length - 1));
    setOrderCardPhase('composed');
  };

  const handleResetGlass = () => {
    const empty: Record<string, string[]> = {};
    for (const s of item.steps) empty[s.id] = [];
    setSelections(empty);
    setActiveStepIdx(0);
    setOrderCardPhase('composed');
  };

  const handleSurpriseMe = () => {
    const next: Record<string, string[]> = {};
    for (const step of item.steps) {
      const avail = step.options.filter((o) => o.available);
      if (avail.length === 0) {
        next[step.id] = [];
        continue;
      }
      const picked = avail[Math.floor(Math.random() * avail.length)]!;
      next[step.id] = [picked.id];
      enqueueAction(picked);
    }
    setSelections(next);
    setOrderCardPhase('composed');
    pushToast({
      title: 'Barista Surprise Composed',
      description: 'A server-valid random blend is now in your vessel.',
    });
  };

  const handleSaveCreation = async () => {
    try {
      await apiFetch('/saved-creations', {
        method: 'POST',
        body: JSON.stringify({
          name: `My ${item.name}`,
          menuItemSlug: item.slug,
          sizeId,
          selections,
          isUsual: false,
        }),
      });
      pushToast({
        title: 'Creation Saved',
        description: `Saved "My ${item.name}" to your profile for 1-tap reordering.`,
      });
    } catch {
      pushToast({
        title: 'Sign in to Save Creations',
        description: 'Demo customer: guest@cremora.cafe / Cremora@2026',
        tone: 'warning',
      });
    }
  };

  const handleShareLink = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('size', sizeId);
    url.searchParams.set('sel', encodeURIComponent(JSON.stringify(selections)));
    void navigator.clipboard?.writeText(url.toString());
    pushToast({
      title: 'Composition Link Copied',
      description: 'Share your exact custom recipe URL with anyone.',
    });
  };

  // Build committed layers vs ghost-previewed layers
  const committedLayers: ActiveLayerItem[] = useMemo(() => {
    const out: ActiveLayerItem[] = [];
    for (const step of item.steps) {
      const chosenIds = selections[step.id] ?? [];
      for (const id of chosenIds) {
        const opt = step.options.find((o) => o.id === id);
        if (opt) {
          out.push({ stepId: step.id, stepTitle: step.title, option: opt });
        }
      }
    }
    return out;
  }, [item.steps, selections]);

  const previewedLayers: ActiveLayerItem[] = useMemo(() => {
    if (!previewTarget || compareMode === 'before') return committedLayers;
    const step = item.steps.find((s) => s.id === previewTarget.stepId);
    if (!step) return committedLayers;

    const alreadySelected = (selections[step.id] ?? []).includes(previewTarget.option.id);
    if (alreadySelected) return committedLayers;

    const mapped = committedLayers.map((l) =>
      step.selection === 'single' && l.stepId === step.id ? { ...l, isDimmed: true } : l,
    );
    mapped.push({
      stepId: step.id,
      stepTitle: step.title,
      option: previewTarget.option,
      isGhost: true,
    });
    return mapped;
  }, [committedLayers, previewTarget, compareMode, item.steps, selections]);

  const annotations = useMemo(
    () => computeLayerAnnotations(item, previewedLayers),
    [item, previewedLayers],
  );

  const currentStep = item.steps[activeStepIdx] ?? item.steps[0];
  const ghostWord =
    orderCardPhase === 'serving'
      ? item.finalGhostWord
      : currentStep?.ghostWord ?? item.ghostWord;

  const displayUnitPrice =
    quote?.unitPrice ?? estimateClientPrice(item, sizeId, selections);
  const currentSize = item.sizes.find((s) => s.id === sizeId) ?? item.sizes[0];

  const handleComposeOrderClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (orderCardPhase !== 'composed') return;
    const rect = e.currentTarget.getBoundingClientRect();
    setOrderCardPhase('brewing');
    soundEngine.play('chime');

    window.setTimeout(() => {
      setOrderCardPhase('serving');
      triggerFlyToCart(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        committedLayers[committedLayers.length - 1]?.option.swatchColor ?? '#8FA84B',
      );
      addCartItem({
        menuItemSlug: item.slug,
        name: item.name,
        vessel: item.vessel,
        sizeId,
        sizeLabel: currentSize?.label ?? 'Regular',
        selections,
        summaryLabels: committedLayers.map((l) => l.option.label),
        unitPrice: displayUnitPrice,
        quantity: 1,
        accentColor: committedLayers[committedLayers.length - 1]?.option.swatchColor ?? '#8FA84B',
      });
      pushToast({
        title: `${item.name} added to bag`,
        description: `${formatMoney(displayUnitPrice)} · Verified server pricing at checkout.`,
      });
    }, skipAnimations ? 250 : 950);
  };

  if (compactPreview) {
    return (
      <div className="relative flex h-[380px] w-full items-center justify-center overflow-hidden rounded-3xl border border-[var(--hairline)] bg-bg">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="font-serif text-[72px] font-light tracking-[-0.03em] text-muted/20">
            {ghostWord}
          </span>
        </div>
        <div className="relative z-10 h-[340px] w-[260px]">
          <VesselScene
            item={item}
            layers={committedLayers}
            activeAction={activeAction}
            skipAnimations={skipAnimations}
            uid={`preview-${item.slug}`}
          />
          <ParticleCanvas burst={particleBurst} disabled={skipAnimations} />
        </div>
      </div>
    );
  }

  return (
    <div
      onMouseMove={(e) => {
        if (skipAnimations) return;
        const nx = (e.clientX / window.innerWidth - 0.5) * 18;
        const ny = (e.clientY / window.innerHeight - 0.5) * 12;
        setParallax({ x: nx, y: ny });
      }}
      className="relative min-h-[calc(100vh-4rem)] overflow-x-clip px-4 pb-28 pt-6 sm:px-8 lg:pb-12"
    >
      {/* Composer Multi-Category Switcher — Compose Drinks, Pizzas, Sandwiches, Croissants & Any Cafe Item! */}
      <div className="mx-auto mb-5 flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { slug: 'the-tiramisu-pour', label: 'Tiramisu Pour' },
            { slug: 'custom-pizza-builder', label: 'Compose Pizza' },
            { slug: 'custom-sandwich-builder', label: 'Compose Sandwich' },
            { slug: 'custom-croissant-builder', label: 'Compose Croissant' },
            { slug: 'custom-drink-builder', label: 'Compose Drink' },
          ].map((quick) => {
            const active = item.slug === quick.slug;
            return (
              <Link
                key={quick.slug}
                href={`/compose/${quick.slug}`}
                className={`rounded-full px-3.5 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--btn-bg)] text-[var(--btn-text)]'
                    : 'text-ink hover:bg-bg-2'
                }`}
              >
                {quick.label}
              </Link>
            );
          })}
        </div>

        {allMenuItems.length > 0 && (
          <select
            aria-label="Switch menu item in Composer"
            value={item.slug}
            onChange={(e) => router.push(`/compose/${e.target.value}`)}
            className="rounded-full border border-[var(--hairline)] bg-[var(--surface-strong)] px-3.5 py-1.5 text-[11px] text-ink outline-none focus:border-ink"
          >
            {allMenuItems.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Top Composer Sub-bar */}
      <div className="mx-auto mb-4 flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
            The Composer · Click each step to build live
          </p>
          <h1 className="font-serif text-3xl font-normal italic text-ink sm:text-4xl">
            {item.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--surface)] p-0.5 text-[11px]">
            {(['after', 'before', 'split'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setCompareMode(m)}
                className={`rounded-full px-3 py-1 capitalize transition-colors ${
                  compareMode === m
                    ? 'bg-[var(--btn-bg)] text-[var(--btn-text)]'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {m === 'split' ? 'Slider' : m}
              </button>
            ))}
          </div>
          <MagneticButton variant="secondary" size="sm" onClick={handleLoadSignature}>
            Load Signature
          </MagneticButton>
          <MagneticButton variant="secondary" size="sm" onClick={handleSurpriseMe}>
            Surprise me
          </MagneticButton>
          <MagneticButton variant="ghost" size="sm" onClick={handleResetGlass}>
            Reset
          </MagneticButton>
          <MagneticButton variant="ghost" size="sm" onClick={handleShareLink}>
            Share
          </MagneticButton>
          <SpringToggle
            checked={skipAnimations}
            onChange={setSkipAnimations}
            label="Instant"
          />
        </div>
      </div>

      {/* Main 3-Column Desktop Composer Grid */}
      <div className="relative mx-auto grid max-w-7xl items-center gap-6 lg:grid-cols-[260px_minmax(340px,1fr)_350px]">
        {/* ==================== LEFT COLUMN: SELF-DRAWING LEADER ANNOTATIONS ==================== */}
        <aside
          aria-label="Layer annotations"
          className="relative hidden h-[540px] lg:block"
        >
          <svg
            viewBox="0 0 280 560"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            {annotations.map((ann) => {
              const elbowX = 212;
              const endX = 330; // Reaches cleanly into centre vessel
              return (
                <g key={ann.id} opacity={ann.isGhost ? 0.55 : 0.92}>
                  <motion.path
                    d={`M 186 ${ann.labelY} L ${elbowX} ${ann.labelY} L ${endX} ${ann.anchorY}`}
                    fill="none"
                    stroke="var(--ink)"
                    strokeOpacity="0.34"
                    strokeWidth="1"
                    pathLength={1}
                    strokeDasharray={ann.isGhost ? '0.04 0.04' : '1'}
                    initial={{ strokeDashoffset: 1 }}
                    animate={{ strokeDashoffset: 0 }}
                    transition={{ duration: skipAnimations ? 0.1 : 0.48, ease: 'easeOut' }}
                  />
                  <motion.circle
                    cx={endX}
                    cy={ann.anchorY}
                    r="3.2"
                    fill={ann.color}
                    stroke="var(--ink)"
                    strokeWidth="0.8"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.25 }}
                  />
                </g>
              );
            })}
          </svg>

          {annotations.map((ann) => (
            <motion.div
              key={ann.id}
              layout
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: ann.isGhost ? 0.65 : 1, x: 0 }}
              style={{ top: `${(ann.labelY / 560) * 100}%` }}
              className="absolute left-0 right-24 -translate-y-1/2 pr-2 text-right"
            >
              <p className="font-serif text-[17px] leading-tight text-ink">{ann.label}</p>
              <p className="text-[10px] tracking-wide text-muted">{ann.detail}</p>
            </motion.div>
          ))}
        </aside>

        {/* ==================== CENTRE STAGE: GIANT GHOST WORD + VESSEL ==================== */}
        <section
          aria-label="Vessel live stage"
          className="sticky top-16 z-20 flex h-[52vh] min-h-[380px] flex-col items-center justify-center lg:static lg:h-[580px]"
        >
          {/* Giant 12vw Upright Serif Ghost Word Behind Glass (Reference Reel Matched) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={ghostWord}
                initial={{ y: '48%', opacity: 0 }}
                animate={{
                  y: parallax.y * 0.5,
                  x: parallax.x * 0.8,
                  opacity: 1,
                }}
                exit={{ y: '-40%', opacity: 0 }}
                transition={{ duration: skipAnimations ? 0.1 : 0.55, ease: [0.22, 1, 0.36, 1] }}
                style={{ color: 'var(--ghost-ink)' }}
                className="select-none whitespace-nowrap font-serif text-[16vw] font-light leading-none tracking-[-0.03em] lg:text-[10.5vw]"
              >
                {ghostWord}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Floating Ghost Preview Delta Pill */}
          <AnimatePresence>
            {previewTarget && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="absolute top-3 z-40 rounded-full border border-dashed border-ink/35 bg-[var(--surface-strong)] px-3.5 py-1 text-[11px] font-medium text-ink shadow-sm backdrop-blur-md"
              >
                + {previewTarget.option.label} · {formatDelta(previewTarget.option.priceDelta)}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Vessel Container (Supports Before/After Draggable Comparison Slider) */}
          <div ref={stageRef} className="relative z-10 h-[360px] w-[270px] sm:h-[460px] sm:w-[345px] lg:h-[530px] lg:w-[400px]">
            {compareMode === 'split' ? (
              <>
                {/* AFTER Layer (full width) */}
                <div className="absolute inset-0">
                  <VesselScene
                    item={item}
                    layers={previewedLayers}
                    activeAction={activeAction}
                    sizeId={sizeId}
                    skipAnimations={skipAnimations}
                    uid="after"
                  />
                </div>
                {/* BEFORE Layer clipped to splitPct */}
                <div
                  className="absolute inset-0"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <VesselScene
                    item={item}
                    layers={committedLayers.slice(0, Math.max(1, committedLayers.length - 1))}
                    activeAction={null}
                    sizeId={sizeId}
                    skipAnimations
                    uid="before"
                  />
                </div>
                {/* Comparison divider line */}
                <div
                  style={{ left: `${splitPct}%` }}
                  className="pointer-events-none absolute bottom-10 top-10 z-40 w-[1.5px] bg-ink/50"
                >
                  <span className="absolute -left-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--btn-bg)] text-[10px] text-[var(--btn-text)] shadow">
                    ↔
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Before and after comparison slider"
                  min={5}
                  max={95}
                  value={splitPct}
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  className="absolute inset-0 z-40 cursor-ew-resize opacity-0"
                />
              </>
            ) : (
              <VesselScene
                item={item}
                layers={previewedLayers}
                activeAction={activeAction}
                sizeId={sizeId}
                skipAnimations={skipAnimations}
                uid="primary"
              />
            )}

            <ParticleCanvas
              burst={particleBurst}
              disabled={skipAnimations}
              onFpsSample={onFpsSample}
            />
          </div>
        </section>

        {/* ==================== RIGHT COLUMN: STEP DOTS, CHIPS & ORDER CARD ==================== */}
        <aside className="hidden space-y-5 lg:block">
          {/* Step selector rail + chips */}
          <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted">
                  Step {activeStepIdx + 1} of {item.steps.length}
                </p>
                <h2 className="font-serif text-2xl font-normal text-ink">
                  {currentStep?.title}
                </h2>
              </div>
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Builder steps">
                {item.steps.map((step, idx) => (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeStepIdx}
                    aria-label={step.title}
                    onClick={() => setActiveStepIdx(idx)}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === activeStepIdx
                        ? 'w-6 bg-ink'
                        : (selections[step.id]?.length ?? 0) > 0
                          ? 'w-2.5 bg-pistachio'
                          : 'w-2.5 bg-ink/20 hover:bg-ink/40'
                    }`}
                  />
                ))}
              </div>
            </div>

            {currentStep && (
              <div className="mt-4 space-y-2">
                {currentStep.options.map((opt) => {
                  const selected = (selections[currentStep.id] ?? []).includes(opt.id);
                  return (
                    <OptionChip
                      key={opt.id}
                      label={opt.label}
                      sublabel={opt.detail}
                      priceText={formatDelta(opt.priceDelta)}
                      swatchColor={opt.swatchColor}
                      selected={selected}
                      soldOut={!opt.available}
                      onClick={() => handleToggleOption(currentStep.id, opt)}
                      onPreviewStart={() => setPreviewTarget({ stepId: currentStep.id, option: opt })}
                      onPreviewEnd={() => setPreviewTarget(null)}
                    />
                  );
                })}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-[var(--hairline)] pt-3">
              <button
                type="button"
                disabled={activeStepIdx === 0}
                onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                className="text-xs text-muted hover:text-ink disabled:opacity-35"
              >
                ← Previous
              </button>
              <button
                type="button"
                disabled={activeStepIdx >= item.steps.length - 1}
                onClick={() => setActiveStepIdx((i) => Math.min(item.steps.length - 1, i + 1))}
                className="text-xs font-medium text-ink hover:underline disabled:opacity-35"
              >
                Next step →
              </button>
            </div>
          </div>

          {/* Floating Order Card ("Your pour, composed." -> "It's brewing…" -> "Serving…") */}
          <motion.div
            layout
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-6 shadow-[var(--shadow-soft)] backdrop-blur-xl"
          >
            <AnimatePresence mode="wait">
              {orderCardPhase === 'composed' && (
                <motion.div
                  key="composed"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-serif text-2xl italic text-ink">Your pour, composed.</h3>
                    <span className="tabular-nums text-[11px] text-muted">
                      {quote?.calories ?? item.baseCalories} kcal
                    </span>
                  </div>

                  {/* Size selector pills (300 ml / 420 ml / 500 ml visibly scales glass!) */}
                  <div className="mt-3 flex gap-1.5">
                    {item.sizes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSizeId(s.id)}
                        className={`flex-1 rounded-full border py-1.5 text-[11px] font-medium transition-colors ${
                          sizeId === s.id
                            ? 'border-[var(--btn-border)] bg-[var(--btn-bg)] text-[var(--btn-text)]'
                            : 'border-[var(--hairline)] text-muted hover:border-ink hover:text-ink'
                        }`}
                      >
                        {s.volumeLabel}
                      </button>
                    ))}
                  </div>

                  {/* Line items */}
                  <ul className="mt-4 max-h-36 space-y-1.5 overflow-y-auto border-y border-[var(--hairline)] py-3 text-xs">
                    <li className="flex justify-between text-ink">
                      <span>Base · {item.name}</span>
                      <span className="tabular-nums text-muted">
                        {formatMoney(item.basePrice + (currentSize?.priceDelta ?? 0))}
                      </span>
                    </li>
                    {committedLayers.map((l) => (
                      <li key={`${l.stepId}-${l.option.id}`} className="flex justify-between text-muted">
                        <span>{l.option.label}</span>
                        <span className="tabular-nums">{formatDelta(l.option.priceDelta)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs uppercase tracking-[0.14em] text-muted">Total</span>
                    <motion.span
                      key={displayUnitPrice}
                      initial={{ y: -6, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      className="font-serif text-3xl font-normal tabular-nums text-ink"
                    >
                      {formatMoney(displayUnitPrice)}
                    </motion.span>
                  </div>

                  <div className="mt-4 flex flex-col gap-2">
                    <MagneticButton
                      className="w-full"
                      size="lg"
                      disabled={!item.isAvailable}
                      onClick={handleComposeOrderClick}
                    >
                      {item.isAvailable ? `Add to order · ${formatMoney(displayUnitPrice)}` : 'Currently Sold Out'}
                    </MagneticButton>
                    <button
                      type="button"
                      onClick={handleSaveCreation}
                      className="py-1.5 text-center text-[11px] text-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      Save my creation
                    </button>
                  </div>
                </motion.div>
              )}

              {orderCardPhase === 'brewing' && (
                <motion.div
                  key="brewing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-6 text-center"
                >
                  <p className="font-serif text-3xl italic text-ink">It&apos;s brewing…</p>
                  <p className="mt-2 text-xs text-muted">
                    Balancing layers & verifying live studio pricing.
                  </p>
                  <div className="mt-5 h-1 overflow-hidden rounded-full bg-bg-2">
                    <motion.div
                      initial={{ width: '0%' }}
                      animate={{ width: '100%' }}
                      transition={{ duration: 0.9, ease: 'easeInOut' }}
                      className="h-full bg-ink"
                    />
                  </div>
                </motion.div>
              )}

              {orderCardPhase === 'serving' && (
                <motion.div
                  key="serving"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="py-4"
                >
                  <p className="text-[10px] uppercase tracking-[0.22em] text-pistachio">Ready in Bag</p>
                  <h3 className="mt-1 font-serif text-3xl italic text-ink">Serving…</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    {item.name} ({currentSize?.volumeLabel}) has been added to your order bag.
                  </p>
                  <div className="mt-5 flex gap-2">
                    <MagneticButton className="flex-1" onClick={() => setCartOpen(true)}>
                      View Bag
                    </MagneticButton>
                    <MagneticButton
                      variant="secondary"
                      onClick={() => router.push('/cart')}
                    >
                      Checkout
                    </MagneticButton>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOrderCardPhase('composed')}
                    className="mt-3 block w-full text-center text-[11px] text-muted hover:text-ink"
                  >
                    Compose another variation
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </aside>
      </div>

      {/* ==================== MOBILE DRAGGABLE BOTTOM SHEET (PEEK / HALF / FULL) ==================== */}
      <div className="fixed bottom-16 left-0 right-0 z-40 lg:hidden">
        <motion.div
          animate={{
            height:
              mobileSheetDetent === 'peek'
                ? '110px'
                : mobileSheetDetent === 'half'
                  ? '310px'
                  : '72vh',
          }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className="flex flex-col overflow-hidden rounded-t-3xl border-t border-[var(--hairline)] bg-[var(--surface-strong)] shadow-2xl backdrop-blur-xl"
        >
          <button
            type="button"
            aria-label="Resize options drawer"
            onClick={() =>
              setMobileSheetDetent((d) => (d === 'peek' ? 'half' : d === 'half' ? 'full' : 'peek'))
            }
            className="flex flex-col items-center py-2.5"
          >
            <span className="h-1 w-10 rounded-full bg-ink/25" />
            <span className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted">
              {currentStep?.title} · Tap to expand
            </span>
          </button>

          <div className="flex gap-1.5 overflow-x-auto px-4 pb-2">
            {item.steps.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] ${
                  idx === activeStepIdx
                    ? 'border-ink bg-ink text-cream'
                    : 'border-[var(--hairline)] text-muted'
                }`}
              >
                {step.title}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-6 pt-2">
            {currentStep?.options.map((opt) => (
              <OptionChip
                key={opt.id}
                label={opt.label}
                sublabel={opt.detail}
                priceText={formatDelta(opt.priceDelta)}
                swatchColor={opt.swatchColor}
                selected={(selections[currentStep.id] ?? []).includes(opt.id)}
                soldOut={!opt.available}
                onClick={() => handleToggleOption(currentStep.id, opt)}
                onPreviewStart={() => setPreviewTarget({ stepId: currentStep.id, option: opt })}
                onPreviewEnd={() => setPreviewTarget(null)}
              />
            ))}
          </div>
        </motion.div>
      </div>

      {/* Mobile Sticky Bottom Order Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-between border-t border-[var(--hairline)] bg-[var(--surface-strong)] px-4 py-3 backdrop-blur-xl lg:hidden">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Your pour</p>
          <p className="font-serif text-2xl tabular-nums text-ink">
            {formatMoney(displayUnitPrice)}
          </p>
        </div>
        <MagneticButton size="md" onClick={handleComposeOrderClick}>
          {orderCardPhase === 'brewing'
            ? "It's brewing…"
            : orderCardPhase === 'serving'
              ? 'Serving… View Bag'
              : 'Add to order'}
        </MagneticButton>
      </div>
    </div>
  );
}
