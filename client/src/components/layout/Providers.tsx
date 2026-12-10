'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Lenis from 'lenis';
import React, { useEffect, useState } from 'react';
import { useUIStore } from '@/stores/uiStore';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 3,
            retryDelay: (attempt) => Math.min(4000, 1000 * (attempt + 1)),
          },
        },
      }),
  );

  const skipAnimations = useUIStore((s) => s.skipAnimations);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || skipAnimations) return;

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });

    let rafId = 0;
    const raf = (time: number) => {
      if (!document.hidden) {
        lenis.raf(time);
      }
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [skipAnimations]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
