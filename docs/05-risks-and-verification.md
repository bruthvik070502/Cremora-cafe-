# 05 — Risk Register & Verification Matrix

## 1. Technical, Visual & Security Risk Register

Every risk below is tracked throughout Phases 2–11 and flagged inline with `// RISK:` comments where implemented.

| ID | Category | Risk Description | Severity | Mitigation Plan |
|---|---|---|---|---|
| **R-01** | Security | `next@14.2.25` triggered a security advisory during Phase 0 install. | High | Upgrade `next` & `eslint-config-next` to the latest patched `14.2.x` release (within approved Next.js 14+ stack) prior to Phase 4/11 deployment. |
| **R-02** | Security | Default `express-rate-limit` uses in-memory storage; won't share counts across horizontally scaled server replicas. | Medium | Keep memory store for single-instance/dev; document Redis store drop-in in deploy guide (Phase 11). |
| **R-03** | Security | Client-side price tampering or stale sold-out option submission at checkout. | High | Never trust client totals. `POST /compose/price` and `POST /orders` both recompute every line item, coupon, and tax from MongoDB; sold-out options return `409 OPTION_UNAVAILABLE` and trigger instant UI refresh. |
| **R-04** | Security | Payment webhook spoofing or duplicate delivery double-charging / duplicating kitchen orders. | High | Verify raw-body HMAC signature via `PaymentProvider.verifyWebhook()`, and enforce a unique compound index `{ provider, eventId }` in `WebhookEvent` before transitioning order state. |
| **R-05** | Security | Refresh token theft or CSRF against `httpOnly` cookie auth. | High | Implement refresh token family rotation (reuse revokes entire family) + `SameSite=Lax` + double-submit `X-CSRF-Token` header + strict `CORS_ORIGIN` allowlist. |
| **R-06** | Performance | SVG `<feTurbulence>` + `<feDisplacementMap>` animated every frame can drop below 60fps on mobile Safari. | High | Use static/stepped SVG marbling masks on desktop + Canvas 2D Bezier flow-field ribbons for animated marbling, capped by `navigator.hardwareConcurrency`, and benchmarked with an FPS HUD in `/composer-lab` (Phase 5). |
| **R-07** | Visual Fidelity | Procedural layers looking flat or cartoonish instead of warm, editorial studio photography like the reference reel. | High | Use multi-stop organic translucent gradients, studio softbox specular highlight rails on glass edges, grounded contact shadows on the travertine coaster, upright `Cormorant Garamond 300` giant ghost type behind the glass, and compare `/composer-lab` screenshots directly against the reference art direction in Phase 5. |
| **R-08** | Real-Time UX | Admin toggling an option sold-out while a customer has it selected in `/compose/[slug]`. | Medium | Broadcast `menu:availability` over Socket.IO; client automatically marks the chip unavailable, removes or flags it in the active build with an accessible toast, and re-quotes `/compose/price`. |
| **R-09** | Infrastructure | Local MongoDB service may not be installed/running natively on developer Windows workstation during automated tests. | Medium | Support Docker Compose `mongo:7` for full local stack; keep `pricingService` unit tests pure/decoupled and support clean connection-error handling with clear setup instructions. |
| **R-10** | Accessibility | Rich motion (leaf shadows, custom cursor, pour animations, magnetic buttons) can cause discomfort or break keyboard/screen-reader navigation. | High | Respect `prefers-reduced-motion: reduce`, provide an explicit "Skip animations" switch, keep all custom controls keyboard-focusable with ARIA roles/live regions, and hide custom cursor on touch devices. |

---

## 2. Phase-by-Phase Acceptance & Verification Plan

| Phase | Deliverables | Mandatory Verification Gate |
|---|---|---|
| **Phase 2** | Server config, DB connector, Mongoose models, auth service & routes (JWT rotation + CSRF + forgot/reset), 20-item seed script (incl. The Tiramisu Pour) | `npm run lint`, `npm run typecheck`, Vitest auth & model unit/integration tests |
| **Phase 3** | Menu API, `POST /compose/price` (>=25 Vitest cases), Orders (idempotency + status state machine), Payments (`PaymentProvider` + webhook idempotency), Socket.IO, Coupons, Reservations, Reviews, Analytics | `npm run lint`, `npm run typecheck`, full Vitest suite (pricing 25+ cases, auth, orders, webhook idempotency) |
| **Phase 4** | Design tokens (day + evening), fonts, app shell, ambient background (dappled leaf shadows, dust motes, gradient mesh, curtain), UI kit (buttons, chips, tilt cards, toggles, inputs), custom cursor, page loader, `/styleguide` | `npm run lint`, `npm run typecheck`, `npm run build`, browser screenshots of `/styleguide` (day + evening + mobile) |
| **Phase 5** | Generic Composer engine + `/composer-lab` reproducing **The Tiramisu Pour** with scrubber & FPS counter | Lint, typecheck, build, browser screenshots of all 7 stages + finale compared directly against reference art direction |
| **Phase 6** | Production `/compose/[slug]` page: 3-column desktop + mobile bottom sheet, ghost word, auto-stacked leader annotations, Before/After ghost preview + slider, Surprise Me, commit flow, order card (`Your pour, composed.` → `It's brewing…` → `Serving…`) | Lint, typecheck, build, desktop & mobile browser screenshots, keyboard navigation check |
| **Phase 7** | All 11 physical actions, all 6 vessels, latte art, steam, photoreal `imageUrl` override; visual verification of Iced Dark Mocha, Pistachio Matcha, Almond Croissant, Atelier Croissant Sandwich, Artisan Cappuccino | Lint, typecheck, build, browser screenshots of all 5 distinct showcase items |
| **Phase 8** | Home (auto-playing Tiramisu Pour hero), Menu (20 items, filters, search, Quick Add/Customize), Cart & Checkout, Live Order Tracking cup, loading/empty/offline/error states | Lint, typecheck, build, full customer order flow verified in browser |
| **Phase 9** | Auth pages, Profile, Saved Creations, "Reorder my usual", Reservations, About, Contact, Gallery, FAQ, 404 | Lint, typecheck, build, browser check of key routes |
| **Phase 10** | Admin Dashboard: Live Kanban board with sound alert, Menu Manager with embedded live Composer preview, instant sold-out Socket.IO sync, Coupons, Reservations, Reviews, Customers, Analytics charts | Lint, typecheck, build, live two-tab browser verification of sold-out sync & Kanban updates |
| **Phase 11** | Fidelity polish, Lighthouse mobile 90+, WCAG audit, security audit, SEO/metadata, Playwright E2E tests, deploy guide (Vercel + Render/Railway + MongoDB Atlas), final README & report | Full automated test suite, E2E pass, Lighthouse report, final browser audit |
