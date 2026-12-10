import { badRequest, conflict, notFound } from '../lib/errors.js';
import type { CouponRecord, MenuItemRecord, OptionDef } from '../types/domain.js';

export interface CompositionInput {
  menuItemSlug: string;
  sizeId: string;
  selections: Record<string, string[]>;
  quantity: number;
  couponCode?: string;
}

export interface PricedOptionLine {
  stepId: string;
  stepTitle: string;
  optionId: string;
  label: string;
  detail?: string;
  priceDelta: number;
  calories: number;
}

export interface CompositionPriceResult {
  menuItemSlug: string;
  name: string;
  vessel: MenuItemRecord['vessel'];
  sizeId: string;
  sizeLabel: string;
  quantity: number;
  basePrice: number;
  sizePriceDelta: number;
  optionsPriceDelta: number;
  unitPrice: number;
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  currency: 'INR';
  calories: number;
  allergens: string[];
  breakdown: PricedOptionLine[];
}

export const CAFE_TAX_RATE = 0.05;

export function calculateCouponDiscount(
  coupon: CouponRecord,
  subtotal: number,
  now: Date = new Date(),
): number {
  if (!coupon.isActive) {
    throw badRequest('COUPON_INACTIVE', `Coupon ${coupon.code} is not active`);
  }
  if (coupon.startsAt && now < coupon.startsAt) {
    throw badRequest('COUPON_NOT_STARTED', `Coupon ${coupon.code} is not valid yet`);
  }
  if (coupon.expiresAt && now > coupon.expiresAt) {
    throw badRequest('COUPON_EXPIRED', `Coupon ${coupon.code} has expired`);
  }
  if (coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    throw badRequest('COUPON_EXHAUSTED', `Coupon ${coupon.code} usage limit reached`);
  }
  if (subtotal < coupon.minOrderAmount) {
    throw badRequest(
      'COUPON_MIN_NOT_MET',
      `Minimum order amount for ${coupon.code} is not met`,
    );
  }

  let rawDiscount =
    coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;

  if (coupon.maxDiscount !== undefined) {
    rawDiscount = Math.min(rawDiscount, coupon.maxDiscount);
  }

  return Math.max(0, Math.min(subtotal, rawDiscount));
}

export function priceComposition(
  item: MenuItemRecord | null,
  input: CompositionInput,
  coupon: CouponRecord | null = null,
  now: Date = new Date(),
): CompositionPriceResult {
  if (!item) {
    throw notFound(`Menu item "${input.menuItemSlug}" was not found`);
  }
  if (!item.isAvailable) {
    throw conflict('ITEM_UNAVAILABLE', `${item.name} is currently sold out`);
  }

  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) {
    throw badRequest('INVALID_QUANTITY', 'Quantity must be an integer between 1 and 20');
  }

  const size = item.sizes.find((s) => s.id === input.sizeId);
  if (!size) {
    throw badRequest('INVALID_SIZE', `Size "${input.sizeId}" is not valid for ${item.name}`);
  }

  const stepMap = new Map(item.steps.map((s) => [s.id, s]));
  for (const submittedStepId of Object.keys(input.selections)) {
    if (!stepMap.has(submittedStepId)) {
      throw badRequest(
        'UNKNOWN_STEP',
        `Step "${submittedStepId}" does not exist on ${item.name}`,
      );
    }
  }

  const selectedOptionRecords: { stepId: string; stepTitle: string; option: OptionDef }[] = [];
  const allSelectedIds = new Set<string>();

  for (const step of item.steps) {
    const chosenIds = input.selections[step.id] ?? [];
    const uniqueIds = new Set(chosenIds);
    if (uniqueIds.size !== chosenIds.length) {
      throw badRequest('DUPLICATE_OPTION', `Duplicate option submitted in step "${step.title}"`);
    }

    if (step.selection === 'none' && chosenIds.length > 0) {
      throw badRequest('STEP_NO_SELECT', `Step "${step.title}" does not accept options`);
    }
    if (step.selection === 'single' && chosenIds.length > 1) {
      throw badRequest(
        'STEP_SINGLE_SELECT',
        `Step "${step.title}" allows only one selection`,
      );
    }

    const effectiveMin = step.required ? Math.max(1, step.min) : step.min;
    if (chosenIds.length < effectiveMin) {
      throw badRequest(
        'STEP_MIN_NOT_MET',
        `Step "${step.title}" requires at least ${effectiveMin} selection(s)`,
      );
    }
    if (chosenIds.length > step.max) {
      throw badRequest(
        'STEP_MAX_EXCEEDED',
        `Step "${step.title}" allows at most ${step.max} selection(s)`,
      );
    }

    const optionMap = new Map(step.options.map((o) => [o.id, o]));
    for (const optionId of chosenIds) {
      const opt = optionMap.get(optionId);
      if (!opt) {
        throw badRequest(
          'UNKNOWN_OPTION',
          `Option "${optionId}" is not valid for step "${step.title}"`,
        );
      }
      if (!opt.available) {
        throw conflict(
          'OPTION_UNAVAILABLE',
          `"${opt.label}" is currently sold out`,
          { stepId: step.id, optionId: opt.id },
        );
      }
      selectedOptionRecords.push({ stepId: step.id, stepTitle: step.title, option: opt });
      allSelectedIds.add(opt.id);
    }
  }

  // Pairwise incompatibility validation across all selected options
  for (const { option } of selectedOptionRecords) {
    for (const conflictId of option.incompatibleWith ?? []) {
      if (allSelectedIds.has(conflictId)) {
        throw badRequest(
          'INCOMPATIBLE_OPTIONS',
          `"${option.label}" cannot be combined with "${conflictId}"`,
        );
      }
    }
  }

  const optionsPriceDelta = selectedOptionRecords.reduce(
    (sum, entry) => sum + entry.option.priceDelta,
    0,
  );
  const unitPrice = Math.max(0, item.basePrice + size.priceDelta + optionsPriceDelta);
  const subtotal = unitPrice * input.quantity;

  let discountAmount = 0;
  let appliedCouponCode: string | undefined;
  if (input.couponCode) {
    if (!coupon) {
      throw badRequest('COUPON_NOT_FOUND', `Coupon "${input.couponCode}" does not exist`);
    }
    discountAmount = calculateCouponDiscount(coupon, subtotal, now);
    appliedCouponCode = coupon.code;
  }

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round(taxableAmount * CAFE_TAX_RATE);
  const grandTotal = taxableAmount + taxAmount;

  const optionCalories = selectedOptionRecords.reduce(
    (sum, entry) => sum + entry.option.calories,
    0,
  );
  const calories = Math.round((item.baseCalories + optionCalories) * size.calorieMultiplier);

  const allergenSet = new Set<string>(item.allergens);
  for (const { option } of selectedOptionRecords) {
    for (const allergen of option.allergens) {
      allergenSet.add(allergen);
    }
  }

  const breakdown: PricedOptionLine[] = selectedOptionRecords.map((entry) => ({
    stepId: entry.stepId,
    stepTitle: entry.stepTitle,
    optionId: entry.option.id,
    label: entry.option.label,
    detail: entry.option.detail,
    priceDelta: entry.option.priceDelta,
    calories: entry.option.calories,
  }));

  return {
    menuItemSlug: item.slug,
    name: item.name,
    vessel: item.vessel,
    sizeId: size.id,
    sizeLabel: size.label,
    quantity: input.quantity,
    basePrice: item.basePrice,
    sizePriceDelta: size.priceDelta,
    optionsPriceDelta,
    unitPrice,
    subtotal,
    discountAmount,
    couponCode: appliedCouponCode,
    taxRate: CAFE_TAX_RATE,
    taxAmount,
    grandTotal,
    currency: 'INR',
    calories,
    allergens: Array.from(allergenSet).sort(),
    breakdown,
  };
}
