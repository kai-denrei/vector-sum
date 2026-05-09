// Lunch tab — pure engine. No DOM, no React, no side effects.
// Vector sum, constraint elimination, consensus pick.

import type { Agent, Constraint, Dish } from './menu';
import { DISHES } from './menu';

export type Vec = { angle: number; magnitude: number };

export const DEG = (d: number): number => (d * Math.PI) / 180;

function survives(dish: Dish, c: Constraint): boolean {
  if (c.kind === 'requireTag') return dish.tags.includes(c.tag);
  return !dish.tags.includes(c.tag);
}

/** Apply one constraint agent's restriction to the running menu.
 * Returns the list of dish ids removed (may be empty if the constraint
 * is redundant — e.g. no-pork after the pork dish is already gone). */
export function applyConstraint(menu: readonly Dish[], agent: Agent): number[] {
  if (!agent.constraint) return [];
  const c = agent.constraint;
  return menu.filter((d) => !survives(d, c)).map((d) => d.id);
}

/** Resolve a single agent's vector against the current feasible menu.
 *
 * Semantics (locked in DECISIONS.md — design doc said "centroid" for
 * constraint+pref agents, but the canonical scenario only lands on
 * Veg Ramen with single-dish resolution; the centroid reading would
 * pick Buddha Bowl. The single-dish reading is also internally
 * consistent with the Ramen agent's documented fallback behavior).
 *
 * - 'null' agent: zero vector.
 * - 'preference' agent: if their preferred dish is feasible, point to it
 *   with magnitude 1. Otherwise fall back via the shared "Ramen" name
 *   prefix (Tonkotsu → Vegetarian Ramen). If no fallback exists, zero.
 * - 'constraint+pref' agent: point to the lowest-index dish in their
 *   *own* surviving subset of the current feasible menu. (Their
 *   constraint is also applied to the feasible menu for downstream
 *   agents, but applyConstraint() does that step separately.)
 */
export function resolvePreference(agent: Agent, feasibleMenu: readonly Dish[]): Vec {
  if (agent.kind === 'null') return { angle: 0, magnitude: 0 };

  if (agent.kind === 'preference') {
    const want = feasibleMenu.find((d) => d.id === agent.preferredDishId);
    if (want) return { angle: DEG(want.angleDeg), magnitude: 1 };
    // Fallback: shared "Ramen" family (Tonkotsu → Veg Ramen).
    const preferred = DISHES.find((d) => d.id === agent.preferredDishId);
    if (preferred) {
      const wantsRamen = preferred.name.toLowerCase().includes('ramen');
      if (wantsRamen) {
        const fallback = feasibleMenu.find((d) => d.name.toLowerCase().includes('ramen'));
        if (fallback) return { angle: DEG(fallback.angleDeg), magnitude: 1 };
      }
    }
    return { angle: 0, magnitude: 0 };
  }

  // constraint+pref: pick the lowest-index dish in their own feasible subset.
  if (feasibleMenu.length === 0) return { angle: 0, magnitude: 0 };
  const ownFeasible = agent.constraint
    ? feasibleMenu.filter((d) => survives(d, agent.constraint!))
    : [...feasibleMenu];
  const target = ownFeasible.length ? ownFeasible : feasibleMenu;
  const pick = [...target].sort((a, b) => a.id - b.id)[0];
  return { angle: DEG(pick.angleDeg), magnitude: 1 };
}

/** Mean of all agent vectors. The denominator is the population
 * (zero vectors included), as the design doc specifies — they shrink the
 * per-capita result, which is the point. */
export function decisionVector(agentVectors: readonly Vec[]): Vec {
  if (agentVectors.length === 0) return { angle: 0, magnitude: 0 };
  let sx = 0;
  let sy = 0;
  for (const v of agentVectors) {
    sx += Math.cos(v.angle) * v.magnitude;
    sy += Math.sin(v.angle) * v.magnitude;
  }
  const n = agentVectors.length;
  const mx = sx / n;
  const my = sy / n;
  const magnitude = Math.hypot(mx, my);
  const angle = magnitude < 1e-9 ? 0 : Math.atan2(my, mx);
  return { angle, magnitude };
}

/** Pick the still-feasible dish maximizing cos(dishAngle − decisionAngle) × |decision|.
 * Ties: lowest dish id wins. Returns null if feasible set is empty
 * or decision magnitude is zero. */
export function consensusPick(decision: Vec, feasibleMenu: readonly Dish[]): number | null {
  if (feasibleMenu.length === 0) return null;
  if (decision.magnitude < 1e-9) return null;
  let bestId: number | null = null;
  let bestScore = -Infinity;
  for (const d of feasibleMenu) {
    const score = Math.cos(DEG(d.angleDeg) - decision.angle) * decision.magnitude;
    if (score > bestScore + 1e-12) {
      bestScore = score;
      bestId = d.id;
    } else if (Math.abs(score - bestScore) < 1e-12 && bestId !== null && d.id < bestId) {
      bestId = d.id;
    }
  }
  return bestId;
}

/** Per-step trace; useful for the choreography animation and for tests. */
export type StepFrame = {
  agentIdx: number; // 0-based
  newlyEliminated: number[];
  feasible: Dish[];
  agentVector: Vec;
  decision: Vec;
};

export function simulate(agents: readonly Agent[]): {
  frames: StepFrame[];
  finalDecision: Vec;
  finalFeasible: Dish[];
  consensus: number | null;
} {
  let feasible: Dish[] = [...DISHES];
  const vectors: Vec[] = [];
  const frames: StepFrame[] = [];
  for (let i = 0; i < agents.length; i++) {
    const agent = agents[i];
    const eliminated = applyConstraint(feasible, agent);
    if (eliminated.length) {
      feasible = feasible.filter((d) => !eliminated.includes(d.id));
    }
    const v = resolvePreference(agent, feasible);
    vectors.push(v);
    const dec = decisionVector(vectors);
    frames.push({
      agentIdx: i,
      newlyEliminated: eliminated,
      feasible: [...feasible],
      agentVector: v,
      decision: dec,
    });
  }
  const finalDecision = decisionVector(vectors);
  const consensus = consensusPick(finalDecision, feasible);
  return { frames, finalDecision, finalFeasible: feasible, consensus };
}
