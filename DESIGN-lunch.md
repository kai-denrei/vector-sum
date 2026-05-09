# DESIGN: Lunch tab — decision-paralysis vignette

A third tab in the Vector ✕ Cohesion app demonstrating how individual preferences and dietary constraints compose (and fail to compose) into a group decision. The same vector grammar as the polity simulator, applied at the smallest possible scale.

Owner-approved: 2026-05-09. Implementation owner: PM agent.

---

## 1. Architecture

- New tab `#lunch` next to `#simulator` and `#philosophy`.
- New folder `src/lunch/` with three files:
  - `LunchScenario.tsx` — component, animation loop, controls
  - `menu.ts` — dish + agent data
  - `engine.ts` — vector sum, constraint elimination, consensus pick
- Reuses `src/shared/theme.ts`, `src/shared/Header.tsx`, `src/shared/Footer.tsx`.
- No new dependencies. Pure React + the existing canvas / SVG patterns.

## 2. Vector space

### Menu (clockwise from 12 o'clock, fixed)

| # | Dish | Angle | Tags |
|---|---|---|---|
| 1 | Margherita Pizza | 0°   | vegetarian (dairy) |
| 2 | Sushi Set        | 60°  | fish |
| 3 | Hamburger        | 120° | beef |
| 4 | Tonkotsu Ramen   | 180° | pork |
| 5 | Vegetarian Ramen | 240° | vegan |
| 6 | Buddha Bowl      | 300° | vegan |

Each dish carries `tags: ('vegan' | 'vegetarian' | 'fish' | 'beef' | 'pork')[]`. Constraints work by tag, not by dish identity.

### Agents (arrival order, fixed)

| # | Person          | Type                  | Vector behavior |
|---|-----------------|-----------------------|-----------------|
| 1 | "Pizza"         | preference            | → Pizza (0°), magnitude 1.0 |
| 2 | "Sushi"         | preference            | → Sushi (60°), magnitude 1.0 |
| 3 | "Not hungry"    | null                  | zero vector — rendered as a faint dotted ring to show presence |
| 4 | "Hamburger"     | preference            | → Hamburger (120°), magnitude 1.0 |
| 5 | "Strict vegan"  | constraint + pref     | eliminates dishes with `pork`/`beef`/`fish`/`vegetarian` tags (anything not strictly vegan); vector → centroid of remaining vegan dishes |
| 6 | "Ramen"         | preference            | → whichever ramen is still feasible (Veg Ramen after #5) |
| 7 | "Can't eat pork"| constraint + pref     | eliminates `pork` tag (already gone); vector → centroid of remaining non-pork dishes |

Constraints are **set-restrictive**: once a constraint agent arrives, the eliminated dishes are off the menu for *every* downstream agent's preference resolution. A preference agent whose preferred dish has been eliminated falls back to the dish in the same category that is still feasible. If no fallback exists, the agent contributes a zero vector and is annotated "preference vetoed."

### Decision vector & consensus pick

- **Decision vector** = mean of all agent vectors (zero-vectors included in the denominator — they shrink the per-capita result, which is the point).
- **Consensus pick** = the still-feasible dish maximizing `cos(dishAngle − decisionVectorAngle) × |decisionVector|`. Ties: pick the lower-indexed dish.
- If the feasible set is empty: caption reads *"Nothing left on the menu. Send everyone home hungry."* (Won't happen in the canned scenario but the engine handles it.)

## 3. Choreography (~12 s total, auto-play)

| t (s) | Beat |
|-------|------|
| 0.0 | Empty amber ring, 6 dish labels around the perimeter (dimmed). Title overlay: "what should we eat?" |
| 0.5 | Agent 1 ("Pizza") slides in from outside the ring; name + vector draw together; decision vector = Pizza vector |
| 2.0 | Agent 2 ("Sushi") arrives; decision vector recomputes |
| 3.5 | Agent 3 ("Not hungry") arrives as faint dotted ring; decision vector magnitude *drops* (denominator grew, numerator didn't) |
| 5.0 | Agent 4 ("Hamburger") arrives |
| 6.5 | Agent 5 ("Strict vegan") arrives — **dramatic moment**: 4 dishes (Pizza, Sushi, Hamburger, Tonkotsu) flash crimson and fade; vegan vector resolves to centroid of {Veg Ramen, Buddha Bowl} ≈ 270° |
| 8.0 | Agent 6 ("Ramen") arrives; tonkotsu is gone, so vector resolves to Veg Ramen (240°) |
| 9.5 | Agent 7 ("Can't eat pork") arrives — minor crimson flash on tonkotsu (already gone, marked as redundant constraint in caption); vector → centroid of non-pork remaining (≈270°) |
| 10.5 | Feasible dishes (Veg Ramen, Buddha Bowl) pulse amber |
| 11.5 | Consensus pick (highest projection onto decision vector — Veg Ramen) goes bright amber; other feasible dish dims back |
| 12.0 | Caption fades in: *"7 voices, 2 vetoes, 4 dishes off the menu. The group settles on a dish nobody actually asked for. This is coordination cost at the smallest scale."* |
| 12.0+ | "▶ replay" appears |

### Controls (always visible)

- **▶ replay** — restart from t=0
- **⏸ pause / ▶ resume** — freeze the loop
- **›‖ step** — when paused, advance one agent
- **drag-reorder** — re-order the 7 agents (drag handles in a small list below the canvas); replay shows the new order. **Decision-paralysis insight is the default**, but other orderings produce different outcomes — discovery is the point.

### Live HUD (right side or below the ring on mobile)

- Agents present (1–7), their preferences, eliminated indicator
- Decision vector: angle θ, magnitude ‖v‖
- Feasible set count
- Consensus pick (once revealed)

## 4. Cohesion with existing app

- **Palette**: amber = system / decision vector; crimson = vetoes & eliminations; teal = feasible / consensus; ochre = dish ring labels.
- **Fonts**: Fraunces for the caption + dish names; Plex Mono for agent names + θ/‖v‖ readouts; Plex Sans for the tab title.
- **Header & footer**: same shared `<Header>` and `<Footer>` components as the other tabs.
- **Share link**: `#lunch?s=<base64 agent order>` — same encoding pattern as the simulator's `#simulator?s=…`.
- **Footer prose tie-in**: *"The same vector logic, applied at the smallest possible scale. The geometry holds; only the semantics change."*

## 5. Mobile

- Below `860px`: ring shrinks to fit viewport width; agent list + HUD stack below the canvas; controls remain reachable.
- Touch reorder (long-press to grab) for the agent list.
- Animation respects `prefers-reduced-motion`: drops to ~15 fps and skips the crimson elimination flash (just fades).

## 6. PWA

- Tab is part of the precached app shell — works offline once installed.
- Update toast already wired globally; no per-tab work.

## 7. Out of scope for v1

- Drag in custom agents / custom dishes
- Constraint types beyond vegan + no-pork (no "halal", "kosher", "no shellfish", etc.)
- Multi-round (someone changes their mind under social pressure)
- Sound effects
- Tests

## 8. Done = …

- `npm run build` succeeds
- `npm run dev` serves `/` and tab `#lunch` renders the canned auto-play sequence
- Drag-reorder works on desktop and mobile
- Consensus pick lands on Veg Ramen with the canned order
- Mobile layout below 860 px doesn't overflow
- Caption text is exactly as specified
- A new entry in `DECISIONS.md` for any small calls the PM made along the way

---

*Vector ✕ Cohesion · Lunch tab · v0.1 design*
