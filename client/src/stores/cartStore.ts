'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { VesselType } from '@/types/cremora';

export interface CartItem {
  id: string;
  menuItemSlug: string;
  name: string;
  vessel: VesselType;
  sizeId: string;
  sizeLabel: string;
  selections: Record<string, string[]>;
  summaryLabels: string[];
  unitPrice: number;
  quantity: number;
  accentColor: string;
}

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'id'>) => void;
  updateQty: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item) =>
        set((state) => {
          const signature = JSON.stringify({
            slug: item.menuItemSlug,
            size: item.sizeId,
            sel: item.selections,
          });
          const existing = state.items.find(
            (i) =>
              JSON.stringify({ slug: i.menuItemSlug, size: i.sizeId, sel: i.selections }) ===
              signature,
          );
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === existing.id
                  ? { ...i, quantity: Math.min(20, i.quantity + item.quantity) }
                  : i,
              ),
            };
          }
          return {
            items: [
              {
                ...item,
                id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              },
              ...state.items,
            ],
          };
        }),
      updateQty: (id, delta) =>
        set((state) => ({
          items: state.items
            .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
            .filter((i) => i.quantity > 0),
        })),
      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
        })),
      clearCart: () => set({ items: [] }),
    }),
    { name: 'cremora-cart-v1' },
  ),
);
