# 01 — System Architecture

## 1. High-Level Overview

**Cremora** is a full-stack editorial cafe platform built as a two-package npm workspaces monorepo (`/client` and `/server`) backed by MongoDB and real-time WebSockets (Socket.IO). Its core differentiator is **The Composer**, a 100% data-driven interactive builder that renders physical pouring, layering, slicing, spreading, dusting, and stacking animations for **20 customizable cafe items** without hardcoding item-specific layouts.

```mermaid
flowchart LR
  User["Customer / Staff Browser"] -->|"HTTPS + httpOnly Cookies"| Client["Next.js 14 App Router (/client)"]
  User -->|"REST /api/v1 (JSON)"| Server["Express + TS API (/server)"]
  User <-->|"Socket.IO (Live Order & Menu Sync)"| Server
  Client -->|"SSR / RSC Data Fetch"| Server
  Server -->|"Mongoose ODM"| Mongo[("MongoDB 7")]
  Server -->|"PaymentProvider Interface"| Pay["Stripe / Razorpay (Test Mode)"]
  Server -->|"SMTP / Ethereal"| Mail["Nodemailer"]
```

---

## 2. Package Boundaries & Directory Blueprint

### `/client` (Next.js 14 App Router)
```text
client/src/
├── app/
│   ├── layout.tsx                   # Fonts, ThemeProvider, QueryProvider, AmbientBg, CustomCursor
│   ├── page.tsx                     # Cinematic Home (auto-playing Tiramisu Pour hero)
│   ├── menu/page.tsx                # Filterable 20-item menu + Quick Add / Customize
│   ├── compose/[slug]/page.tsx      # The Composer (deep-linkable state)
│   ├── composer-lab/page.tsx        # Phase 5 visual lab (Tiramisu Pour scrubber + FPS HUD)
│   ├── styleguide/page.tsx          # Phase 4 living design system & motion playground
│   ├── cart/page.tsx                # Cart & Checkout (pickup/dine-in/delivery, coupon, tip, pay)
│   ├── orders/[id]/page.tsx         # Live order tracking (animated cup progress)
│   ├── auth/{login,register,forgot,reset}/page.tsx
│   ├── profile/page.tsx             # Account, order history, saved creations, "Reorder usual"
│   ├── reservations/page.tsx        # Table reservation flow
│   ├── about/page.tsx               # Roastery story
│   ├── contact/page.tsx             # Contact form & hours/map
│   ├── gallery/page.tsx             # Editorial gallery
│   ├── faq/page.tsx                 # Accordion FAQ
│   ├── admin/page.tsx               # Live Kanban board, Menu CRUD + Live Composer Preview, Analytics
│   └── not-found.tsx                # Editorial 404
├── components/
│   ├── ambient/                     # Dappled leaf shadows, dust motes, gradient mesh, curtain
│   ├── ui/                          # Magnetic buttons, chips, tilt cards, toggles, floating inputs
│   ├── composer/                    # Generic vessel engine, animation queue, annotations, preview
│   ├── cart/                        # Fly-to-cart, slide-over drawer, swipe-to-delete
│   └── layout/                      # Header, footer, page loader, theme switch, sound toggle
├── lib/
│   ├── api.ts                       # Typed fetch client with credentials + auto refresh retry
│   ├── socket.ts                    # Singleton Socket.IO client
│   ├── sound.ts                     # Howler.js manager (muted by default)
│   └── schemas.ts                   # Shared Zod form schemas
└── stores/
    ├── composerStore.ts             # Zustand store for selections, preview ghost, animation queue
    ├── cartStore.ts                 # Local cart items + server-quoted totals
    └── uiStore.ts                   # Theme (day/evening), reducedMotion override, skipAnimations, sound
```

### `/server` (Node.js + Express + Strict TypeScript)
```text
server/src/
├── config/
│   ├── env.ts                       # Zod-validated environment config
│   └── db.ts                        # Mongoose connection with retry + graceful disconnect
├── lib/
│   ├── logger.ts                    # Pino structured logger with request ID propagation
│   ├── errors.ts                    # Typed AppError hierarchy & error response formatter
│   ├── jwt.ts                       # Access + Refresh token signing & verification
│   ├── csrf.ts                      # Double-submit CSRF + Origin allowlist guard
│   ├── mailer.ts                    # Nodemailer transport (SMTP / dev Ethereal)
│   └── payments/
│       ├── PaymentProvider.ts       # Provider interface (createIntent, verifyWebhook)
│       ├── StripeProvider.ts        # Stripe test-mode adapter
│       └── MockProvider.ts          # Deterministic local test adapter for CI/offline dev
├── models/                          # Mongoose schemas (User, MenuItem, Order, Coupon, etc.)
├── services/
│   ├── pricingService.ts            # Pure, deterministic server-side composition pricer & validator
│   ├── authService.ts               # Registration, login, refresh rotation, password reset
│   ├── orderService.ts              # Idempotent order creation, state transitions, socket broadcast
│   └── analyticsService.ts          # Aggregations for admin dashboard
├── middleware/
│   ├── auth.ts                      # JWT cookie parser + requireRole('customer'|'staff'|'admin')
│   ├── validate.ts                  # Zod request body/query/params validator
│   └── errorHandler.ts              # Central error serializer (never leaks stacks in prod)
├── routes/                          # Express routers mounted under /api/v1
├── sockets/                         # Socket.IO room management & event emitters
└── seed/                            # Idempotent CLI seed script (20 items + demo users + coupons)
```

---

## 3. Core Architectural Principles

1. **Zero Client Price Trust**:
   - The client sends only `{ menuItemSlug, sizeId, selections: { [stepId]: optionId[] }, quantity, couponCode, tipAmount }`.
   - `pricingService` loads the canonical `MenuItem` from MongoDB, validates every rule (`isAvailable`, step `required`, `min`/`max`, option `available`, `incompatibleWith`), computes exact integer minor-unit currency amounts (paise / cents to avoid floating-point drift), and returns a signed/authoritative breakdown.
   - Checkout recomputes prices from scratch inside `orderService` before creating the payment intent.
2. **Authentication & Security Architecture**:
   - Access JWT (`15m` TTL) + Refresh JWT (`7d` TTL) stored in `httpOnly`, `SameSite=Lax`, `Secure` (prod) cookies.
   - Refresh token rotation with a `tokenFamily` & hashed refresh token stored on `User`: reuse of a revoked refresh token immediately invalidates the entire family to mitigate token theft.
   - CSRF protection on all state-changing routes via `X-CSRF-Token` double-submit cookie + strict `Origin`/`Referer` check against `CORS_ORIGIN` allowlist.
   - Security middleware stack: `helmet()`, `cors()` strict allowlist, `express-mongo-sanitize()`, tiered `express-rate-limit` (stricter limits on `/auth/*`, `/payments/*`, `/compose/price`), and `1mb` JSON payload limit.
3. **Real-Time Architecture (Socket.IO)**:
   - Public room `menu:public` receives `menu:availability` whenever an admin toggles an item or option sold-out — open Customer Composer sessions immediately disable and grey out the sold-out option without reload.
   - Authenticated order room `order:<orderId>` receives `order:status` updates for live cup-fill tracking.
   - Staff/Admin room `staff:orders` (JWT-authenticated during Socket.IO handshake) receives `order:created` (triggers kitchen chime + Kanban card insert) and `order:status`.
4. **Motion & Performance Budget**:
   - All ambient animations (dappled leaf shadows, dust motes, gradient mesh) pause automatically via `document.visibilityState` listener and collapse to static warm lighting under `prefers-reduced-motion: reduce`.
   - Particle systems cap counts dynamically using `navigator.hardwareConcurrency` (low-end mobile `<= 4` cores gets 40% particle budget; desktop `>= 8` cores gets 100%).
   - Target Lighthouse Mobile Performance `>= 90`, Accessibility `>= 95`, CLS `< 0.05`.

---

## 4. Currency & Precision Standard

All monetary amounts in the database and API use **integer minor units** (e.g., INR paise or USD cents — formatted as `₹` with zero decimals for display like `₹290` / `+₹30`, matching the reference spec `"Oat · 120 ml · +30"`, stored internally as `29000` / `3000` minor units or whole currency units with explicit `currency: 'INR'`). To keep human readability and zero rounding drift:
- All database prices are stored as **integers in smallest currency unit (`amountMinor`, e.g., `3000` = `₹30.00`)** with a shared `formatMoney(minorUnits, 'INR')` helper.
- Every arithmetic operation uses integer math (`Math.round` only on percentage coupons/tax at line-item/order boundary).
