'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { TiltCard } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import { CATEGORY_LABELS } from '@/lib/format';
import type { MenuItem } from '@/types/cremora';

export default function GalleryPage() {
  const { data: items = [] } = useQuery({
    queryKey: ['gallery-items'],
    queryFn: () => apiFetch<MenuItem[]>('/menu'),
  });

  return (
    <main className="mx-auto max-w-7xl px-6 py-14">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted">Editorial Archive</p>
      <h1 className="mt-2 font-serif text-5xl font-light italic text-ink">The Cafe Gallery</h1>
      <p className="mt-3 max-w-xl text-xs text-muted">
        Every drink, French croissant, artisan sandwich, and dessert crafted at Cremora. Click any
        creation to open it in The Composer.
      </p>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <Link key={item.slug} href={`/compose/${item.slug}`}>
            <TiltCard className="overflow-hidden text-center">
              <div className="aspect-[4/3] w-full overflow-hidden bg-bg-2">
                <img
                  src={item.image || '/images/tiramisu-5-cream.jpg'}
                  alt={item.name}
                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                />
              </div>
              <div className="p-4">
                <p className="font-serif text-xl text-ink">{item.name}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-muted">
                  {CATEGORY_LABELS[item.category]}
                </p>
              </div>
            </TiltCard>
          </Link>
        ))}
      </div>
    </main>
  );
}
