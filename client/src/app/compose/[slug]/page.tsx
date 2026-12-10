'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { ComposerExperience } from '@/components/composer/ComposerExperience';
import { MagneticButton } from '@/components/ui/Primitives';
import { apiFetch, getApiBase } from '@/lib/api';
import type { MenuItem } from '@/types/cremora';

function ComposeSlugInner() {
  const params = useParams();
  const slug = String(params?.slug ?? 'the-tiramisu-pour');

  const { data: item, isLoading, error, refetch } = useQuery({
    queryKey: ['menu-item', slug],
    queryFn: () => apiFetch<MenuItem>(`/menu/${slug}`),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="h-16 w-12 animate-pulse rounded-b-2xl border border-ink/20 bg-cream/60" />
        <p className="font-serif text-2xl italic text-muted">Preparing your vessel…</p>
        <p className="text-[11px] text-muted">
          If the backend is waking from sleep, this can take a few seconds.
        </p>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
        <p className="font-serif text-4xl italic text-ink">Unable to load vessel.</p>
        <p className="mt-2 max-w-md text-xs text-muted">
          Could not reach the Cremora API at <code>{getApiBase()}</code> for &ldquo;{slug}&rdquo;.
          Verify <code>NEXT_PUBLIC_API_URL</code> on Vercel and <code>CORS_ORIGIN</code> on Render.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <MagneticButton onClick={() => void refetch()}>Retry Connection</MagneticButton>
          <Link href="/menu">
            <MagneticButton variant="secondary">Return to Menu</MagneticButton>
          </Link>
        </div>
      </div>
    );
  }

  return <ComposerExperience initialItem={item} />;
}

export default function ComposeSlugPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center font-serif text-2xl italic text-muted">
          Loading The Composer…
        </div>
      }
    >
      <ComposeSlugInner />
    </Suspense>
  );
}
