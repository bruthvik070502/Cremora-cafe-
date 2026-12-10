# Cremora — Workspace Rules & Art Direction

## Working Rules
1. **Phased Execution**: Work strictly ONE phase at a time. Show a short implementation plan at the start of each phase. After finishing the phase, verify it (lint, typecheck, tests, and browser subagent verification with screenshots), summarise it (including inline risks), then **STOP** and wait for the user to type `"go"`.
2. **Complete Files Only**: Always write complete file contents. Never use snippets or placeholders such as `// rest of code here`.
3. **Surgical Edits**: When modifying existing files, make targeted edits that preserve existing logic. Do not rewrite unrelated code.
4. **Risk Flagging**: Flag technical, security, or performance risks inline with `// RISK:` comments and list every one in the phase summary.
5. **Production Quality**: Strict TypeScript (`strict: true`), Zod validation on all inputs, structured error handling, WCAG accessibility, responsive mobile + desktop design, and zero leftover `console.log` statements.
6. **Zero Client Trust for Pricing**: Never trust the client for prices, discounts, totals, or availability. The server recomputes every price from canonical database records.
7. **Stack Discipline**: Do not add libraries outside the approved stack without asking the user first.

## Approved Stack
- **Client**: Next.js 14+ (App Router), TypeScript (strict), Tailwind CSS + CSS variables, Framer Motion, GSAP (`gsap` + `@gsap/react`), Zustand, TanStack Query (`@tanstack/react-query`), React Hook Form + Zod (`react-hook-form`, `@hookform/resolvers`, `zod`), Lenis (`lenis`), Howler.js (`howler`, `@types/howler`).
- **Server**: Node.js, Express, TypeScript (strict), MongoDB + Mongoose, JWT (`jsonwebtoken`, httpOnly cookies + refresh token rotation), `bcryptjs`, `zod`, `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `pino` (+ `pino-http`), `socket.io`, `stripe` (test mode behind a `PaymentProvider` interface, pluggable for Razorpay), `nodemailer`, `vitest`.
- **Repo**: npm workspaces monorepo (`/client` and `/server`), ESLint + Prettier, Dockerfiles + `docker-compose.yml` (client + server + mongo), `.env.example` in root, `/client`, and `/server`, root `README.md`.

## Video-Aligned Art Direction (Refined from Reference Reel)
- **Mood**: Calm, premium, editorial, warm minimalism — like an architectural specialty roastery with generous negative space.
- **Background**: Warm travertine/stone wall with soft **dappled leaf shadows** drifting slowly across it (multiply blend, subtle time-of-day warmth shift), delicate floating dust motes, and a pale round travertine stone coaster under the hero vessel with a soft grounded contact shadow.
- **Colour Tokens**:
  - `--bg: #EFEBE6`
  - `--bg-2: #E6E0D8`
  - `--ink: #1A1714`
  - `--muted: #6F675F`
  - `--sage: #A9B28A`
  - `--pistachio: #8FA84B`
  - `--cream: #F7F1E6`
  - `--espresso: #3B2418`
  - `--accent: #C98B4B`
  - Plus a dark `"evening"` theme (`[data-theme="evening"]`) with deep roasted-charcoal stone surfaces and warm candlelight highlights.
- **Typography (Video-Verified Adjustment)**:
  - **Ghost Word Behind Vessel**: Huge (~12vw) **upright (roman) light high-contrast serif** (`Cormorant Garamond`, weight 300, tight tracking `-0.03em`) in muted stone-sage (`rgba(118, 108, 94, 0.24)`), matching the reference reel's exact lowercase editorial lettering (`on ice`, `cold milk`, `pistachio`, `espresso`, `tiramisu`, `cocoa dust`, `the crunch`, `enjoy`) with masked slide-up reveal and subtle mouse parallax.
  - **Editorial Headings & Accents**: `Cormorant Garamond` Italic & Regular for hero subtitles and card titles (e.g., *"Your pour, composed."*).
  - **UI & Micro-copy**: Clean geometric humanist sans (`DM Sans` / `Inter`) with tiny uppercase tracked labels (`0.12em`–`0.16em`) and tabular numerals for ml/pricing.
- **Shapes & Layout**: Black pill buttons (`#1A1714`) with crisp white text, 1px hairlines, large smooth radii, soft long studio shadows, 8px spacing grid.
  - **Desktop Composer**: LEFT = self-drawing annotation column (`stroke-dashoffset` 1px leader lines + dot on layer + auto-stacking labels with detail subline e.g. `Oat · 120 ml · +₹30`); CENTRE = vessel on stone coaster in front of giant faded ghost word; RIGHT = vertical step indicator dots + current step option chips + floating order card.
  - **Mobile Composer**: Vessel pinned to top 55% of viewport, options in a draggable bottom sheet (`peek`, `half`, `full`), order summary in a sticky bottom bar.
- **Signature Golden Path ("The Tiramisu Pour")**:
  1. Empty tall crystal glass on stone coaster → `on ice` (ice cubes drop one by one, bounce & settle)
  2. `cold milk` (silky milk pours in, ice buoys up)
  3. `pistachio` (Sicilian pistachio green streams in, swirling and marbling visibly through the milk)
  4. `espresso` (double ristretto pours and marbles into the upper band)
  5. `tiramisu` (whipped mascarpone tiramisu cream pours on top, forming a rounded cloud-like dome above the rim)
  6. `cocoa dust` (Dutch cocoa sifts down as fine powder particles onto the dome)
  7. `the crunch` (crushed roasted pistachio crumble sprinkles across the top)
  8. `enjoy` (full 7-layer annotation breakdown top-to-bottom: `Pistachio crumble`, `Cocoa`, `Tiramisu cream`, `Espresso`, `Pistachio`, `Ice`, `Milk` + `"Your pour, composed."` → `"It's brewing…"` → `"Serving…"` card)
- **Menu Scope (User-Refined)**: **20 deeply customizable signature cafe items** spanning Hot Coffee, Iced & Signature Pours, Matcha & Tea, Bakery & Croissants, Savoury, and Breakfast & Desserts — all powered by one 100% data-driven Composer engine (`MenuItem`, `Step`, `Option`, `LayerDef`, `ActionDef`).
- **Motion & Performance**: Spring physics, 60fps, GPU-composited `transform` and `opacity` only, particle caps via `navigator.hardwareConcurrency`, pause ambient loops on `document.hidden`, full `prefers-reduced-motion` support.
