# Decisions log — v1

Terse audit trail. New entries appended top-to-bottom.

- Stack: Vite 5 + React 18 + TS, vite-plugin-pwa (injectManifest), Workbox 7, react-markdown 9 + remark-gfm. Per the brief.
- Tab routing: `location.hash` only; no router lib. Hash format `#simulator` / `#philosophy`. Share-state suffix `#simulator?s=<base64-json>` is preserved on hash sync.
- Markdown source: imported via `?raw` from the repo-root `vector_cohesion_philosophy.md`. Single source of truth; Gerald edits one file.
- Section numerals: derived in JS from h2 order in markdown source (no DOM scraping). Stripped from header text and re-rendered as `§ I` eyebrow.
- TSX migration: kept `Settings = Record<string, number>` rather than a strict per-key shape. Simulator already uses string-key access patterns; the cost of strict types here outweighed the benefit for a v1.
- Reduced motion: animation throttled to ~15fps (vs 60), fragmentation pulse ring suppressed.
- Persistence: every settings change writes to `localStorage` under `vcs.state.v1`. On load, hash takes precedence over localStorage takes precedence over the High-Trust default. (Brief said "ignore on first visit" — the only way to know it's a first visit is the absence of localStorage, which is exactly what the precedence handles.)
- Share link: clipboard-write with `window.prompt` fallback. Encodes settings + active preset name as base64url JSON.
- Mobile breakpoint: 860px (collapses controls below canvas). Touch sliders bumped to 22px thumb on `pointer: coarse`. Tap targets ≥ 44px on tabs / preset buttons via `.vcs-tap` class.
- Icons: SVG-source → sharp PNGs via `scripts/make-icons.mjs`. Single amber arrow + ghost arrows on near-black; honest echo of the simulator's system vector.
- No third "About" tab — philosophy already covers it.
- No tests for v1 (per brief). Follow-up.
- No Prettier config — sane TS + React conventions in the files; Gerald can add later if he wants enforced style.
- SW registers via `virtual:pwa-register` dynamic import in `main.tsx`; `registerType: 'prompt'` so `skipWaiting()` is consent-gated through the toast.
- Sticky preset row on mobile: skipped. Would have either floated over the canvas or pushed it down on every scroll. Wins outweighed by losses.
- Service worker caches Google Fonts CDN (CacheFirst, 1y). Without this the first offline open in a fresh PWA install would render with system fonts.

## Lunch tab — v0.1

- Third tab `#lunch` added next to `#simulator` and `#philosophy`. Hash-routing extended in `App.tsx`, tab list extended in `Header.tsx`. Share-state suffix preservation extended to lunch (`#lunch?s=...`).
- Renderer is **SVG**, not canvas. Six dishes + seven agents is small enough that DOM nodes are not a problem, and labels reflow / scale without manual text metrics. Only thing that needed canvas-style work was the arrowhead polygon.
- Engine semantics for **constraint+pref agents** deviate from the design doc's "centroid of remaining vegan / non-pork dishes" wording. The centroid reading produces Buddha Bowl (300°) as consensus, not Veg Ramen (240°). Single-dish resolution — *the lowest-id dish in the agent's own post-constraint feasible set, magnitude 1.0* — produces Veg Ramen, matches the design's required outcome, and is internally consistent with how the design itself describes the "Ramen" agent's fallback (single dish, not centroid). Logged because it is a real call: design said one thing, geometry required the other.
- Constraint shape was generalized to `requireTag` | `forbidTag`. The original "eliminatesTags" reading would have eliminated Veg Ramen (which carries both `vegan` and `vegetarian` tags) under the strict-vegan agent, since `vegetarian` is in their elim set. Vegan = "must include `vegan`" is the cleaner predicate.
- Drag-reorder rolled by hand with `pointerdown` + bounding-box-midpoint hit-test. Long-press (320 ms) on touch; immediate grab on mouse. No drag library — only 7 items.
- Animation is plain `requestAnimationFrame` over a `t`-in-seconds timeline. Reduced-motion drops to ~15 fps and skips the crimson elimination flash; everything else (label fade, decision-vector growth, consensus highlight) still happens but stepwise.
- Share-link payload: `{ order: number[] }` only. No pause state, no current `t`. Replay always starts from `t=0`.
- Canned scenario verified: Pizza(0°), Sushi(60°), Hamburger(120°), Veg-Ramen(240°), Veg-Ramen(240°), Veg-Ramen(240°), one zero — sum/7 = (0.071, -0.124), ‖v‖ ≈ 0.143, θ = 240°. Veg Ramen scores 0.143; Buddha Bowl 0.071. Consensus = Veg Ramen, by a clean 2× margin.
- "Not hungry" agent rendered as a faint dotted ring at radius 28 (no arrow, no fill). Pref-vetoed agents get a smaller crimson dotted ring. Avatars-on-vector-tip are simple filled dots in the agent's color.
- No new dependencies. No simulator refactor. No theme-token changes.
