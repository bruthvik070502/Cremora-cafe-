import { describe, expect, it } from 'vitest';
import { SEED_MENU_ITEMS } from '../seed/menuSeedData.js';
import type { CouponRecord, MenuItemRecord } from '../types/domain.js';
import { priceComposition } from './pricingService.js';

function getTiramisuItem(): MenuItemRecord {
  const found = SEED_MENU_ITEMS.find((i) => i.slug === 'the-tiramisu-pour');
  if (!found) throw new Error('Tiramisu seed missing');
  return { ...structuredClone(found), id: 'menu-1' };
}

const GOLDEN_SELECTIONS: Record<string, string[]> = {
  ice: ['ice-standard'],
  milk: ['milk-oat'],
  pistachio: ['pistachio-sicilian'],
  espresso: ['espresso-double'],
  'tiramisu-cream': ['cream-mascarpone'],
  'cocoa-dust': ['cocoa-dutch'],
  crunch: ['crunch-pistachio'],
};

const PERCENT_COUPON: CouponRecord = {
  id: 'c1',
  code: 'WELCOME10',
  type: 'percent',
  value: 10,
  minOrderAmount: 20000,
  maxDiscount: 10000,
  usageLimit: 100,
  usedCount: 5,
  isActive: true,
};

const FIXED_COUPON: CouponRecord = {
  id: 'c2',
  code: 'POUR50',
  type: 'fixed',
  value: 5000,
  minOrderAmount: 30000,
  usageLimit: 50,
  usedCount: 1,
  isActive: true,
};

describe('pricingService — comprehensive server-side pricing engine (28 cases)', () => {
  it('1. prices The Tiramisu Pour golden path accurately', () => {
    const item = getTiramisuItem();
    const res = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: GOLDEN_SELECTIONS,
      quantity: 1,
    });
    // 28000 + 0 + 3000 + 5000 + 0 + 4000 + 1500 + 3500 = 45000
    expect(res.unitPrice).toBe(45000);
    expect(res.subtotal).toBe(45000);
    expect(res.taxAmount).toBe(2250);
    expect(res.grandTotal).toBe(47250);
    expect(res.breakdown).toHaveLength(7);
  });

  it('2. adds large size delta and scales calories by multiplier', () => {
    const item = getTiramisuItem();
    const regular = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: GOLDEN_SELECTIONS,
      quantity: 1,
    });
    const large = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'large',
      selections: GOLDEN_SELECTIONS,
      quantity: 1,
    });
    expect(large.unitPrice).toBe(regular.unitPrice + 5000);
    expect(large.calories).toBe(Math.round(regular.calories * 1.3));
  });

  it('3. multiplies subtotal accurately for quantity > 1', () => {
    const item = getTiramisuItem();
    const res = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: GOLDEN_SELECTIONS,
      quantity: 3,
    });
    expect(res.subtotal).toBe(45000 * 3);
    expect(res.taxAmount).toBe(Math.round(45000 * 3 * 0.05));
  });

  it('4. allows omitting optional steps (cocoa-dust and crunch)', () => {
    const item = getTiramisuItem();
    const { 'cocoa-dust': _c, crunch: _cr, ...requiredOnly } = GOLDEN_SELECTIONS;
    const res = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: requiredOnly,
      quantity: 1,
    });
    expect(res.unitPrice).toBe(40000);
    expect(res.breakdown).toHaveLength(5);
  });

  it('5. supports multi-select up to max on crunch step', () => {
    const item = getTiramisuItem();
    const res = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: {
        ...GOLDEN_SELECTIONS,
        crunch: ['crunch-pistachio', 'crunch-cacao-nibs'],
      },
      quantity: 1,
    });
    expect(res.unitPrice).toBe(47500);
  });

  it('6. handles negative priceDelta option (single espresso -₹20)', () => {
    const item = getTiramisuItem();
    const res = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: { ...GOLDEN_SELECTIONS, espresso: ['espresso-single'] },
      quantity: 1,
    });
    expect(res.unitPrice).toBe(43000);
  });

  it('7. clamps unitPrice to >= 0 even if discounts/negative deltas exceed basePrice', () => {
    const item = getTiramisuItem();
    item.basePrice = 1000;
    const res = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: {
        ice: ['ice-standard'],
        milk: ['milk-whole'],
        pistachio: ['pistachio-roasted-light'],
        espresso: ['espresso-single'],
        'tiramisu-cream': ['cream-mascarpone'],
      },
      quantity: 1,
    });
    expect(res.unitPrice).toBeGreaterThanOrEqual(0);
  });

  it('8. deduplicates and sorts allergens across base item and options', () => {
    const item = getTiramisuItem();
    const res = priceComposition(item, {
      menuItemSlug: item.slug,
      sizeId: 'regular',
      selections: GOLDEN_SELECTIONS,
      quantity: 1,
    });
    expect(res.allergens).toEqual(['dairy', 'gluten', 'tree-nuts']);
  });

  it('9. rejects null/unknown menu item', () => {
    expect(() =>
      priceComposition(null, {
        menuItemSlug: 'ghost-drink',
        sizeId: 'regular',
        selections: {},
        quantity: 1,
      }),
    ).toThrow(/not found/i);
  });

  it('10. rejects sold-out menu item (isAvailable=false)', () => {
    const item = getTiramisuItem();
    item.isAvailable = false;
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 1,
      }),
    ).toThrow(/sold out/i);
  });

  it('11. rejects invalid sizeId', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'mega-bucket',
        selections: GOLDEN_SELECTIONS,
        quantity: 1,
      }),
    ).toThrow(/not valid/i);
  });

  it('12. rejects zero quantity', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 0,
      }),
    ).toThrow(/Quantity/i);
  });

  it('13. rejects quantity above 20', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 21,
      }),
    ).toThrow(/Quantity/i);
  });

  it('14. rejects non-integer quantity', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 1.5,
      }),
    ).toThrow(/Quantity/i);
  });

  it('15. rejects unknown stepId', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: { ...GOLDEN_SELECTIONS, fakeStep: ['x'] },
        quantity: 1,
      }),
    ).toThrow(/does not exist/i);
  });

  it('16. rejects unknown optionId inside a valid step', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: { ...GOLDEN_SELECTIONS, milk: ['milk-unicorn'] },
        quantity: 1,
      }),
    ).toThrow(/not valid/i);
  });

  it('17. rejects missing required step', () => {
    const item = getTiramisuItem();
    const { espresso: _e, ...missingEspresso } = GOLDEN_SELECTIONS;
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: missingEspresso,
        quantity: 1,
      }),
    ).toThrow(/requires at least 1/i);
  });

  it('18. rejects multiple options on single-select step', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: { ...GOLDEN_SELECTIONS, milk: ['milk-oat', 'milk-whole'] },
        quantity: 1,
      }),
    ).toThrow(/only one selection/i);
  });

  it('19. rejects duplicate optionId inside multi-select step', () => {
    const item = getTiramisuItem();
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: { ...GOLDEN_SELECTIONS, crunch: ['crunch-pistachio', 'crunch-pistachio'] },
        quantity: 1,
      }),
    ).toThrow(/Duplicate option/i);
  });

  it('20. rejects exceeding step.max on multi-select step', () => {
    const item = getTiramisuItem();
    item.steps.find((s) => s.id === 'crunch')!.max = 1;
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: { ...GOLDEN_SELECTIONS, crunch: ['crunch-pistachio', 'crunch-cacao-nibs'] },
        quantity: 1,
      }),
    ).toThrow(/at most 1/i);
  });

  it('21. rejects sold-out option (available=false)', () => {
    const item = getTiramisuItem();
    const milkStep = item.steps.find((s) => s.id === 'milk')!;
    milkStep.options.find((o) => o.id === 'milk-oat')!.available = false;
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 1,
      }),
    ).toThrow(/sold out/i);
  });

  it('22. rejects incompatible cross-step options', () => {
    const item = getTiramisuItem();
    const milkStep = item.steps.find((s) => s.id === 'milk')!;
    milkStep.options.find((o) => o.id === 'milk-oat')!.incompatibleWith = ['cream-mascarpone'];
    expect(() =>
      priceComposition(item, {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 1,
      }),
    ).toThrow(/cannot be combined/i);
  });

  it('23. applies percentage coupon accurately and recomputes tax post-discount', () => {
    const item = getTiramisuItem();
    const res = priceComposition(
      item,
      {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 1,
        couponCode: 'WELCOME10',
      },
      PERCENT_COUPON,
    );
    expect(res.discountAmount).toBe(4500);
    expect(res.taxAmount).toBe(Math.round((45000 - 4500) * 0.05));
    expect(res.grandTotal).toBe(45000 - 4500 + res.taxAmount);
  });

  it('24. caps percentage coupon at maxDiscount', () => {
    const item = getTiramisuItem();
    const res = priceComposition(
      item,
      {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 4, // subtotal = 180000 -> 10% = 18000 -> capped at 10000
        couponCode: 'WELCOME10',
      },
      PERCENT_COUPON,
    );
    expect(res.discountAmount).toBe(10000);
  });

  it('25. applies fixed coupon accurately', () => {
    const item = getTiramisuItem();
    const res = priceComposition(
      item,
      {
        menuItemSlug: item.slug,
        sizeId: 'regular',
        selections: GOLDEN_SELECTIONS,
        quantity: 1,
        couponCode: 'POUR50',
      },
      FIXED_COUPON,
    );
    expect(res.discountAmount).toBe(5000);
  });

  it('26. rejects coupon when subtotal is below minOrderAmount', () => {
    const item = getTiramisuItem();
    const highMinCoupon = { ...FIXED_COUPON, minOrderAmount: 90000 };
    expect(() =>
      priceComposition(
        item,
        {
          menuItemSlug: item.slug,
          sizeId: 'regular',
          selections: GOLDEN_SELECTIONS,
          quantity: 1,
          couponCode: 'POUR50',
        },
        highMinCoupon,
      ),
    ).toThrow(/Minimum order/i);
  });

  it('27. rejects expired or inactive coupon', () => {
    const item = getTiramisuItem();
    const expiredCoupon: CouponRecord = {
      ...PERCENT_COUPON,
      expiresAt: new Date('2020-01-01T00:00:00Z'),
    };
    expect(() =>
      priceComposition(
        item,
        {
          menuItemSlug: item.slug,
          sizeId: 'regular',
          selections: GOLDEN_SELECTIONS,
          quantity: 1,
          couponCode: 'WELCOME10',
        },
        expiredCoupon,
      ),
    ).toThrow(/expired/i);
  });

  it('28. rejects exhausted coupon usageLimit', () => {
    const item = getTiramisuItem();
    const exhausted: CouponRecord = { ...PERCENT_COUPON, usageLimit: 5, usedCount: 5 };
    expect(() =>
      priceComposition(
        item,
        {
          menuItemSlug: item.slug,
          sizeId: 'regular',
          selections: GOLDEN_SELECTIONS,
          quantity: 1,
          couponCode: 'WELCOME10',
        },
        exhausted,
      ),
    ).toThrow(/limit reached/i);
  });
});
