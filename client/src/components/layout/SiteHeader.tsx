'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useCartStore } from '@/stores/cartStore';
import { useUIStore } from '@/stores/uiStore';
import type { UserProfile } from '@/types/cremora';

const NAV_LINKS = [
  { href: '/menu', label: 'Menu' },
  { href: '/compose/the-tiramisu-pour', label: 'The Composer' },
  { href: '/reservations', label: 'Reserve' },
  { href: '/about', label: 'Roastery' },
  { href: '/admin', label: 'Atelier Admin' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const items = useCartStore((s) => s.items);
  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);

  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const setSoundEnabled = useUIStore((s) => s.setSoundEnabled);
  const setCartOpen = useUIStore((s) => s.setCartOpen);

  useEffect(() => {
    apiFetch<{ user: UserProfile }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null));
  }, [pathname]);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--hairline)] bg-[var(--bg)]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
        <Link
          href="/"
          className="group inline-flex items-baseline gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pistachio"
        >
          <span className="font-serif text-2xl font-normal italic tracking-tight text-ink">
            Cremora
          </span>
          <span className="hidden text-[9px] uppercase tracking-[0.22em] text-muted sm:inline">
            Atelier
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => {
            const active =
              pathname === link.href ||
              (link.href !== '/' && pathname?.startsWith(link.href.split('/').slice(0, 2).join('/')));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-xs tracking-[0.06em] transition-colors ${
                  active ? 'font-medium text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? 'Mute sound cues' : 'Enable subtle sound cues'}
            aria-label={soundEnabled ? 'Mute sound cues' : 'Enable subtle sound cues'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] text-[11px] text-muted transition-colors hover:border-ink hover:text-ink"
          >
            {soundEnabled ? '♪' : '✕'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'day' ? 'Switch to Evening theme' : 'Switch to Daylight theme'}
            aria-label="Toggle day or evening theme"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] text-xs text-muted transition-colors hover:border-ink hover:text-ink"
          >
            {theme === 'day' ? '☾' : '☀'}
          </button>

          <Link
            href={user ? '/profile' : '/auth/login'}
            className="hidden rounded-full border border-[var(--hairline)] px-3.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-[var(--btn-bg)] hover:text-[var(--btn-text)] sm:inline-flex"
          >
            {user ? user.name.split(' ')[0] : 'Sign in'}
          </Link>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setCartOpen(true)}
            aria-label={`Open order bag (${totalCount} items)`}
            className="relative inline-flex items-center gap-2 rounded-full border border-[var(--btn-border)] bg-[var(--btn-bg)] px-4 py-1.5 text-[11px] font-medium tracking-wide text-[var(--btn-text)] transition-colors hover:bg-[var(--btn-hover)]"
          >
            <span>Bag</span>
            <motion.span
              key={totalCount}
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FAF6F0] px-1 tabular-nums text-[10px] font-semibold text-[#1A1714]"
            >
              {totalCount}
            </motion.span>
          </motion.button>

          <button
            type="button"
            aria-label="Toggle mobile menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] text-xs text-ink md:hidden"
          >
            {menuOpen ? '✕' : '≡'}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="border-t border-[var(--hairline)] bg-[var(--surface-strong)] px-6 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="text-sm font-medium text-ink"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href={user ? '/profile' : '/auth/login'}
              onClick={() => setMenuOpen(false)}
              className="text-sm text-muted"
            >
              {user ? `Profile (${user.name})` : 'Sign in / Register'}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
