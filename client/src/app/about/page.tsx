import Link from 'next/link';
import { MagneticButton } from '@/components/ui/Primitives';

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-12 px-6 py-16">
      <section>
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Our Philosophy</p>
        <h1 className="mt-2 font-serif text-5xl font-light italic text-ink sm:text-6xl">
          Slow craft, transparent layers.
        </h1>
        <p className="mt-5 text-sm leading-relaxed text-muted">
          Cremora began with a quiet obsession: specialty coffee and pastry deserve the same visual
          clarity as architecture. Every espresso pull is dialed to 9 bars on single-origin washed
          lots, every pistachio praline is stone-ground in small batches from Sicilian Bronte nuts,
          and every croissant laminates for 72 hours with French cultured butter.
        </p>
      </section>

      <section className="grid gap-6 sm:grid-cols-3">
        {[
          { kpi: '72 hrs', label: 'Cold-fermented viennoiserie lamination' },
          { kpi: '18 hrs', label: 'Slow-steeped Ethiopian cold extraction' },
          { kpi: '20', label: 'Data-driven customizable cafe creations' },
        ].map((stat) => (
          <div
            key={stat.kpi}
            className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 text-center"
          >
            <p className="font-serif text-4xl italic text-ink">{stat.kpi}</p>
            <p className="mt-2 text-xs text-muted">{stat.label}</p>
          </div>
        ))}
      </section>

      <div className="flex gap-3">
        <Link href="/compose/the-tiramisu-pour">
          <MagneticButton size="lg">Experience The Composer</MagneticButton>
        </Link>
        <Link href="/reservations">
          <MagneticButton variant="secondary" size="lg">
            Visit the Courtyard
          </MagneticButton>
        </Link>
      </div>
    </main>
  );
}
