'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { ParticleCanvas, type ParticleBurstEvent } from '@/components/composer/ParticleCanvas';
import { VesselScene, type ActiveLayerItem } from '@/components/composer/VesselScene';
import { MagneticButton } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import type { MenuItem } from '@/types/cremora';

const SHOWCASE_SLUGS = [
  'the-tiramisu-pour',
  'iced-dark-mocha',
  'pistachio-matcha',
  'almond-croissant',
  'croissant-sandwich',
  'cappuccino',
];

export default function ComposerLabPage() {
  const [selectedSlug, setSelectedSlug] = useState('the-tiramisu-pour');
  const [sizeId, setSizeId] = useState('large');
  const [scrubber, setScrubber] = useState(100);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [fps, setFps] = useState(60);
  const [burst, setBurst] = useState<ParticleBurstEvent | null>(null);

  const { data: item } = useQuery({
    queryKey: ['lab-item', selectedSlug],
    queryFn: () => apiFetch<MenuItem>(`/menu/${selectedSlug}`),
  });

  useEffect(() => {
    if (!autoPlaying) return;
    const id = window.setInterval(() => {
      setScrubber((prev) => (prev >= 100 ? 0 : prev + 2));
    }, 80);
    return () => window.clearInterval(id);
  }, [autoPlaying]);

  const activeLayers: ActiveLayerItem[] = useMemo(() => {
    if (!item) return [];
    const totalSteps = item.steps.length;
    const visibleSteps = Math.round((scrubber / 100) * totalSteps);
    return item.steps.slice(0, visibleSteps).flatMap((step) => {
      const opt = step.options.find((o) => o.isDefault) ?? step.options[0];
      return opt ? [{ stepId: step.id, stepTitle: step.title, option: opt }] : [];
    });
  }, [item, scrubber]);

  const ghostWord = useMemo(() => {
    if (!item) return 'on ice';
    if (scrubber >= 96) return item.finalGhostWord;
    const idx = Math.min(
      item.steps.length - 1,
      Math.max(0, Math.floor((scrubber / 100) * item.steps.length)),
    );
    return item.steps[idx]?.ghostWord ?? item.ghostWord;
  }, [item, scrubber]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted">
            Phase 5 & 7 · Composer Lab & Multi-Vessel Verification
          </p>
          <h1 className="mt-1 font-serif text-4xl italic text-ink">
            The Tiramisu Pour & Vessel Showcase Lab
          </h1>
        </div>
        <div className="flex items-center gap-3 rounded-full border border-[var(--hairline)] bg-[var(--surface-strong)] px-4 py-2 text-xs tabular-nums">
          <span className="h-2 w-2 rounded-full bg-pistachio" />
          <span>{fps} FPS</span>
          <span className="text-muted">·</span>
          <span>{activeLayers.length} layers</span>
        </div>
      </div>

      {/* 6 Showcase Item Switcher (Phase 7 Multi-Vessel Test Targets) */}
      <div className="mt-6 flex flex-wrap gap-2">
        {SHOWCASE_SLUGS.map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => {
              setSelectedSlug(slug);
              setScrubber(100);
            }}
            className={`rounded-full border px-4 py-1.5 text-xs transition-colors ${
              selectedSlug === slug
                ? 'border-[var(--btn-border)] bg-[var(--btn-bg)] text-[var(--btn-text)]'
                : 'border-[var(--hairline)] bg-[var(--surface)] text-ink hover:border-ink'
            }`}
          >
            {slug.replace(/-/g, ' ')}
          </button>
        ))}
      </div>

      {/* Stage + Scrubber */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="relative flex h-[540px] items-center justify-center overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] shadow-[var(--shadow-soft)]">
          <span
            aria-hidden="true"
            style={{ color: 'var(--ghost-ink)' }}
            className="pointer-events-none absolute select-none font-serif text-[13vw] font-light tracking-[-0.03em] lg:text-[9.5vw]"
          >
            {ghostWord}
          </span>
          {item && (
            <div className="relative z-10 h-[490px] w-[370px]">
              <VesselScene
                item={item}
                layers={activeLayers}
                activeAction={null}
                sizeId={sizeId}
                uid={`lab-${item.slug}`}
              />
              <ParticleCanvas burst={burst} onFpsSample={setFps} />
            </div>
          )}
        </div>

        <div className="space-y-5 rounded-3xl border border-[var(--hairline)] bg-[var(--surface-strong)] p-6">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted">Timeline Scrubber</p>
            <div className="mt-3 flex items-center justify-between text-xs tabular-nums">
              <span>Progress</span>
              <span>{scrubber}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={scrubber}
              onChange={(e) => {
                setAutoPlaying(false);
                setScrubber(Number(e.target.value));
              }}
              className="mt-2 w-full accent-ink"
            />
            <div className="mt-3 flex gap-2">
              {(['regular', 'large', 'grande-500'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSizeId(sz)}
                  className={`flex-1 rounded-full border py-1 text-[11px] ${
                    sizeId === sz
                      ? 'border-[var(--btn-border)] bg-[var(--btn-bg)] text-[var(--btn-text)]'
                      : 'border-[var(--hairline)] text-muted'
                  }`}
                >
                  {sz === 'regular' ? '300 ml' : sz === 'large' ? '420 ml' : '500 ml'}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <MagneticButton
                size="sm"
                className="flex-1"
                onClick={() => {
                  if (scrubber >= 100) setScrubber(0);
                  setAutoPlaying((a) => !a);
                }}
              >
                {autoPlaying ? 'Pause Replay' : 'Auto-Play Pour'}
              </MagneticButton>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setAutoPlaying(false);
                  setScrubber(0);
                }}
              >
                Reset
              </MagneticButton>
            </div>
          </div>

          <div className="border-t border-[var(--hairline)] pt-4">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted">Particle Physics Triggers</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setBurst({
                    id: Date.now(),
                    actionType: 'sift',
                    colors: ['#4B2918', '#2E160B'],
                    count: 180,
                    targetY: 165,
                  })
                }
              >
                Cocoa Sift
              </MagneticButton>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setBurst({
                    id: Date.now(),
                    actionType: 'sprinkle',
                    colors: ['#8FA84B', '#B1C56B', '#68822D'],
                    count: 110,
                    targetY: 162,
                  })
                }
              >
                Crunch Sprinkle
              </MagneticButton>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setBurst({
                    id: Date.now(),
                    actionType: 'pour',
                    colors: ['#8FA84B', '#F2EBE0'],
                    count: 26,
                    targetY: 260,
                  })
                }
              >
                Pour Splash
              </MagneticButton>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setBurst({
                    id: Date.now(),
                    actionType: 'torch',
                    colors: ['#F2B861', '#D97B24'],
                    count: 45,
                    targetY: 260,
                  })
                }
              >
                Torch Sparks
              </MagneticButton>
            </div>
          </div>

          {item && (
            <div className="border-t border-[var(--hairline)] pt-4 text-xs text-muted">
              <p className="font-medium text-ink">{item.name}</p>
              <p className="mt-1">
                Vessel: <span className="text-ink">{item.vessel}</span> · Steps:{' '}
                <span className="text-ink">{item.steps.length}</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
