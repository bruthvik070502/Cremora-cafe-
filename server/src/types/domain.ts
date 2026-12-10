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

export interface MenuItemRecord {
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

export type OrderStatus = 'New' | 'Brewing' | 'Ready' | 'Completed' | 'Cancelled';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type FulfillmentType = 'pickup' | 'dine-in' | 'delivery';

export interface RefreshTokenEntry {
  tokenHash: string;
  family: string;
  expiresAt: Date;
  revokedAt?: Date;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  phone?: string;
  passwordHash: string;
  role: 'customer' | 'staff' | 'admin';
  refreshTokens: RefreshTokenEntry[];
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  defaultAddress?: string;
  createdAt: Date;
}

export interface CouponRecord {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderAmount: number;
  maxDiscount?: number;
  usageLimit?: number;
  usedCount: number;
  startsAt?: Date;
  expiresAt?: Date;
  isActive: boolean;
}

export interface OrderItemSnapshot {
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
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  idempotencyKey?: string;
  userId?: string;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
  fulfillmentType: FulfillmentType;
  timeSlot: string;
  tableNumber?: string;
  deliveryAddress?: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxAmount: number;
  tipAmount: number;
  grandTotal: number;
  currency: string;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: Date; note?: string }[];
  paymentStatus: PaymentStatus;
  paymentProvider: string;
  paymentIntentId?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SavedCreationRecord {
  id: string;
  userId: string;
  name: string;
  menuItemSlug: string;
  sizeId: string;
  selections: Record<string, string[]>;
  isUsual: boolean;
  createdAt: Date;
}

export interface ReservationRecord {
  id: string;
  reservationCode: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  partySize: number;
  dateTime: string;
  seatingPreference: 'window' | 'courtyard' | 'bar' | 'quiet';
  notes?: string;
  status: 'confirmed' | 'seated' | 'completed' | 'cancelled';
  createdAt: Date;
}

export interface ReviewRecord {
  id: string;
  userId?: string;
  userName: string;
  menuItemSlug: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: Date;
}

export interface WebhookEventRecord {
  id: string;
  provider: string;
  eventId: string;
  eventType: string;
  processedAt: Date;
}
