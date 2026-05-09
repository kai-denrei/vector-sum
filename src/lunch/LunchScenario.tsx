// Lunch tab — the third "section" of the Vector × Cohesion publication.
// SVG-based to keep dish labels crisp and reorder simple. Timeline-driven
// animation with always-visible controls and drag-reorder for the agent list.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { C, FONT } from '../shared/theme';
import {
  AGENTS,
  DISHES,
  defaultAgentOrder,
  fmtDeg,
  type Agent,
  type Dish,
} from './menu';
import {
  applyConstraint,
  consensusPick,
  decisionVector,
  resolvePreference,
  type Vec,
} from './engine';

// ─────────────────────────────────────────────────────────────────────────────
// Choreography timeline
// ─────────────────────────────────────────────────────────────────────────────

const ARRIVAL_TIMES = [0.5, 2.0, 3.5, 5.0, 6.5, 8.0, 9.5];
const REVEAL_FEASIBLE_AT = 10.5;
const REVEAL_CONSENSUS_AT = 11.5;
const REVEAL_CAPTION_AT = 12.0;
const TOTAL_DURATION = 13.0;
const ELIM_FLASH_DURATION = 0.4; // seconds — crimson flash + strikethrough fade
const ARRIVAL_SLIDE_DURATION = 0.6;

// ─────────────────────────────────────────────────────────────────────────────
// Share-link encoding (mirrors simulator: #lunch?s=<base64-json>)
// ─────────────────────────────────────────────────────────────────────────────

function safeAtob(s: string): string | null {
  try {
    return atob(s);
  } catch {
    return null;
  }
}

function readOrderFromHash(): number[] | null {
  if (typeof location === 'undefined') return null;
  const h = location.hash || '';
  const q = h.indexOf('?');
  if (q < 0) return null;
  const params = new URLSearchParams(h.slice(q + 1));
  const enc = params.get('s');
  if (!enc) return null;
  const json = safeAtob(enc.replace(/-/g, '+').replace(/_/g, '/'));
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as { order?: number[] };
    if (!Array.isArray(parsed.order)) return null;
    if (parsed.order.length !== AGENTS.length) return null;
    const ids = new Set(AGENTS.map((a) => a.id));
    if (!parsed.order.every((id) => ids.has(id))) return null;
    if (new Set(parsed.order).size !== parsed.order.length) return null;
    return parsed.order;
  } catch {
    return null;
  }
}

function encodeShareLink(order: number[]): string {
  const json = JSON.stringify({ order });
  const b64 = btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const base = `${location.origin}${location.pathname}`;
  return `${base}#lunch?s=${b64}`;
}

function applyOrderIds(ids: number[]): Agent[] {
  // Map from id → AGENT and preserve the requested order.
  const byId = new Map(AGENTS.map((a) => [a.id, a]));
  return ids.map((id) => ({ ...byId.get(id)! }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Geometry helpers — render space rotates so 0° (Pizza) sits at 12 o'clock
// ─────────────────────────────────────────────────────────────────────────────

/** Convert math-convention angle (0° = east, CCW positive) into screen-space
 * coords. We rotate by −90° so dish 0° (Pizza) sits at the top of the ring,
 * and we *invert y* (SVG y grows downward), which also flips the rotation
 * direction so subsequent dishes (60°, 120°…) land going clockwise. */
function toXY(angleRad: number, radius: number): { x: number; y: number } {
  // After our convention: math angle θ → screen point at radius r.
  // x = r * sin(θ), y = -r * cos(θ).
  const x = radius * Math.sin(angleRad);
  const y = -radius * Math.cos(angleRad);
  return { x, y };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export default function LunchScenario() {
  const [order, setOrder] = useState<Agent[]>(() => {
    const ids = readOrderFromHash();
    return ids ? applyOrderIds(ids) : defaultAgentOrder();
  });
  const [t, setT] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const reducedMotionRef = useRef(false);
  const rafRef = useRef(0);
  const lastTickRef = useRef(performance.now());

  // Detect reduced motion once + on change
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedMotionRef.current = mq.matches;
    };
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // Animation timeline
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let nextTick = last;
    const loop = (now: number) => {
      const targetFps = reducedMotionRef.current ? 15 : 60;
      const minDelta = 1000 / targetFps;
      if (now - nextTick < minDelta) {
        raf = requestAnimationFrame(loop);
        return;
      }
      nextTick = now;
      const dt = (now - last) / 1000;
      last = now;
      if (!paused) {
        setT((prev) => Math.min(prev + dt, TOTAL_DURATION));
      }
      raf = requestAnimationFrame(loop);
    };
    rafRef.current = raf = requestAnimationFrame(loop);
    lastTickRef.current = last;
    return () => cancelAnimationFrame(raf);
  }, [paused]);

  // Step + replay controls
  const replay = useCallback(() => {
    setT(0);
    setPaused(false);
  }, []);

  const stepOnce = useCallback(() => {
    if (!paused) return;
    // Find the next arrival time strictly after current t and jump to it.
    const next = ARRIVAL_TIMES.find((time) => time > t + 0.01);
    if (next != null) {
      setT(Math.min(next + 0.5, TOTAL_DURATION));
    } else {
      setT(TOTAL_DURATION);
    }
  }, [paused, t]);

  // Compute the simulation state at the current t
  const sim = useMemo(() => {
    // Determine how many agents have "arrived" (vector + side-effects committed).
    // An agent's side effects + vector are committed once their arrival time has elapsed.
    let feasible: Dish[] = [...DISHES];
    const vectors: Vec[] = [];
    const arrived: number[] = []; // agentIdx[]
    const elimEventTimes: Record<number, number> = {}; // dishId → time of elimination
    const arrivalProgress: number[] = []; // 0..1 per agent, 1 = fully arrived

    for (let i = 0; i < order.length; i++) {
      const at = ARRIVAL_TIMES[i];
      const progress = Math.min(1, Math.max(0, (t - at) / ARRIVAL_SLIDE_DURATION));
      arrivalProgress[i] = progress;
      if (t < at) continue;
      // Commit at arrival start (t >= at): apply constraint, build vector
      const eliminated = applyConstraint(feasible, order[i]);
      if (eliminated.length) {
        feasible = feasible.filter((d) => !eliminated.includes(d.id));
        for (const id of eliminated) elimEventTimes[id] = at;
      }
      const v = resolvePreference(order[i], feasible);
      vectors.push(v);
      arrived.push(i);
    }
    const decision = decisionVector(vectors);
    const consensus = consensusPick(decision, feasible);
    return { feasible, vectors, arrived, elimEventTimes, decision, consensus, arrivalProgress };
  }, [order, t]);

  // Share link
  const onCopyLink = useCallback(async () => {
    const link = encodeShareLink(order.map((a) => a.id));
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt('Copy this link:', link);
    }
  }, [order]);

  // Reorder (with replay)
  const onReorder = useCallback((from: number, to: number) => {
    setOrder((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setT(0); // restart from scratch with the new ordering
  }, []);

  return (
    <div style={styles.shell}>
      {/* Eyebrow */}
      <div style={styles.eyebrowRow}>
        <span style={styles.sectionEyebrow}>§ III</span>
        <span style={styles.sectionTitle}>Lunch</span>
        <span style={styles.sectionDek}>decision-paralysis at the smallest scale</span>
      </div>

      {/* Toolbar */}
      <div style={styles.toolbar}>
        <button onClick={replay} className="vcs-btn vcs-tap" style={styles.iconBtn}>
          ▶ replay
        </button>
        <button
          onClick={() => setPaused((p) => !p)}
          className="vcs-btn vcs-tap"
          style={styles.iconBtn}
        >
          {paused ? '▶ resume' : '⏸ pause'}
        </button>
        <button
          onClick={stepOnce}
          className="vcs-btn vcs-tap"
          style={{ ...styles.iconBtn, opacity: paused ? 1 : 0.5 }}
          disabled={!paused}
          title="Step to next agent (paused only)"
        >
          ›‖ step
        </button>
        <div style={{ flex: 1 }} />
        <button
          onClick={onCopyLink}
          className="vcs-btn vcs-tap"
          style={styles.iconBtn}
          aria-label="Copy share link"
        >
          {copied ? '✓ copied' : '⎘ copy link'}
        </button>
      </div>

      {/* Main two-column area */}
      <div style={styles.main} data-lunch-main>
        {/* LEFT: SVG ring */}
        <div style={styles.canvasCol}>
          <RingCanvas
            order={order}
            t={t}
            sim={sim}
            reducedMotion={reducedMotionRef.current}
          />
          <Caption visible={t >= REVEAL_CAPTION_AT} />
        </div>

        {/* RIGHT (or BELOW on mobile): HUD + agent list */}
        <div style={styles.sideCol}>
          <HUD order={order} sim={sim} t={t} />
          <AgentList order={order} sim={sim} onReorder={onReorder} t={t} />
        </div>
      </div>

      {/* Lunch-specific footer line */}
      <div style={styles.outro}>
        The same vector logic, applied at the smallest possible scale. The geometry
        holds; only the semantics change.
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SVG ring + animation
// ─────────────────────────────────────────────────────────────────────────────

type SimState = ReturnType<typeof simStateShape>;
function simStateShape() {
  // type-only helper
  return {
    feasible: [] as Dish[],
    vectors: [] as Vec[],
    arrived: [] as number[],
    elimEventTimes: {} as Record<number, number>,
    decision: { angle: 0, magnitude: 0 } as Vec,
    consensus: null as number | null,
    arrivalProgress: [] as number[],
  };
}

function RingCanvas({
  order,
  t,
  sim,
  reducedMotion,
}: {
  order: Agent[];
  t: number;
  sim: SimState;
  reducedMotion: boolean;
}) {
  const VIEW = 600;
  const cx = VIEW / 2;
  const cy = VIEW / 2;
  const R = 200; // dish ring radius
  const labelR = R + 38;
  const decisionScale = R * 0.95; // map decision magnitude (max 1) onto ring

  // Title visibility: only at t < 0.5 (before agent 1)
  const titleAlpha = Math.max(0, 1 - Math.max(0, t - 0.4) * 4);

  return (
    <div style={styles.canvasWrap} data-lunch-canvas>
      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        style={styles.svg}
        role="img"
        aria-label="Lunch decision ring — six dishes around the perimeter; agent vectors point inward"
      >
        <defs>
          <marker
            id="arrow-amber"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={C.amberBright} />
          </marker>
          <marker
            id="arrow-amber-dim"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={C.amberDim} />
          </marker>
        </defs>

        {/* dim outer guide ring */}
        <circle cx={cx} cy={cy} r={R + 12} fill="none" stroke={C.borderSoft} strokeWidth={1} />

        {/* dish ring */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={C.borderSoft} strokeWidth={0.6} strokeDasharray="2 4" />

        {/* dishes (positions + labels) */}
        {DISHES.map((d) => {
          const eliminated = sim.elimEventTimes[d.id] != null;
          const elimAt = sim.elimEventTimes[d.id];
          const elimAge = eliminated ? Math.max(0, t - elimAt) : 0;
          // Flash: 0 → 0.6 → 0 over ELIM_FLASH_DURATION
          let flashAlpha = 0;
          if (eliminated && !reducedMotion && elimAge < ELIM_FLASH_DURATION) {
            const p = elimAge / ELIM_FLASH_DURATION;
            flashAlpha = Math.sin(p * Math.PI) * 0.6;
          }
          // Label fade after flash
          const labelAlpha = eliminated
            ? Math.max(0.3, 1 - elimAge * 2)
            : 1;
          const tickAlpha = eliminated
            ? Math.max(0.3, 1 - elimAge * 2)
            : 1;
          const isFeasible = sim.feasible.some((f) => f.id === d.id);
          // Pulse + consensus highlight
          const pulseAt = t >= REVEAL_FEASIBLE_AT && t < REVEAL_CONSENSUS_AT && isFeasible;
          const pulse = pulseAt ? 0.5 + 0.5 * Math.sin((t - REVEAL_FEASIBLE_AT) * 6) : 0;
          const isConsensus = sim.consensus === d.id && t >= REVEAL_CONSENSUS_AT;
          const isOtherFeasible = isFeasible && t >= REVEAL_CONSENSUS_AT && !isConsensus;

          const angleRad = (d.angleDeg * Math.PI) / 180;
          const tick = toXY(angleRad, R);
          const tickInner = toXY(angleRad, R - 8);
          const labelPos = toXY(angleRad, labelR);

          let dishColor = eliminated
            ? `rgba(194, 96, 79, ${0.3 + 0.2 * (1 - Math.min(1, elimAge))})`
            : isConsensus
              ? C.amberBright
              : isOtherFeasible
                ? C.tealDim
                : '#bfa66b'; // ochre
          const tickColor = eliminated
            ? C.crimsonDim
            : isConsensus
              ? C.amberBright
              : isFeasible && pulseAt
                ? `rgba(108, 196, 182, ${0.5 + 0.5 * pulse})`
                : '#bfa66b';

          return (
            <g key={d.id}>
              {/* radial tick */}
              <line
                x1={cx + tickInner.x}
                y1={cy + tickInner.y}
                x2={cx + tick.x}
                y2={cy + tick.y}
                stroke={tickColor}
                strokeWidth={isConsensus ? 2.5 : 1.5}
                opacity={tickAlpha}
              />
              {/* dish dot */}
              <circle
                cx={cx + tick.x}
                cy={cy + tick.y}
                r={isConsensus ? 6 : 3.5}
                fill={tickColor}
                opacity={tickAlpha}
              />
              {/* crimson elimination flash */}
              {flashAlpha > 0 && (
                <circle
                  cx={cx + tick.x}
                  cy={cy + tick.y}
                  r={14}
                  fill="none"
                  stroke={C.crimson}
                  strokeWidth={2}
                  opacity={flashAlpha}
                />
              )}
              {/* dish label */}
              <text
                x={cx + labelPos.x}
                y={cy + labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={dishColor}
                opacity={labelAlpha}
                style={{
                  fontFamily: FONT.serif,
                  fontStyle: 'italic',
                  fontSize: isConsensus ? 17 : 13.5,
                  fontWeight: isConsensus ? 500 : 400,
                  textDecoration: eliminated ? 'line-through' : 'none',
                  transition: 'font-size 220ms ease',
                }}
              >
                {d.name}
              </text>
            </g>
          );
        })}

        {/* origin dot */}
        <circle cx={cx} cy={cy} r={2.5} fill={C.amberBright} />

        {/* agent vectors */}
        {order.map((a, i) => {
          const arrived = sim.arrived.includes(i);
          if (!arrived) return null;
          const progress = sim.arrivalProgress[i];
          const eased = easeOutCubic(progress);
          const v = sim.vectors[sim.arrived.indexOf(i)];

          // For "not hungry" / null: render a dotted ring (no vector arrow)
          if (a.kind === 'null') {
            return (
              <g key={a.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={28}
                  fill="none"
                  stroke={a.color}
                  strokeWidth={1}
                  strokeDasharray="2 4"
                  opacity={0.55 * eased}
                />
              </g>
            );
          }

          if (v.magnitude < 1e-9) {
            // Vetoed preference: render a faint crimson dotted segment.
            return (
              <g key={a.id} opacity={0.5 * eased}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={22}
                  fill="none"
                  stroke={C.crimsonDim}
                  strokeWidth={0.8}
                  strokeDasharray="2 3"
                />
              </g>
            );
          }

          const len = R * 0.78 * eased;
          const tip = toXY(v.angle, len);
          return (
            <g key={a.id}>
              <line
                x1={cx}
                y1={cy}
                x2={cx + tip.x}
                y2={cy + tip.y}
                stroke={a.color}
                strokeWidth={1.4}
                opacity={0.85}
              />
              {/* small arrowhead via polygon */}
              <Arrowhead x={cx + tip.x} y={cy + tip.y} angle={v.angle} color={a.color} size={6} />
              {/* tiny avatar circle at the tip */}
              <circle cx={cx + tip.x} cy={cy + tip.y} r={3.2} fill={a.color} />
            </g>
          );
        })}

        {/* decision vector */}
        {sim.decision.magnitude > 1e-9 && (() => {
          const len = sim.decision.magnitude * decisionScale * 1.6;
          const clamp = Math.min(R * 0.92, len);
          const tip = toXY(sim.decision.angle, clamp);
          return (
            <g>
              <line
                x1={cx}
                y1={cy}
                x2={cx + tip.x}
                y2={cy + tip.y}
                stroke={C.amberBright}
                strokeWidth={3.5}
              />
              <Arrowhead x={cx + tip.x} y={cy + tip.y} angle={sim.decision.angle} color={C.amberBright} size={11} />
            </g>
          );
        })()}

        {/* Title overlay (t < 0.5) */}
        {titleAlpha > 0.01 && (
          <text
            x={cx}
            y={cy - 8}
            textAnchor="middle"
            fill={C.text}
            opacity={titleAlpha}
            style={{
              fontFamily: FONT.serif,
              fontStyle: 'italic',
              fontSize: 22,
              fontWeight: 300,
            }}
          >
            what should we eat?
          </text>
        )}
      </svg>
    </div>
  );
}

function Arrowhead({
  x,
  y,
  angle,
  color,
  size,
}: {
  x: number;
  y: number;
  angle: number;
  color: string;
  size: number;
}) {
  // SVG y is flipped; when we converted via toXY we used (sin, -cos), so to
  // orient the arrowhead so it points along the screen vector, we rotate the
  // polygon by the *screen* angle = atan2(y_screen_dir, x_screen_dir) where
  // x_dir = sin(angle), y_dir = -cos(angle). Equivalent: angle - 90°.
  const screenAngleDeg = (angle * 180) / Math.PI - 90;
  const points = `0,0 ${-size},${-size * 0.55} ${-size * 0.7},0 ${-size},${size * 0.55}`;
  return (
    <polygon
      points={points}
      fill={color}
      transform={`translate(${x},${y}) rotate(${screenAngleDeg})`}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// HUD
// ─────────────────────────────────────────────────────────────────────────────

function HUD({ order, sim, t }: { order: Agent[]; sim: SimState; t: number }) {
  const consensusDish = sim.consensus != null ? DISHES.find((d) => d.id === sim.consensus) : null;
  const showConsensus = t >= REVEAL_CONSENSUS_AT;
  return (
    <div style={styles.hud}>
      <div style={styles.hudRow}>
        <span style={styles.hudLabel}>agents present</span>
        <span style={styles.hudValue}>
          {sim.arrived.length} / {order.length}
        </span>
      </div>
      <div style={styles.hudRow}>
        <span style={styles.hudLabel}>θ decision</span>
        <span style={styles.hudValue}>
          {sim.decision.magnitude > 1e-9 ? fmtDeg(sim.decision.angle) : '—'}
        </span>
      </div>
      <div style={styles.hudRow}>
        <span style={styles.hudLabel}>‖v‖ decision</span>
        <span style={styles.hudValue}>{sim.decision.magnitude.toFixed(3)}</span>
      </div>
      <div style={styles.hudRow}>
        <span style={styles.hudLabel}>feasible dishes</span>
        <span style={styles.hudValue}>
          {sim.feasible.length} / {DISHES.length}
        </span>
      </div>
      <div style={styles.hudRow}>
        <span style={styles.hudLabel}>consensus pick</span>
        <span
          style={{
            ...styles.hudValue,
            color: showConsensus && consensusDish ? C.amberBright : C.textFaint,
            fontFamily: FONT.serif,
            fontStyle: 'italic',
          }}
        >
          {showConsensus && consensusDish ? consensusDish.name : '—'}
        </span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Drag-reorder agent list
// ─────────────────────────────────────────────────────────────────────────────

function AgentList({
  order,
  sim,
  onReorder,
  t,
}: {
  order: Agent[];
  sim: SimState;
  onReorder: (from: number, to: number) => void;
  t: number;
}) {
  const [dragging, setDragging] = useState<{ from: number; y: number; offsetY: number } | null>(
    null,
  );
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const longPressTimer = useRef<number | null>(null);

  const startDrag = useCallback((from: number, clientY: number, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setDragging({ from, y: clientY, offsetY: clientY - rect.top });
    setHoverIdx(from);
  }, []);

  const onPointerDown = (i: number) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      // Only start drag if the user grabs the handle area; the whole row
      // is the handle for simplicity, so just start on pointerdown.
      startDrag(i, e.clientY, e.currentTarget);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    } else {
      // Touch: long-press to grab
      const target = e.currentTarget;
      const clientY = e.clientY;
      longPressTimer.current = window.setTimeout(() => {
        startDrag(i, clientY, target);
        try {
          target.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }, 320);
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (longPressTimer.current != null) {
      // Cancel pending long-press if the finger moves before grab
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    if (!dragging) return;
    setDragging((prev) => (prev ? { ...prev, y: e.clientY } : prev));
    // Determine hovered index by checking item bounding boxes
    const refs = itemRefs.current;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let k = 0; k < refs.length; k++) {
      const el = refs[k];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      const dist = Math.abs(e.clientY - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = k;
      }
    }
    setHoverIdx(bestIdx);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (longPressTimer.current != null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    if (!dragging) return;
    const to = hoverIdx ?? dragging.from;
    if (to !== dragging.from) onReorder(dragging.from, to);
    setDragging(null);
    setHoverIdx(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  return (
    <div style={styles.agentListWrap}>
      <div style={styles.cardEyebrow}>AGENT QUEUE · drag to reorder</div>
      <div
        style={styles.agentList}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {order.map((a, i) => {
          const arrived = sim.arrived.includes(i);
          const v = arrived ? sim.vectors[sim.arrived.indexOf(i)] : null;
          const vetoed = arrived && a.kind !== 'null' && (v?.magnitude ?? 0) < 1e-9;
          const isDragging = dragging?.from === i;
          const isHover = hoverIdx === i && dragging != null && dragging.from !== i;
          return (
            <div
              key={a.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              style={{
                ...styles.agentRow,
                ...(arrived ? {} : styles.agentRowPending),
                ...(isDragging ? styles.agentRowDragging : {}),
                ...(isHover ? styles.agentRowHoverTarget : {}),
              }}
              onPointerDown={onPointerDown(i)}
              role="button"
              aria-label={`Agent ${i + 1}: ${a.name}`}
            >
              <span style={styles.agentHandle} aria-hidden>
                ⋮⋮
              </span>
              <span
                style={{
                  ...styles.agentDot,
                  background: a.color,
                  borderStyle: a.kind === 'null' ? 'dotted' : 'solid',
                  borderColor: a.color,
                }}
              />
              <div style={styles.agentTextCol}>
                <div style={styles.agentName}>{a.name}</div>
                <div style={styles.agentSub}>
                  {a.preferenceLabel}
                  {vetoed && <span style={styles.agentVetoed}> · preference vetoed</span>}
                  {a.constraint && (
                    <span style={styles.agentConstraint}>
                      {' · '}
                      {a.constraint.kind === 'requireTag'
                        ? `requires ${a.constraint.tag}`
                        : `forbids ${a.constraint.tag}`}
                    </span>
                  )}
                </div>
              </div>
              <span style={styles.agentIdx}>{i + 1}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Caption
// ─────────────────────────────────────────────────────────────────────────────

function Caption({ visible }: { visible: boolean }) {
  return (
    <div
      style={{
        ...styles.caption,
        opacity: visible ? 1 : 0,
        transform: `translateY(${visible ? 0 : 6}px)`,
        transition: 'opacity 600ms ease, transform 600ms ease',
      }}
      aria-hidden={!visible}
    >
      7 voices, 2 vetoes, 4 dishes off the menu. The group settles on a dish
      nobody actually asked for. This is coordination cost at the smallest scale.
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles: Record<string, CSSProperties> = {
  shell: {
    color: C.text,
    background: C.bg,
    padding: '32px clamp(16px, 4vw, 40px) 16px',
    maxWidth: 1280,
    margin: '0 auto',
  },
  eyebrowRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 14,
    marginBottom: 18,
  },
  sectionEyebrow: {
    fontFamily: FONT.mono,
    fontSize: 11,
    letterSpacing: '0.22em',
    color: C.amber,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    fontFamily: FONT.serif,
    fontStyle: 'italic',
    fontSize: 'clamp(24px, 3.4vw, 34px)',
    color: C.text,
    fontWeight: 400,
  },
  sectionDek: {
    fontFamily: FONT.serif,
    fontStyle: 'italic',
    fontSize: 14,
    color: C.textDim,
  },
  toolbar: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
    padding: '10px 0 14px',
    borderBottom: `1px solid ${C.borderSoft}`,
    marginBottom: 18,
    alignItems: 'center',
  },
  iconBtn: {
    background: 'transparent',
    border: `1px solid ${C.border}`,
    color: C.textDim,
    fontFamily: FONT.mono,
    fontSize: 11.5,
    letterSpacing: '0.1em',
    padding: '7px 11px',
    cursor: 'pointer',
    minHeight: 36,
  },
  main: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.4fr) minmax(280px, 1fr)',
    gap: 28,
    alignItems: 'start',
  },
  canvasCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    minWidth: 0,
  },
  canvasWrap: {
    width: '100%',
    aspectRatio: '1 / 1',
    maxHeight: 'min(70vh, 100vw)',
    background: C.panelInner,
    border: `1px solid ${C.borderSoft}`,
  },
  svg: {
    display: 'block',
    width: '100%',
    height: '100%',
  },
  caption: {
    fontFamily: FONT.serif,
    fontStyle: 'italic',
    fontSize: 14.5,
    lineHeight: 1.55,
    color: C.text,
    padding: '14px 4px 6px',
    borderLeft: `2px solid ${C.amberDim}`,
    paddingLeft: 14,
    marginTop: 6,
    minHeight: 60,
  },
  sideCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
    minWidth: 0,
  },
  hud: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  hudRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
  },
  hudLabel: {
    fontFamily: FONT.mono,
    fontSize: 10.5,
    letterSpacing: '0.16em',
    color: C.textFaint,
    textTransform: 'uppercase',
  },
  hudValue: {
    fontFamily: FONT.mono,
    fontSize: 13,
    color: C.text,
    fontVariantNumeric: 'tabular-nums',
  },
  agentListWrap: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    padding: '14px 14px 16px',
  },
  cardEyebrow: {
    fontFamily: FONT.mono,
    fontSize: 10,
    letterSpacing: '0.22em',
    color: C.textFaint,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  agentList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  agentRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    background: C.panelInner,
    border: `1px solid ${C.borderSoft}`,
    cursor: 'grab',
    userSelect: 'none',
    touchAction: 'none',
    minHeight: 44,
  },
  agentRowPending: {
    opacity: 0.55,
  },
  agentRowDragging: {
    background: C.bg,
    borderColor: C.amberDim,
    boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
    cursor: 'grabbing',
  },
  agentRowHoverTarget: {
    borderTop: `2px solid ${C.amber}`,
  },
  agentHandle: {
    fontFamily: FONT.mono,
    fontSize: 12,
    color: C.textFaint,
    letterSpacing: '-0.1em',
    width: 14,
  },
  agentDot: {
    width: 10,
    height: 10,
    borderRadius: '50%',
    border: '1px solid transparent',
    flexShrink: 0,
  },
  agentTextCol: {
    flex: 1,
    minWidth: 0,
  },
  agentName: {
    fontFamily: FONT.mono,
    fontSize: 12,
    color: C.text,
    letterSpacing: '0.04em',
  },
  agentSub: {
    fontFamily: FONT.mono,
    fontSize: 10.5,
    color: C.textDim,
    marginTop: 2,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  agentConstraint: {
    color: C.crimson,
  },
  agentVetoed: {
    color: C.crimson,
  },
  agentIdx: {
    fontFamily: FONT.mono,
    fontSize: 11,
    color: C.textFaint,
    width: 16,
    textAlign: 'right',
  },
  outro: {
    fontFamily: FONT.serif,
    fontStyle: 'italic',
    fontSize: 13.5,
    color: C.textDim,
    lineHeight: 1.55,
    maxWidth: 720,
    margin: '36px auto 8px',
    textAlign: 'center',
    padding: '20px 14px 0',
    borderTop: `1px solid ${C.borderSoft}`,
  },
};
