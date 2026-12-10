export type VesselType = 'tall-glass' | 'mug' | 'cup-and-saucer' | 'plate' | 'box' | 'bowl';

export type MenuCategory =
  | 'signature-iced'
  | 'hot-coffee'
  | 'matcha-tea'
  | 'bakery'
  | 'savoury'
  | 'pizzas'
  | 'desserts';

export type LayerKind =
  | 'liquid'
  | 'solid'
  | 'foam'
  | 'topping'
  | 'filling'
  | 'bread'
  | 'garnish';

export type ActionType =
  | 'pour'
  | 'drop'
  | 'sprinkle'
  | 'sift'
  | 'pipe'
  | 'spread'
  | 'slice'
  | 'stack'
  | 'drizzle'
  | 'squeeze'
  | 'torch';

export type ActionSource =
  | 'milk-jug'
  | 'shot-glass'
  | 'pitcher'
  | 'syrup-bottle'
  | 'cream-whipper'
  | 'shaker'
  | 'spoon'
  | 'piping-bag'
  | 'knife'
  | 'tongs'
  | 'hand';

export interface LayerDef {
  kind: LayerKind;
  colors: string[];
  heightPct: number;
  blend: 'normal' | 'multiply' | 'screen' | 'overlay' | 'soft-light';
  swirl: number;
  opacity: number;
  imageUrl?: string;
  annotationLabel?: string;
  annotationDetail?: string;
}

export interface ActionDef {
  type: ActionType;
  source: ActionSource;
  durationMs: number;
  easing: string;
  particleCount: number;
  streamWidth: number;
}

export interface OptionDef {
  id: string;
  label: string;
  detail?: string;
  priceDelta: number;
  calories: number;
  allergens: string[];
  available: boolean;
  swatchColor: string;
  isDefault?: boolean;
  incompatibleWith?: string[];
  layer: LayerDef;
  action: ActionDef;
}

export interface StepDef {
  id: string;
  order: number;
  title: string;
  ghostWord: string;
  selection: 'single' | 'multi' | 'none';
  required: boolean;
  min: number;
  max: number;
  options: OptionDef[];
}

export interface SizeDef {
  id: string;
  label: string;
  volumeLabel: string;
  priceDelta: number;
  calorieMultiplier: number;
}

export interface MenuItem {
  id: string;
  slug: string;
  name: string;
  category: MenuCategory;
  description: string;
  basePrice: number;
  image: string;
  vessel: VesselType;
  ghostWord: string;
  finalGhostWord: string;
  isHot: boolean;
  latteArt?: 'none' | 'heart' | 'rosetta';
  sizes: SizeDef[];
  steps: StepDef[];
  isAvailable: boolean;
  isFeatured: boolean;
  tags: string[];
  baseCalories: number;
  allergens: string[];
  sortOrder: number;
}

export interface PriceBreakdownLine {
  stepId: string;
  stepTitle: string;
  optionId: string;
  label: string;
  detail?: string;
  priceDelta: number;
  calories: number;
}

export interface CompositionQuote {
  menuItemSlug: string;
  name: string;
  vessel: VesselType;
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
  breakdown: PriceBreakdownLine[];
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: 'customer' | 'staff' | 'admin';
  defaultAddress: string;
  createdAt: string;
}

export type OrderStatus = 'New' | 'Brewing' | 'Ready' | 'Completed' | 'Cancelled';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customer: { name: string; email: string; phone: string };
  fulfillmentType: 'pickup' | 'dine-in' | 'delivery';
  timeSlot: string;
  tableNumber?: string;
  deliveryAddress?: string;
  items: {
    menuItemSlug: string;
    name: string;
    vessel: VesselType;
    sizeId: string;
    sizeLabel: string;
    selections: Record<string, string[]>;
    selectedOptionLabels: {
      stepId: string;
      stepTitle: string;
      optionId: string;
      label: string;
      priceDelta: number;
    }[];
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    calories: number;
    allergens: string[];
  }[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  currency: string;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: string; note?: string }[];
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedCreation {
  id: string;
  name: string;
  menuItemSlug: string;
  sizeId: string;
  selections: Record<string, string[]>;
  isUsual: boolean;
  createdAt: string;
}

export interface Reservation {
  id: string;
  reservationCode: string;
  name: string;
  email: string;
  phone: string;
  partySize: number;
  dateTime: string;
  seatingPreference: 'window' | 'courtyard' | 'bar' | 'quiet';
  notes?: string;
  status: 'confirmed' | 'seated' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface Review {
  id: string;
  userName: string;
  menuItemSlug: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderAmount: number;
  maxDiscount?: number;
  usageLimit?: number;
  usedCount: number;
  isActive: boolean;
}
