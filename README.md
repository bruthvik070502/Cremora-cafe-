# Cremora — Specialty Roastery & The Composer

**Cremora** is a full-stack specialty cafe website centered around **The Composer** — a 100% data-driven interactive physical animation engine for customizing **20 signature cafe items** (iced pours, hot specialty coffee, ceremonial matcha & tea, 72-hour French pastry, savoury plates, and desserts), backed by zero-client-trust server pricing, test-mode payments, real-time Socket.IO order tracking, and a live staff Admin dashboard.

## Highlights
- **The Composer (`/compose/[slug]`)**: Generic engine supporting 6 vessels (`tall-glass`, `mug`, `cup-and-saucer`, `plate`, `bowl`, `box`), 11 physical actions (`pour`, `drop`, `sprinkle`, `sift`, `pipe`, `spread`, `slice`, `stack`, `drizzle`, `squeeze`, `torch`), photoreal `LayerDef.imageUrl` overrides, Before/After ghost preview with draggable comparison slider, `"Surprise me"`, self-drawing 1px SVG leader-line annotations, giant upright serif ghost word (`on ice`, `cold milk`, `pistachio`, `espresso`, `tiramisu`, `cocoa dust`, `the crunch`, `enjoy`), and `"Your pour, composed."` → `"It's brewing…"` → `"Serving…"` order card.
- **Signature Golden Path**: `/compose/the-tiramisu-pour` & `/composer-lab` (with timeline scrubber & live FPS counter).
- **20 Customizable Menu Items**: Seeded in `server/src/seed/menuSeedData.ts` across all 6 categories.
- **Zero Client Price Trust**: `POST /api/v1/compose/price` and `POST /api/v1/orders` recompute every price, calorie count, allergen list, coupon discount, and tax on the server (covered by 28 Vitest pricing tests).
- **Real-Time Kitchen & Sold-Out Sync**: Socket.IO broadcasts `order:created`, `order:status`, and `menu:availability` live between `/admin`, `/menu`, `/compose/[slug]`, and `/orders/[id]`.
- **Editorial Craft & Accessibility**: Warm travertine day & dark evening themes, drifting dappled leaf shadows, floating dust motes (auto-paused when tab hidden), `prefers-reduced-motion` + `"Instant"` mode, muted-by-default Howler micro-sounds, custom desktop cursor, and mobile bottom-sheet Composer.

---

## Key Routes

| Route | Description |
|---|---|
| `/` | Cinematic Home with auto-playing Tiramisu Pour hero, featured items, bakery & hours |
| `/menu` | Filterable 20-item menu with live search, 3D tilt cards, Quick Add & Customize |
| `/compose/[slug]` | Interactive data-driven Composer for all 20 items (deep-linkable URLs) |
| `/composer-lab` | Multi-vessel showcase, Tiramisu Pour scrubber, particle physics & FPS HUD |
| `/styleguide` | Living design system (day/evening tokens, buttons, chips, tilt cards, inputs) |
| `/cart` | Full checkout (pickup / dine-in / delivery, time slots, coupons `WELCOME10`/`POUR50`, tip, test payment) |
| `/orders/[id]` | Live order tracking with animated cup progress synced via Socket.IO |
| `/auth/login`, `/auth/register`, `/profile` | Auth with httpOnly JWT refresh rotation, saved creations, `"Reorder my usual"` |
| `/reservations`, `/about`, `/contact`, `/gallery`, `/faq` | Table booking & editorial pages |
| `/admin` | Live Kanban order board with chime alert, Menu Manager with embedded live Composer preview, instant sold-out toggles, coupons, reservations, reviews, customers & analytics |

---

## Demo Accounts (Password: `Cremora@2026`)
- **Admin**: `admin@cremora.cafe`
- **Barista (Staff)**: `barista@cremora.cafe`
- **Customer**: `guest@cremora.cafe`

---

## Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Start API server (port 4000) — auto-uses MongoDB if available, or seeded memory store in dev
npm run dev:server

# 3. Start Next.js client (port 3000)
npm run dev:client
```

### Verification Commands
```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

### Docker Compose (App + MongoDB 7)
```bash
docker compose up --build
```

See `/docs` (`01-architecture.md` through `06-deploy-guide.md`) for full system architecture, schema specs, API contracts, Composer internals, risk register, and production deployment instructions.
