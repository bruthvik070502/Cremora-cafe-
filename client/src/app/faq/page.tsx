'use client';

import { useState } from 'react';

const FAQS = [
  {
    q: 'How does The Composer calculate prices?',
    a: 'Every composition is validated and priced on our server via POST /api/v1/compose/price. Client displays are always verified against canonical database records before checkout.',
  },
  {
    q: 'Are plant-based milks and nut-free options available?',
    a: 'Yes — Barista Oat, Roasted Almond, and Velvet Coconut are available on every milk-based pour, and all allergens are dynamically aggregated and shown in real time.',
  },
  {
    q: 'What happens if an ingredient sells out while I am building a drink?',
    a: 'Our staff dashboard broadcasts instant Socket.IO availability events so sold-out options are greyed out live without requiring a page reload.',
  },
  {
    q: 'Can I turn off animations or enable subtle audio cues?',
    a: 'Yes — toggle "Instant" inside The Composer or "Skip Animations" in the Styleguide (we also honor prefers-reduced-motion automatically). Sound cues are muted by default and can be toggled in the header.',
  },
];

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Questions & Craft</p>
      <h1 className="mt-2 font-serif text-5xl font-light italic text-ink">
        Frequently Asked Questions
      </h1>

      <div className="mt-8 space-y-3">
        {FAQS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div
              key={item.q}
              className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] px-6 py-5"
            >
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenIdx(open ? null : idx)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="font-serif text-2xl text-ink">{item.q}</span>
                <span className="ml-4 text-sm text-muted">{open ? '−' : '+'}</span>
              </button>
              {open && <p className="mt-3 text-xs leading-relaxed text-muted">{item.a}</p>}
            </div>
          );
        })}
      </div>
    </main>
  );
}
