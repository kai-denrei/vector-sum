// Shared design tokens — single source of truth for both tabs.

export const C = {
  bg: '#0c0a08',
  panel: '#15120e',
  panelInner: '#1a1611',
  border: '#2c2620',
  borderSoft: '#1f1a15',
  text: '#e8e2d6',
  textDim: '#8a8076',
  textFaint: '#564f46',
  amber: '#d9a05a',
  amberBright: '#edb872',
  amberDim: '#9c7a45',
  teal: '#6cc4b6',
  tealDim: '#3f8c80',
  crimson: '#c2604f',
  crimsonDim: '#7d3f33',
  sage: '#8aa385',
} as const;

export const GROUP_COLORS = [
  '#d9a05a', // amber
  '#6cc4b6', // teal
  '#c2604f', // crimson
  '#9b8ec4', // lavender
  '#bfa66b', // ochre
  '#7a9b8b', // sage
] as const;

export const GROUP_NAMES = [
  'Civic Core',
  'Mountain Traders',
  'River Farmers',
  'City Guild',
  'Maritime Technicians',
  'Desert Clan',
] as const;

export const FONT = {
  serif: '"Fraunces", Georgia, serif',
  mono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  sans: '"IBM Plex Sans", -apple-system, system-ui, sans-serif',
} as const;

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 22,
  xl: 36,
} as const;
