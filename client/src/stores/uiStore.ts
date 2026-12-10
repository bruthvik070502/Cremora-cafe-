'use client';

import { create } from 'zustand';
import { soundEngine } from '@/lib/sound';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'default' | 'success' | 'warning';
}

export interface FlyToCartBurst {
  id: number;
  x: number;
  y: number;
  color: string;
}

interface UIState {
  theme: 'day' | 'evening';
  soundEnabled: boolean;
  skipAnimations: boolean;
  cursorLabel: string;
  cursorVariant: 'default' | 'pointer' | 'text';
  cartOpen: boolean;
  toasts: ToastMessage[];
  flyBursts: FlyToCartBurst[];
  setTheme: (theme: 'day' | 'evening') => void;
  toggleTheme: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSkipAnimations: (skip: boolean) => void;
  setCursor: (variant: 'default' | 'pointer' | 'text', label?: string) => void;
  setCartOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  triggerFlyToCart: (x: number, y: number, color?: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  theme: 'day',
  soundEnabled: false,
  skipAnimations: false,
  cursorLabel: '',
  cursorVariant: 'default',
  cartOpen: false,
  toasts: [],
  flyBursts: [],
  setTheme: (theme) => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme === 'evening' ? 'evening' : '';
    }
    set({ theme });
  },
  toggleTheme: () =>
    set((s) => {
      const next = s.theme === 'day' ? 'evening' : 'day';
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.theme = next === 'evening' ? 'evening' : '';
      }
      return { theme: next };
    }),
  setSoundEnabled: (enabled) => {
    soundEngine.setEnabled(enabled);
    set({ soundEnabled: enabled });
  },
  setSkipAnimations: (skip) => set({ skipAnimations: skip }),
  setCursor: (variant, label = '') => set({ cursorVariant: variant, cursorLabel: label }),
  setCartOpen: (open) => set({ cartOpen: open }),
  pushToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    }
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  triggerFlyToCart: (x, y, color = '#8FA84B') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    set((s) => ({ flyBursts: [...s.flyBursts, { id, x, y, color }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((s) => ({ flyBursts: s.flyBursts.filter((b) => b.id !== id) }));
      }, 850);
    }
  },
}));
