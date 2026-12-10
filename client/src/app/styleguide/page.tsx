'use client';

import { useState } from 'react';
import {
  FloatingInput,
  MagneticButton,
  OptionChip,
  SpringToggle,
  TiltCard,
} from '@/components/ui/Primitives';
import { useUIStore } from '@/stores/uiStore';

const SWATCHES = [
  { name: '--bg', hex: '#EFEBE6' },
  { name: '--bg-2', hex: '#E6E0D8' },
  { name: '--ink', hex: '#1A1714' },
  { name: '--muted', hex: '#6F675F' },
  { name: '--sage', hex: '#A9B28A' },
  { name: '--pistachio', hex: '#8FA84B' },
  { name: '--cream', hex: '#F7F1E6' },
  { name: '--espresso', hex: '#3B2418' },
  { name: '--accent', hex: '#C98B4B' },
];

export default function StyleguidePage() {
  const [selectedChip, setSelectedChip] = useState('oat');
  const [email, setEmail] = useState('maya@cremora.cafe');
  const [loading, setLoading] = useState(false);

  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const skipAnimations = useUIStore((s) => s.skipAnimations);
  const setSkipAnimations = useUIStore((s) => s.setSkipAnimations);
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const setSoundEnabled = useUIStore((s) => s.setSoundEnabled);
  const pushToast = useUIStore((s) => s.pushToast);

  return (
    <main className="mx-auto max-w-6xl space-y-14 px-6 py-14">
      <section>
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">
          Phase 4 · Living Design System
        </p>
        <h1 className="mt-2 font-serif text-5xl font-light italic text-ink sm:text-6xl">
          Cremora Atelier Styleguide
        </h1>
        <p className="mt-3 max-w-xl text-sm text-muted">
          Warm travertine minimalism, dappled leaf shadows, upright editorial ghost words, magnetic
          pill controls, and 60fps tactile micro-interactions.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-5 backdrop-blur-md">
          <SpringToggle
            checked={theme === 'evening'}
            onChange={() => toggleTheme()}
            label="Evening Dark Theme"
          />
          <SpringToggle
            checked={skipAnimations}
            onChange={setSkipAnimations}
            label="Skip Animations / Reduced Motion"
          />
          <SpringToggle
            checked={soundEnabled}
            onChange={setSoundEnabled}
            label="Micro-Sound Cues (Muted by Default)"
          />
        </div>
      </section>

      <section>
        <h2 className="text-[11px] uppercase tracking-[0.2em] text-muted">Color Palette</h2>
        <div className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-9">
          {SWATCHES.map((s) => (
            <div key={s.name} className="space-y-2">
              <div
                className="h-16 rounded-2xl border border-[var(--hairline)] shadow-sm"
                style={{ backgroundColor: s.hex }}
              />
              <p className="text-[11px] font-medium text-ink">{s.name}</p>
              <p className="font-mono text-[10px] text-muted">{s.hex}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <TiltCard className="p-7" showSteam>
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted">Typography & Buttons</p>
          <p className="mt-3 font-serif text-6xl font-light tracking-[-0.03em] text-muted/40">
            pistachio
          </p>
          <h3 className="mt-2 font-serif text-3xl italic text-ink">Your pour, composed.</h3>
          <div className="mt-6 flex flex-wrap gap-3">
            <MagneticButton
              loading={loading}
              onClick={() => {
                setLoading(true);
                pushToast({
                  title: 'Editorial Toast Triggered',
                  description: 'Magnetic shine-sweep button with click-point ripple.',
                });
                window.setTimeout(() => setLoading(false), 900);
              }}
            >
              Add to order · ₹450
            </MagneticButton>
            <MagneticButton variant="secondary">Secondary Pill</MagneticButton>
            <MagneticButton variant="ghost">Ghost Action</MagneticButton>
          </div>
        </TiltCard>

        <div className="space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-7 backdrop-blur-md">
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted">
            Interactive Option Chips & Floating Inputs
          </p>
          <div className="space-y-2.5">
            <OptionChip
              label="Oat Milk"
              sublabel="Barista · 120 ml"
              priceText="+₹30"
              swatchColor="#EDE4D6"
              selected={selectedChip === 'oat'}
              onClick={() => setSelectedChip('oat')}
            />
            <OptionChip
              label="Sicilian Pistachio"
              sublabel="House praline · 30 ml"
              priceText="+₹50"
              swatchColor="#8FA84B"
              selected={selectedChip === 'pistachio'}
              onClick={() => setSelectedChip('pistachio')}
            />
            <OptionChip
              label="Seasonal Hazelnut"
              sublabel="Currently unavailable"
              swatchColor="#A6754B"
              selected={false}
              soldOut
              onClick={() => undefined}
            />
          </div>
          <div className="grid gap-4 pt-3 sm:grid-cols-2">
            <FloatingInput
              label="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              valid={email.includes('@')}
            />
            <FloatingInput
              label="Coupon Validation"
              defaultValue="EXPIRED"
              error="Coupon code has expired"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
