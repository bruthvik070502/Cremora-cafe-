# 04 — The Composer Engine Design

## 1. Design Goals

**The Composer** is a single, generic, data-driven rendering & animation engine that:
1. Reproduces **"The Tiramisu Pour"** golden path with museum-grade editorial fidelity matching the reference reel (warm travertine wall + dappled leaf shadows, giant upright serif ghost word behind the glass, pale round stone coaster with soft contact shadow, liquid marbling swirls, rounded foam dome above the rim, cocoa dust sift, pistachio crumble sprinkle, and self-drawing 1px leader-line annotations).
2. Renders **every one of the 20 menu items** (hot drinks, iced pours, matcha, croissants, savoury sandwiches, pancakes, dessert cups) purely from `MenuItem.vessel`, `LayerDef`, and `ActionDef`.
3. Runs smoothly at **60fps** on desktop and mid-range mobile using GPU-composited transforms/opacity + a dedicated Canvas 2D particle/swirl overlay.

---

## 2. Layered Stage Architecture (Z-Index Stack)

```text
z-60  Floating Toast / Order Card ("Your pour, composed." -> "It's brewing…" -> "Serving…")
z-50  Step Controls & Option Chips (Desktop right rail / Mobile draggable bottom sheet)
z-40  Annotation Layer (SVG 1px self-drawing leader lines + auto-stacked left labels)
z-35  Ghost Preview Overlay (Before/After split mask + dashed contour + delta pill)
z-30  Action Source Layer (minimalist pouring jug / shot glass / bottle / shaker / knife / bag)
z-25  Particle & Splash Canvas (60fps Canvas 2D: cocoa dust, crumble, droplets, steam, torch)
z-20  Vessel Foreground Speculars (glass rim reflection, left/right studio softbox streaks, refraction)
z-15  Vessel Inner Layers Stack (procedural SVG liquids, marbling flow, ice cubes, dome, bread/fillings, or LayerDef.imageUrl photoreal override)
z-12  Vessel Back Shell & Stone Coaster (travertine coaster + soft grounded contact shadow)
z-10  Giant Ghost Word (12vw Cormorant Garamond 300 upright, stone/sage ~22% opacity, masked slide-up + subtle pointer parallax)
z-0   Ambient Wall Background (warm stone gradient + drifting dappled leaf shadows + subtle dust motes)
```

> **Why Hybrid SVG + Canvas 2D (instead of WebGL)?**
> Crisp vector glass highlights, razor-sharp 1px annotation leader lines, exact CSS clip-path masking for Before/After comparison sliders, zero WebGL context loss on mobile Safari, tiny bundle footprint, and instant drop-in photoreal support when `LayerDef.imageUrl` is provided.

---

## 3. Vessel Registry (`VesselType`)

Every vessel shares a normalized `viewBox="0 0 420 560"` coordinate system with a declared `interiorClipPath`, `rimY`, `baseY`, `centerX`, and `coasterAnchor`:

| Vessel | Geometry & Studio Highlights | Supported Content Modes |
|---|---|---|
| `tall-glass` | Sleek straight-walled clear crystal tumbler, thick refracted glass base, dual vertical studio softbox highlights, pale travertine coaster | Stacked liquids, floating ice buoyancy, marbled swirls, above-rim foam dome, sift & sprinkle |
| `mug` | Matte ceramic artisanal roastery mug with curved handle, soft top rim, stone coaster | Hot liquids, rising steam wisps, top-down/elliptical latte art (heart / rosetta), whipped cream pipe & marshmallows |
| `cup-and-saucer` | Tapered porcelain espresso/cappuccino cup on curved saucer with soft contact shadow | Espresso crema, microfoam dome, latte art, cocoa/cinnamon dusting |
| `plate` | Minimalist matte stoneware ceramic plate (3/4 studio perspective) | Croissant (whole or hinge-sliced open), stacked sandwich layers, soufflé pancake stack, sauces, knife spread, torch glow |
| `bowl` | Shallow warm ceramic dessert/breakfast bowl on linen shadow | Parfaits, fruit/pancake bowls, scoops, drizzles, sprinkles |
| `box` | Artisanal kraft/cream pastry box (open top perspective) | Multi-pastry / bakery box assortment |

---

## 4. Physical Action Engine (`ActionDef`)

All 11 action types are implemented as composable **GSAP timeline builders** registered in `actionRegistry[action.type]`:

1. **`pour`** (`milk-jug`, `shot-glass`, `pitcher`, `syrup-bottle`, `cream-whipper`):
   - Source glides in from upper-right edge with spring ease (`back.out(1.2)`), tilts to ~`68°`, emits a tapered wobbling SVG stream (`streamWidth`) from spout to current liquid surface `surfaceY`.
   - At impact point: animated expanding concentric ripple ring + micro-droplets on the Canvas 2D layer.
   - Target liquid layer rises smoothly with wavy animated Bézier surface whose wave amplitude decays exponentially after the pour ends.
   - **Marbling (`layer.swirl > 0`)**: Renders multi-ribbon animated flow paths inside the vessel `clipPath` modulated by subtle `feTurbulence` + `feDisplacementMap` (desktop) or Canvas 2D curling Bezier ribbons (mobile fallback for guaranteed 60fps on iOS Safari!). Higher `swirl` (`0.85` for Pistachio) creates rich curling green ribbons weaving through cold milk; medium `swirl` (`0.45` for Espresso) creates organic top-down blooming clouds.
   - **Foam Dome (`layer.kind === 'foam'`)**: Builds a plush cloud-like cubic-Bézier dome rising above `rimY` with a damped settle wobble (`elastic.out(1, 0.55)`).
   - **Latte Art**: On hot drinks (`isHot && latteArt !== 'none'`), the final milk pour draws an animated SVG heart or rosetta across the elliptical meniscus.
2. **`drop`** (`tongs`, `spoon`, `hand`):
   - Translucent chamfered ice cubes (or gelato scoops / berries) enter sequentially (`stagger: 0.11s`) with gravity acceleration (`power2.in`), bounce at bottom (`bounce.out`), emit tiny splash droplets if liquid is present, and trigger subtle clink audio (when unmuted).
   - **Buoyancy coupling**: Ice cube vertical anchors dynamically track `liquidLevelY` so cubes naturally float upward as cold milk pours in!
3. **`sift`** (`shaker`):
   - Shaker enters above rim, performs horizontal oscillate shake, emits 140–280 fine soft-alpha powder particles (cocoa / powdered sugar / cinnamon) drifting gently downward on Canvas 2D while a feathered stippled top mask fades onto the foam dome or pastry.
4. **`sprinkle`** (`spoon`, `hand`):
   - Emits 60–140 faceted irregular pieces (crushed Bronte pistachio, chocolate shavings, sliced almonds, sea salt) with gravity + tiny surface bounce settling naturally in a mound across the top surface.
5. **`pipe`** (`piping-bag`):
   - Piping bag traces a smooth spiral/rosette SVG path (`stroke-dashoffset` + plump shaded cream contours) building layered mascarpone or whipped-cream swirls.
6. **`drizzle`** (`syrup-bottle`, `spoon`):
   - Glossy specular ribbon traces a continuous zigzag or spiral across foam, pastry, or pancakes with sheen highlights.
7. **`slice`** (`knife`):
   - Minimalist serrated pastry knife glides cleanly across a croissant's horizontal seam; the upper croissant half hinges smoothly upward (`rotate: -24deg`, `translateY: -18px`) revealing the flaky interior ready for fillings.
8. **`spread`** (`knife`, `spoon`):
   - Knife sweeps left-to-right across the open croissant or sourdough face, revealing a textured glossy cream/Nutella/pesto/butter layer via animated clip-path wipe.
9. **`stack`** (`tongs`, `hand`):
   - Savoury layers (protein, cheese, arugula, tomato, toasted top bun) or pancakes drop vertically into alignment with gentle squash-and-stretch settle bounce.
10. **`squeeze`** (`hand`, `spoon`):
    - Citrus wedge or espresso pipette squeezes bright droplets along parabolic arcs onto the surface with shimmer ripples.
11. **`torch`** (`hand` / culinary torch):
    - Warm amber radial glow sweeps over marshmallows, cinnamon glaze, or melted cheese while smoothly shifting the layer's color stops to golden caramelized tones + delicate shimmer particles.

---

## 5. Timeline Queue, Interruptibility & Reverse Animations

Managed inside `composerStore` (Zustand) + `ComposerTimelineController`:
- **FIFO Action Queue**: Clicking options rapidly enqueues `{ type: 'add' | 'remove' | 'replace', stepId, option }` commands. If an animation is running, the next action starts immediately on completion (or accelerates the current tail to 1.8x speed when queue length >= 2 so the UI always feels snappy!).
- **Reverse Animation**: Deselecting an option plays a crisp shortened reverse transition (`0.32s`, liquid recedes / topping lifts & dissolves / annotation line retracts).
- **Skip Animations Mode**: User toggle (`skipAnimations`) or `prefers-reduced-motion: reduce` bypasses pour timelines and snaps layers + annotations cleanly in `180ms` opacity crossfades.
- **Photoreal Layer Override**: If `layer.imageUrl` is defined on an option, the layer slot renders an `<image>` / Next `<Image>` masked to the vessel interior clip path instead of procedural vectors, while still participating in GSAP enter/exit transitions, ghost previews, and annotations.

---

## 6. Before/After Ghost Preview & Annotations

### Ghost Preview
- Triggered on **hover** (desktop), **keyboard focus** (`focus-visible`), or **long-press** (`350ms` touch hold on mobile).
- Renders the candidate layer at **45% opacity** with an animated `1px dashed` contour and a floating editorial delta pill (`+ Oat milk · +₹30`).
- On `single`-select steps, the currently committed layer softly dims to `35%` while the candidate ghosts in.
- Includes a **Before / After segmented toggle** and a **draggable vertical comparison slider** (`clip-path: inset(0 X% 0 0)`) so customers can inspect exact visual impact before committing.
- **"Surprise me"** selects a server-valid non-conflicting random combination and previews it as a ghosted composition with a one-click `"Apply composition"` commit.

### Self-Drawing Leader-Line Annotations
- Every committed layer registers its vertical midpoint `anchorY` in normalized vessel space.
- An **auto-stacking collision solver** spaces labels along the left column (`minGap = 44px`, clamped within `[topBound, bottomBound]`) from top to bottom — for *The Tiramisu Pour*: `Pistachio crumble` → `Cocoa` → `Tiramisu cream` → `Espresso` → `Pistachio` → `Ice` → `Milk`.
- Each annotation draws a crisp `1px` orthogonal/elbow SVG polyline from a `3px` dot on the layer to the label using GSAP `stroke-dashoffset`, accompanied by the option name + detail subline (`Oat · 120 ml · +₹30`).

---

## 7. Commit Flow & Order Card Choreography

On clicking an option chip:
1. Chip ripple radiates from exact pointer coordinates + self-drawing checkmark.
2. Source object glides in → physical action executes → layer commits in vessel.
3. Annotation leader line draws itself → other labels smoothly reflow.
4. Order card price rolls up via tabular number-roll animation.
5. Giant ghost word behind the vessel transitions via masked vertical slide-up.
6. Subtle settle bounce + `navigator.vibrate?.(10)` + muted-by-default Howler micro-sound.
7. Pressing the black pill CTA on **"Your pour, composed."** morphs the card smoothly through **"It's brewing…"** (animated progress hairline) → **"Serving…"** (serving confirmation & `"enjoy"` finale ghost word / add-to-cart fly-curve).

---

## 8. Performance Safeguards

- **Particle Cap**: `effectiveCount = Math.round(action.particleCount * tierFactor)` where `tierFactor` is `0.4` (`cores <= 4`), `0.7` (`cores <= 6`), or `1.0` (`cores >= 8`).
- **Tab Visibility**: `visibilitychange` listener pauses `gsap.globalTimeline` ambient loops, Canvas RAF loops, and Lenis when `document.hidden === true`.
- **Mobile Layout**: Vessel pinned to top `55vh` (`position: sticky`), options in a Framer Motion 3-detent draggable bottom sheet (`peek: 18vh`, `half: 45vh`, `full: 82vh`), and a sticky dark pill bottom order bar.
