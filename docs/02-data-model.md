# 02 — Data Model & 20-Item Menu Blueprint

## 1. Core Data-Driven Composer Schema (`MenuItem`)

One generic document structure drives **all 20 cafe items** — hot drinks, iced signature pours, matcha/tea, bakery/croissants, savoury sandwiches, and desserts. Adding a new item in the Admin Dashboard automatically enables full Composer visualization and server pricing with zero code changes.

```ts
export type VesselType =
  | 'tall-glass'
  | 'mug'
  | 'cup-and-saucer'
  | 'plate'
  | 'box'
  | 'bowl';

export type MenuCategory =
  | 'signature-iced'
  | 'hot-coffee'
  | 'matcha-tea'
  | 'bakery'
  | 'savoury'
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
  colors: string[];          // 1–3 hex stops for gradients / marbling ribbons
  heightPct: number;         // 0..100 contribution to vessel fill stack
  blend: 'normal' | 'multiply' | 'screen' | 'overlay' | 'soft-light';
  swirl: number;             // 0 = clean layer, 1 = full organic marble swirl
  opacity: number;           // 0..1
  imageUrl?: string;         // Optional photoreal PNG/WebP override for this layer
  annotationLabel?: string;  // Display label on leader line (defaults to Option.label)
  annotationDetail?: string; // e.g. "Oat · 120 ml"
}

export interface ActionDef {
  type: ActionType;
  source: ActionSource;
  durationMs: number;        // 350..1800 ms
  easing: string;            // GSAP ease name e.g. 'power2.inOut', 'back.out(1.4)'
  particleCount: number;     // Base particle count (scaled by hardwareConcurrency)
  streamWidth: number;       // SVG stream width in viewBox px (0 for non-pour actions)
}

export interface OptionDef {
  id: string;                // Stable slug within step e.g. 'milk-oat'
  label: string;             // e.g. 'Oat Milk'
  detail?: string;           // e.g. '120 ml · creamy'
  priceDelta: number;        // Integer minor units (e.g. 3000 = ₹30)
  calories: number;
  allergens: string[];       // e.g. ['dairy', 'tree-nuts', 'gluten', 'soy']
  available: boolean;        // Live toggleable by admin via Socket.IO
  swatchColor: string;       // Hex color shown in option chip swatch
  isDefault?: boolean;       // Pre-selected default for Quick Add / golden path
  incompatibleWith?: string[]; // Array of option IDs that cannot coexist
  layer: LayerDef;
  action: ActionDef;
}

export interface StepDef {
  id: string;                // e.g. 'step-ice', 'step-milk'
  order: number;             // 0-indexed display order
  title: string;             // e.g. 'Cold Milk'
  ghostWord: string;         // Displayed at 12vw behind vessel e.g. 'cold milk'
  selection: 'single' | 'multi' | 'none';
  required: boolean;
  min: number;               // Minimum selections required
  max: number;               // Maximum selections allowed
  options: OptionDef[];
}

export interface SizeDef {
  id: string;                // 'regular' | 'large' | 'single' | 'double'
  label: string;             // 'Regular (300 ml)'
  volumeLabel: string;       // '300 ml'
  priceDelta: number;        // Integer minor units
  calorieMultiplier: number; // e.g. 1.0, 1.35
}

export interface MenuItemDoc {
  _id: string;
  slug: string;              // Unique URL slug e.g. 'the-tiramisu-pour'
  name: string;
  category: MenuCategory;
  description: string;
  basePrice: number;         // Integer minor units
  image: string;             // Card preview URL or procedural fallback key
  vessel: VesselType;
  ghostWord: string;         // Initial/idle hero ghost word e.g. 'on ice'
  finalGhostWord: string;    // Finale ghost word e.g. 'enjoy'
  isHot: boolean;            // Enables ambient steam wisps + optional latte art
  latteArt?: 'none' | 'heart' | 'rosetta';
  sizes: SizeDef[];
  steps: StepDef[];
  isAvailable: boolean;
  isFeatured: boolean;
  tags: string[];            // e.g. ['signature', 'bestseller', 'vegan-option']
  baseCalories: number;
  allergens: string[];
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
```

---

## 2. Signature Golden Path — `"The Tiramisu Pour"` (`slug: "the-tiramisu-pour"`)

Exact 7-step composition matching the reference reel frame-for-frame:

| Step # | Step ID | Title | Ghost Word | Selection | Default Option | Action | Layer Visual Spec |
|---|---|---|---|---|---|---|---|
| 1 | `ice` | Ice | `on ice` | `single` (req) | Crystal Cubes (Standard) | `drop` / `tongs` | Translucent beveled cubes dropping one by one, bouncing & buoying with liquid |
| 2 | `milk` | Cold Milk | `cold milk` | `single` (req) | Chilled Oat Milk (`+₹30`) / Whole (`₹0`) / Almond (`+₹40`) | `pour` / `milk-jug` | Silky ivory liquid rising to 44% with soft wavy meniscus |
| 3 | `pistachio` | Pistachio | `pistachio` | `single` (req) | Sicilian Pistachio Cream (`+₹50`) / Roasted Pistachio Light | `pour` / `syrup-bottle` | `#8FA84B` / `#6E8733` ribbons with `swirl: 0.85` curling & marbling through milk |
| 4 | `espresso` | Espresso | `espresso` | `single` (req) | Double Ristretto (`₹0`) / Single (`-₹20`) / Decaf (`₹0`) | `pour` / `shot-glass` | `#3B2418` → `#8B5028` crema with `swirl: 0.45` marbling into upper milk band |
| 5 | `tiramisu-cream` | Tiramisu Cream | `tiramisu` | `single` (req) | Whipped Mascarpone Cap (`+₹40`) / Light Vanilla Cream | `pour` / `cream-whipper` | `#F7F1E6` thick rounded cloud dome rising cleanly above the glass rim |
| 6 | `cocoa-dust` | Cocoa Dust | `cocoa dust` | `single` (opt) | Dutch-Process Cocoa (`+₹15`) / Cinnamon Cocoa | `sift` / `shaker` | Soft drifting cocoa powder cloud settling into velvety `#462615` top coat |
| 7 | `crunch` | The Crunch | `the crunch` | `multi` (0..2) | Crushed Bronte Pistachio (`+₹35`), Dark Choc Shavings (`+₹25`) | `sprinkle` / `spoon` | Bouncing faceted green/toasted crunch particles settling across the crown |

- Finale state ghost word: **`enjoy`**
- Left annotation stack (top to bottom): `Pistachio crumble` → `Cocoa` → `Tiramisu cream` → `Espresso` → `Pistachio` → `Ice` → `Milk`.

---

## 3. Complete Curated 20-Item Customizable Menu

All 20 items are seeded in Phase 2 with authentic steps, sizes, allergens, calories, and tailored actions/vessels:

### Category 1: Signature & Iced Pours (5 items — `tall-glass`)
1. **The Tiramisu Pour** (`the-tiramisu-pour`) — Flagship 7-step pistachio-tiramisu iced espresso pour
2. **Iced Velvet Latte** (`iced-velvet-latte`) — Ice, milk, espresso shots, botanical syrups, cold foam, drizzle
3. **Iced Dark Mocha** (`iced-dark-mocha`) — Ice, ganache sauce, milk, espresso, whipped cream, chocolate shavings & drizzle
4. **Slow-Steeped Cold Brew** (`cold-brew`) — Ice, roast concentration, tonic/milk splash, citrus squeeze or salted foam
5. **Affogato al Caffè** (`affogato`) — Gelato scoop drop, hot espresso pour, biscuit crumble, dark cocoa dust

### Category 2: Hot Specialty Coffee (4 items — `mug` / `cup-and-saucer`)
6. **Artisan Cappuccino** (`cappuccino`) — Espresso shots, milk choice, microfoam density, latte art (heart), cocoa/cinnamon dust
7. **Silky Flat White** (`flat-white`) — Ristretto base, steamed milk, sweetener, rosetta latte art
8. **Velvet Caffè Latte** (`caffe-latte`) — Single/double espresso, milk choice, vanilla/hazelnut/caramel/rose syrup, latte art
9. **Spiced Café Mocha** (`spiced-mocha`) — Espresso, Belgian chocolate base, milk, whipped cream pipe, cocoa sift & marshmallow torch

### Category 3: Matcha, Tea & Craft Drinks (4 items — `tall-glass` / `mug`)
10. **Pistachio Ceremonial Matcha** (`pistachio-matcha`) — Ice, cold milk, pistachio swirl, whisked Uji matcha pour, cold foam, pistachio crumble
11. **Iced Uji Matcha Latte** (`iced-matcha`) — Ice, milk, ceremonial matcha grade, strawberry/vanilla/honey syrup, cream cap
12. **Bombay Masala Chai** (`masala-chai`) — Brew strength, milk choice, cardamom/ginger spice infusion, jaggery/sugar, cinnamon dust
13. **Belgian Hot Chocolate** (`belgian-hot-chocolate`) — Dark/milk cacao base, steamed milk, whipped cream pipe, torched marshmallows, cocoa dust

### Category 4: Artisanal Bakery & Croissants (3 items — `plate`)
14. **Almond Frangipane Croissant** (`almond-croissant`) — Warm/toasted, slice open, almond/pistachio/Nutella filling spread, powdered sugar sift, sliced almonds sprinkle
15. **Pain au Chocolat Atelier** (`pain-au-chocolat`) — Warm/toasted, slice & extra hazelnut spread, dark chocolate drizzle, sea salt sprinkle
16. **Warm Cinnamon Brioche Roll** (`cinnamon-roll`) — Warm/torched caramel glaze, cream cheese frosting pipe, crushed pistachio/pecan sprinkle

### Category 5: Savoury Cafe Plates (2 items — `plate`)
17. **Atelier Croissant Sandwich** (`croissant-sandwich`) — Slice butter croissant, herb cream cheese/pesto spread, stack protein (smoked turkey / roasted halloumi / avocado), aged cheddar, arugula & heirloom tomato, toasted finish
18. **Sourdough Grilled Melt** (`sourdough-melt`) — Bread choice, butter/truffle spread, stacked cheeses & roasted mushrooms/chicken, balsamic drizzle, toasted torch

### Category 6: Breakfast & Desserts (2 items — `bowl` / `plate`)
19. **Stack of Soufflé Pancakes** (`souffle-pancakes`) — Stack 2/3 pancakes, mascarpone cream pipe, berry/pistachio/maple drizzle, fresh fruit drop, powdered sugar sift
20. **Tiramisu Mascarpone Cup** (`tiramisu-cup`) — Espresso-soaked savoiardi base, mascarpone pipe, espresso squeeze, Dutch cocoa sift, crushed pistachio & gold crunch

---

## 4. Supporting Collections & MongoDB Indexes

### `User`
- Fields: `email` (unique, lowercase), `name`, `phone`, `passwordHash` (bcrypt, cost 12), `role` (`customer | staff | admin`), `refreshTokens[]` (`{ tokenHash, family, expiresAt, revokedAt }`), `passwordResetTokenHash`, `passwordResetExpiresAt`, `defaultAddress`, `createdAt`, `updatedAt`.
- Indexes: `{ email: 1 }` (unique), `{ 'refreshTokens.family': 1 }`.

### `Order`
- Fields: `orderNumber` (unique e.g. `CRM-2026-0042`), `idempotencyKey` (unique sparse), `userId` (ref `User`, nullable for guest), `customerSnapshot` (`{ name, email, phone }`), `fulfillmentType` (`pickup | dine-in | delivery`), `timeSlot`, `tableNumber`, `deliveryAddress`, `items[]` (snapshot of `menuItemId`, `slug`, `name`, `size`, `selectedOptions[]`, `unitPrice`, `quantity`, `lineTotal`, `calories`), `subtotal`, `discountAmount`, `couponCode`, `taxAmount`, `tipAmount`, `grandTotal`, `currency`, `status` (`New | Brewing | Ready | Completed | Cancelled`), `statusHistory[]`, `paymentStatus` (`pending | paid | failed | refunded`), `paymentProvider`, `paymentIntentId`, `notes`, `createdAt`, `updatedAt`.
- Indexes: `{ orderNumber: 1 }` (unique), `{ idempotencyKey: 1 }` (unique, sparse), `{ userId: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`, `{ paymentIntentId: 1 }` (sparse).

### `SavedCreation`
- Fields: `userId` (ref `User`), `name` (e.g. `"My Morning Tiramisu"`), `menuItemSlug`, `sizeId`, `selections` (Map of `stepId -> optionId[]`), `isUsual` (boolean — powers `"Reorder my usual"`), `createdAt`.
- Indexes: `{ userId: 1, createdAt: -1 }`.

### `Coupon`
- Fields: `code` (unique uppercase), `type` (`percent | fixed`), `value`, `minOrderAmount`, `maxDiscount`, `usageLimit`, `usedCount`, `startsAt`, `expiresAt`, `isActive`.
- Indexes: `{ code: 1 }` (unique), `{ isActive: 1, expiresAt: 1 }`.

### `Reservation`
- Fields: `reservationCode` (unique), `userId` (nullable), `name`, `email`, `phone`, `partySize` (1..12), `dateTime`, `seatingPreference` (`window | courtyard | bar | quiet`), `notes`, `status` (`confirmed | seated | completed | cancelled`), `createdAt`.
- Indexes: `{ dateTime: 1, status: 1 }`, `{ userId: 1, createdAt: -1 }`.

### `Review`
- Fields: `userId`, `userName`, `menuItemSlug`, `orderId`, `rating` (1..5), `comment`, `isApproved`, `createdAt`.
- Indexes: `{ menuItemSlug: 1, isApproved: 1, createdAt: -1 }`.

### `WebhookEvent`
- Fields: `provider`, `eventId` (unique), `eventType`, `processedAt`, `payloadSummary`.
- Indexes: `{ provider: 1, eventId: 1 }` (unique — guarantees idempotent webhook processing).
