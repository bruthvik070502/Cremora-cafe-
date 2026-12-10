# 03 — REST API (`/api/v1`) & Socket.IO Contract

## 1. Conventions

- **Base URL**: `/api/v1`
- **Envelope**:
  - Success: `{ "data": <payload>, "meta"?: { ... } }`
  - Error: `{ "error": { "code": "MACHINE_CODE", "message": "Human readable message", "details"?: [...] }, "requestId": "<uuid>" }`
- **Auth**: `httpOnly` cookies (`cremora_access`, `cremora_refresh`) + CSRF double-submit header `X-CSRF-Token` matching readable `cremora_csrf` cookie on all `POST`, `PATCH`, `PUT`, `DELETE` endpoints (except `/payments/webhook`, which uses cryptographic HMAC signature verification).
- **Rate Limits**:
  - Global: `300 req / 15 min` per IP
  - Auth endpoints (`/auth/login`, `/auth/register`, `/auth/forgot-password`): `15 req / 15 min` per IP
  - Compose price quoting (`/compose/price`): `120 req / 1 min` per IP (supports rapid hover/toggle interactions)

---

## 2. Endpoint Reference

### Health & CSRF
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Server & DB readiness probe |
| `GET` | `/csrf-token` | Public | Issues/refreshes double-submit CSRF cookie + token |

### Authentication (`/auth`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Creates `customer` account (Zod validated, bcrypt 12 rounds), sets auth cookies |
| `POST` | `/auth/login` | Public | Verifies credentials, starts refresh token family, sets cookies |
| `POST` | `/auth/logout` | Cookie | Revokes current refresh token family, clears cookies |
| `POST` | `/auth/refresh` | Refresh Cookie | Rotates refresh token; reuse detection revokes whole family |
| `GET` | `/auth/me` | Authenticated | Returns current user profile (sans password/tokens) |
| `PATCH` | `/auth/me` | Authenticated | Updates name, phone, default delivery address |
| `POST` | `/auth/forgot-password` | Public | Generates hashed single-use token (15m TTL), emails reset link via Nodemailer |
| `POST` | `/auth/reset-password` | Public | Verifies reset token, updates password, revokes all active refresh tokens |

### Menu & Categories
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/categories` | Public | Lists categories with active item counts |
| `GET` | `/menu` | Public | Lists items with query filters (`category`, `q`, `tag`, `availableOnly`, `featured`, `sort`) |
| `GET` | `/menu/:slug` | Public | Full `MenuItem` document including all `steps`, `options`, `layer`, and `action` defs |

### Server-Side Composer Pricing & Validation
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/compose/price` | Public | Validates composition & computes authoritative server price, calories, allergens, and itemized breakdown |

**Request**:
```json
{
  "menuItemSlug": "the-tiramisu-pour",
  "sizeId": "regular",
  "selections": {
    "ice": ["ice-standard"],
    "milk": ["milk-oat"],
    "pistachio": ["pistachio-sicilian"],
    "espresso": ["espresso-double"],
    "tiramisu-cream": ["cream-mascarpone"],
    "cocoa-dust": ["cocoa-dutch"],
    "crunch": ["crunch-pistachio"]
  },
  "quantity": 1,
  "couponCode": "WELCOME10"
}
```

**Validation Rules Enforced by `pricingService`**:
1. Menu item exists and `isAvailable === true`.
2. `sizeId` matches an entry in `item.sizes`.
3. `quantity` is integer `1..20`.
4. Every `step` in `item.steps` is checked:
   - Unknown `stepId` or unknown `optionId` → `400 INVALID_SELECTION`.
   - Duplicate `optionId` within the same step → `400 DUPLICATE_OPTION`.
   - `selection === 'single'` with `> 1` option → `400 STEP_SINGLE_SELECT`.
   - `selection === 'none'` with `> 0` options → `400 STEP_NO_SELECT`.
   - `required === true` and `selected.length < Math.max(1, step.min)` → `400 STEP_MIN_NOT_MET`.
   - `selected.length > step.max` → `400 STEP_MAX_EXCEEDED`.
   - Any selected option with `available === false` → `409 OPTION_UNAVAILABLE`.
5. Pairwise `incompatibleWith` cross-step & intra-step conflict check → `400 INCOMPATIBLE_OPTIONS`.
6. Line pricing: `unitPrice = basePrice + size.priceDelta + sum(selectedOption.priceDelta)` (clamped `>= 0`).
7. Calories: `Math.round((baseCalories + sum(option.calories)) * size.calorieMultiplier)`.
8. Allergens: sorted deduplicated union of `item.allergens` + every selected `option.allergens`.
9. Optional coupon validation: active, within date window, usage limit not exceeded, `subtotal >= minOrderAmount`, capped at `maxDiscount` and never negative.
10. Tax computation (5% cafe GST, integer rounded).

**Vitest Pricing Matrix (>= 25 Test Cases in Phase 3)**:
- Golden path Tiramisu Pour (base + 7 steps + regular vs large size)
- Single-select violation, multi-select within bounds, multi-select exceeding `max`
- Missing required step, optional step omitted cleanly, `min > 1` enforcement
- Unknown item slug, unavailable menu item, unknown size, unknown stepId, unknown optionId
- Sold-out option (`available: false`) rejection
- Duplicate option ID rejection
- Cross-step `incompatibleWith` rejection (e.g., `"no-ice"` + `"extra-ice"` or `"hot-only"` + `"cold-foam"`)
- Negative/zero/float quantity rejection, quantity > 20 rejection
- Percentage coupon, fixed coupon, `maxDiscount` cap, below `minOrderAmount`, expired coupon, exhausted coupon, inactive coupon
- Negative `priceDelta` option (e.g. single shot `-₹20`) with floor clamping so `unitPrice >= 0`
- Allergen deduplication & calorie multiplier rounding across sizes

### Orders & Payments
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/orders` | Optional Auth | Requires `Idempotency-Key` header. Re-prices every item server-side, persists `Order` (`status: 'New'`, `paymentStatus: 'pending'`), emits `order:created` on `staff:orders` once paid (or cash/test confirmed) |
| `GET` | `/orders` | Authenticated | Lists current user's orders (paginated) |
| `GET` | `/orders/:id` | Owner or Staff | Order detail & live status timeline |
| `PATCH` | `/orders/:id/status` | Staff / Admin | Validates transition (`New→Brewing→Ready→Completed`, or `→Cancelled`), emits `order:status` |
| `POST` | `/payments/create-intent` | Optional Auth | Creates test-mode payment intent via `PaymentProvider` using server order `grandTotal` |
| `POST` | `/payments/webhook` | Provider Signature | Raw-body HMAC verification, `WebhookEvent` dedupe, marks order `paid`, broadcasts `order:created` |

### Saved Creations, Coupons, Reservations & Reviews
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET / POST / DELETE` | `/saved-creations` (`/:id`) | Authenticated | Manage saved compositions & toggle `isUsual` |
| `POST` | `/coupons/validate` | Public | Pre-validates coupon code against subtotal |
| `POST` | `/reservations` | Public / Auth | Creates booking, sends confirmation email |
| `GET` | `/reservations/mine` | Authenticated | Customer's reservations |
| `GET / POST` | `/reviews` (`?slug=`) | Public / Auth | Lists approved reviews; authenticated customers with completed order can post |

### Admin & Staff (`/admin`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/admin/orders` | Staff / Admin | Live Kanban orders filtered by status/date |
| `POST / PATCH / DELETE` | `/admin/menu` (`/:id`) | Admin | Full CRUD for `MenuItem`, steps, options, layers, actions |
| `PATCH` | `/admin/menu/:id/availability` | Staff / Admin | Instant item or option sold-out toggle + broadcasts `menu:availability` over Socket.IO |
| `GET / POST / PATCH / DELETE` | `/admin/coupons` (`/:id`) | Admin | Coupon management |
| `GET / PATCH` | `/admin/reservations` (`/:id`) | Staff / Admin | Manage table bookings |
| `GET / PATCH` | `/admin/reviews` (`/:id`) | Admin | Moderate customer reviews |
| `GET` | `/admin/customers` | Admin | Customer directory & order counts |
| `GET` | `/admin/analytics` | Admin | Revenue, order volume, top items, popular add-ons, peak hours |
| `POST` | `/admin/uploads` | Admin | Validated image upload (MIME + size check) for menu cards & `LayerDef.imageUrl` photoreal layers |

---

## 3. Socket.IO Event Catalog

| Event | Direction | Room | Payload |
|---|---|---|---|
| `menu:availability` | Server → Client | `menu:public` | `{ menuItemSlug, isAvailable, optionUpdates?: [{ stepId, optionId, available }] }` |
| `order:created` | Server → Staff | `staff:orders` | `{ orderId, orderNumber, status, fulfillmentType, itemsSummary, grandTotal, createdAt }` |
| `order:status` | Server → Client & Staff | `order:<orderId>`, `staff:orders` | `{ orderId, orderNumber, status, updatedAt, estimatedMinutes? }` |
| `order:subscribe` | Client → Server | — | `{ orderId }` (verifies order ownership or order lookup token before joining room) |
