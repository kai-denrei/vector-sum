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
