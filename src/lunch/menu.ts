// Lunch tab — menu + agents (data only). Pure data; engine logic lives in engine.ts.

import { C } from '../shared/theme';

export type DishTag = 'vegan' | 'vegetarian' | 'fish' | 'beef' | 'pork';

export type Dish = {
  id: number;
  name: string;
  /** Angle in degrees, math convention: 0° = east. Renderer rotates so the
   * first dish (Pizza) sits at 12 o'clock. Stored as integer degrees;
   * engine converts to radians. */
  angleDeg: number;
  tags: DishTag[];
};

/** Six dishes, clockwise from 12 o'clock at 60° intervals. */
export const DISHES: readonly Dish[] = [
  { id: 1, name: 'Margherita Pizza', angleDeg: 0,   tags: ['vegetarian'] },
  { id: 2, name: 'Sushi Set',        angleDeg: 60,  tags: ['fish'] },
  { id: 3, name: 'Hamburger',        angleDeg: 120, tags: ['beef'] },
  { id: 4, name: 'Tonkotsu Ramen',   angleDeg: 180, tags: ['pork'] },
  { id: 5, name: 'Vegetarian Ramen', angleDeg: 240, tags: ['vegan', 'vegetarian'] },
  { id: 6, name: 'Buddha Bowl',      angleDeg: 300, tags: ['vegan', 'vegetarian'] },
] as const;

export type AgentKind = 'preference' | 'constraint+pref' | 'null';

/** A constraint can be expressed as either:
 * - 'requireTag': dish must have this tag (e.g. vegan must include 'vegan')
 * - 'forbidTag':  dish must not have this tag (e.g. no-pork must not include 'pork') */
export type Constraint =
  | { kind: 'requireTag'; tag: DishTag }
  | { kind: 'forbidTag'; tag: DishTag };

export type Agent = {
  id: number;
  name: string;
  kind: AgentKind;
  /** Vector color, picked from the shared palette. */
  color: string;
  /** Preference agents: the dish id they want. Constraint+pref agents
   * may also have a preferred dish id (used as a hint; if infeasible, they
   * resolve to the lowest-index dish in their post-constraint feasible set). */
  preferredDishId?: number;
  /** Constraint+pref agents: how they restrict the menu for *every*
   * downstream agent. */
  constraint?: Constraint;
  /** Short HUD label. */
  preferenceLabel: string;
};

export const AGENTS: readonly Agent[] = [
  {
    id: 1, name: 'Pizza', kind: 'preference',
    color: C.amber, preferredDishId: 1, preferenceLabel: 'Pizza',
  },
  {
    id: 2, name: 'Sushi', kind: 'preference',
    color: C.teal, preferredDishId: 2, preferenceLabel: 'Sushi',
  },
  {
    id: 3, name: 'Not hungry', kind: 'null',
    color: C.textFaint, preferenceLabel: 'no preference',
  },
  {
    id: 4, name: 'Hamburger', kind: 'preference',
    color: '#bfa66b', preferredDishId: 3, preferenceLabel: 'Hamburger',
  },
  {
    id: 5, name: 'Strict vegan', kind: 'constraint+pref',
    color: '#8aa385', constraint: { kind: 'requireTag', tag: 'vegan' },
    preferenceLabel: 'vegan only',
  },
  {
    id: 6, name: 'Ramen', kind: 'preference',
    color: '#9b8ec4', preferredDishId: 4 /* Tonkotsu */, preferenceLabel: 'Ramen (any)',
  },
  {
    id: 7, name: "Can't eat pork", kind: 'constraint+pref',
    color: '#c2a88e', constraint: { kind: 'forbidTag', tag: 'pork' },
    preferenceLabel: 'no pork',
  },
] as const;

/** Mutable copy for engine use after a reorder. */
export function defaultAgentOrder(): Agent[] {
  return AGENTS.map((a) => ({ ...a }));
}

/** Pretty-print radians as degrees for the HUD. */
export function fmtDeg(rad: number): string {
  let d = (rad * 180) / Math.PI;
  d = ((d % 360) + 360) % 360;
  return `${Math.round(d)}°`;
}
