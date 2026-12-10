import type { MenuCategory, MenuItem } from '@/types/cremora';

export function formatMoney(minorUnits: number): string {
  const rupees = minorUnits / 100;
  const formatted = Number.isInteger(rupees) ? rupees.toString() : rupees.toFixed(2);
  return `₹${formatted}`;
}

export function formatDelta(minorUnits: number): string {
  if (minorUnits === 0) return 'Included';
  const sign = minorUnits > 0 ? '+' : '-';
  return `${sign}${formatMoney(Math.abs(minorUnits))}`;
}

export const CATEGORY_LABELS: Record<MenuCategory, string> = {
  'signature-iced': 'Signature & Iced',
  'hot-coffee': 'Hot Specialty',
  'matcha-tea': 'Matcha, Tea & Cacao',
  bakery: 'Croissants & Bakery',
  savoury: 'Sandwiches & Savoury',
  pizzas: 'Sourdough Pizzas',
  desserts: 'Breakfast & Desserts',
};

export function buildDefaultSelections(item: MenuItem): Record<string, string[]> {
  const selections: Record<string, string[]> = {};
  for (const step of item.steps) {
    const defaults = step.options
      .filter((o) => o.isDefault && o.available)
      .map((o) => o.id);
    if (defaults.length > 0) {
      selections[step.id] = step.selection === 'single' ? [defaults[0]!] : defaults.slice(0, step.max);
    } else if (step.required) {
      const firstAvail = step.options.find((o) => o.available);
      if (firstAvail) {
        selections[step.id] = [firstAvail.id];
      }
    } else {
      selections[step.id] = [];
    }
  }
  return selections;
}

export function estimateClientPrice(
  item: MenuItem,
  sizeId: string,
  selections: Record<string, string[]>,
): number {
  const size = item.sizes.find((s) => s.id === sizeId) ?? item.sizes[0];
  let total = item.basePrice + (size?.priceDelta ?? 0);
  for (const step of item.steps) {
    const chosen = selections[step.id] ?? [];
    for (const id of chosen) {
      const opt = step.options.find((o) => o.id === id);
      if (opt) total += opt.priceDelta;
    }
  }
  return Math.max(0, total);
}
