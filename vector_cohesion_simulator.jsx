import { useState, useRef, useEffect, useMemo, useCallback } from 'react';

// ─────────────────────────────────────────────────────────────────────────────
// Vector Cohesion Simulator
// A neutral systems-thinking model of how groups of vector-agents align,
// fragment, free-ride, and produce — under varying institutions and friction.
// ─────────────────────────────────────────────────────────────────────────────

const TAU = Math.PI * 2;

const C = {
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
};

const GROUP_COLORS = [
  '#d9a05a', // amber
  '#6cc4b6', // teal
  '#c2604f', // crimson
  '#9b8ec4', // lavender
  '#bfa66b', // ochre
  '#7a9b8b', // sage
];

const GROUP_NAMES = [
  'Civic Core',
  'Mountain Traders',
  'River Farmers',
  'City Guild',
  'Maritime Technicians',
  'Desert Clan',
];

// ─── Settings schema ────────────────────────────────────────────────────────

const SCHEMA = [
  // Agents
  { k: 'agentCount',          l: 'agent count',          min: 10, max: 200, step: 1,    sec: 'agents',       reinit: true,  fmt: 'int' },
  { k: 'groupCount',          l: 'subgroups',            min: 1,  max: 6,   step: 1,    sec: 'agents',       reinit: true,  fmt: 'int' },
  { k: 'averageAlignment',    l: 'average alignment',    min: 0,  max: 1,   step: 0.01, sec: 'agents',       reinit: true },
  { k: 'magnitudeVariance',   l: 'magnitude variance',   min: 0,  max: 1,   step: 0.01, sec: 'agents',       reinit: true },
  { k: 'freeRiderPct',        l: 'free-rider %',         min: 0,  max: 0.5, step: 0.01, sec: 'agents',       reinit: true,  fmt: 'pct' },
  { k: 'subgroupLoyalty',     l: 'subgroup loyalty',     min: 0,  max: 1,   step: 0.01, sec: 'agents' },
  { k: 'adaptability',        l: 'adaptability',         min: 0,  max: 1,   step: 0.01, sec: 'agents' },
  // Institutions
  { k: 'sharedIdentity',      l: 'shared identity',      min: 0,  max: 1,   step: 0.01, sec: 'institutions' },
  { k: 'institutionalTrust',  l: 'institutional trust',  min: 0,  max: 1,   step: 0.01, sec: 'institutions' },
  { k: 'enforcementStrength', l: 'enforcement strength', min: 0,  max: 1,   step: 0.01, sec: 'institutions' },
  { k: 'enforcementFairness', l: 'enforcement fairness', min: 0,  max: 1,   step: 0.01, sec: 'institutions' },
  { k: 'corruption',          l: 'corruption',           min: 0,  max: 1,   step: 0.01, sec: 'institutions' },
  { k: 'civicEducation',      l: 'civic education',      min: 0,  max: 1,   step: 0.01, sec: 'institutions' },
  // Friction
  { k: 'culturalDistance',    l: 'cultural distance',    min: 0,  max: 1,   step: 0.01, sec: 'friction',     reinit: true },
  { k: 'integrationMixing',   l: 'integration mixing',   min: 0,  max: 1,   step: 0.01, sec: 'friction' },
  { k: 'scarcity',            l: 'economic scarcity',    min: 0,  max: 1,   step: 0.01, sec: 'friction' },
  { k: 'languageFriction',    l: 'language friction',    min: 0,  max: 1,   step: 0.01, sec: 'friction' },
  { k: 'historicalGrievance', l: 'historical grievance', min: 0,  max: 1,   step: 0.01, sec: 'friction' },
];

const DEFAULT_SETTINGS = SCHEMA.reduce(
  (acc, s) => ({ ...acc, [s.k]: s.k === 'agentCount' ? 80 : s.k === 'groupCount' ? 3 : (s.min + s.max) / 2 }),
  {}
);

// ─── Presets ────────────────────────────────────────────────────────────────

const PRESETS = [
  {
    name: 'Aligned Company',
    note: 'Small unit, shared mission, low friction. The system vector and the civic vector nearly coincide. Output ≈ gross output.',
    s: { agentCount: 40, groupCount: 1, averageAlignment: 0.88, magnitudeVariance: 0.2,
         freeRiderPct: 0.04, subgroupLoyalty: 0.25, adaptability: 0.4,
         sharedIdentity: 0.85, institutionalTrust: 0.8, enforcementStrength: 0.3,
         enforcementFairness: 0.9, corruption: 0.08, civicEducation: 0.7,
         culturalDistance: 0.12, integrationMixing: 0.85, scarcity: 0.2,
         languageFriction: 0.05, historicalGrievance: 0.05 },
  },
  {
    name: 'Fragmented Company',
    note: 'Brilliant individuals, weak alignment, factional politics. Sum of vectors stays short despite high competence.',
    s: { agentCount: 60, groupCount: 4, averageAlignment: 0.32, magnitudeVariance: 0.7,
         freeRiderPct: 0.1, subgroupLoyalty: 0.7, adaptability: 0.2,
         sharedIdentity: 0.4, institutionalTrust: 0.5, enforcementStrength: 0.3,
         enforcementFairness: 0.5, corruption: 0.25, civicEducation: 0.4,
         culturalDistance: 0.5, integrationMixing: 0.4, scarcity: 0.3,
         languageFriction: 0.3, historicalGrievance: 0.4 },
  },
  {
    name: 'High-Trust Society',
    note: 'Strong norm compliance, low free-rider tendency, light enforcement. Trust does the work institutions would otherwise pay for.',
    s: { agentCount: 100, groupCount: 3, averageAlignment: 0.78, magnitudeVariance: 0.35,
         freeRiderPct: 0.04, subgroupLoyalty: 0.4, adaptability: 0.4,
         sharedIdentity: 0.85, institutionalTrust: 0.9, enforcementStrength: 0.2,
         enforcementFairness: 0.9, corruption: 0.05, civicEducation: 0.75,
         culturalDistance: 0.3, integrationMixing: 0.8, scarcity: 0.2,
         languageFriction: 0.1, historicalGrievance: 0.1 },
  },
  {
    name: 'Low-Trust Society',
    note: 'Generalised distrust, high free-rider burden, heavy enforcement. Net output bleeds into coercion overhead and monitoring cost.',
    s: { agentCount: 100, groupCount: 4, averageAlignment: 0.4, magnitudeVariance: 0.5,
         freeRiderPct: 0.25, subgroupLoyalty: 0.65, adaptability: 0.2,
         sharedIdentity: 0.35, institutionalTrust: 0.3, enforcementStrength: 0.65,
         enforcementFairness: 0.4, corruption: 0.55, civicEducation: 0.3,
         culturalDistance: 0.55, integrationMixing: 0.4, scarcity: 0.55,
         languageFriction: 0.4, historicalGrievance: 0.5 },
  },
  {
    name: 'Productive Diversity',
    note: 'Moderate cultural distance held together by strong shared identity and high contact. Different vectors compose into a wider, stronger sum.',
    s: { agentCount: 100, groupCount: 4, averageAlignment: 0.7, magnitudeVariance: 0.45,
         freeRiderPct: 0.06, subgroupLoyalty: 0.35, adaptability: 0.5,
         sharedIdentity: 0.8, institutionalTrust: 0.8, enforcementStrength: 0.35,
         enforcementFairness: 0.85, corruption: 0.1, civicEducation: 0.75,
         culturalDistance: 0.5, integrationMixing: 0.85, scarcity: 0.25,
         languageFriction: 0.25, historicalGrievance: 0.15 },
  },
  {
    name: 'Destructive Fragmentation',
    note: 'High cultural distance, weak institutions, strong subgroup loyalty. Subgroups align internally but pull against each other.',
    s: { agentCount: 100, groupCount: 4, averageAlignment: 0.3, magnitudeVariance: 0.5,
         freeRiderPct: 0.15, subgroupLoyalty: 0.85, adaptability: 0.15,
         sharedIdentity: 0.25, institutionalTrust: 0.3, enforcementStrength: 0.4,
         enforcementFairness: 0.4, corruption: 0.5, civicEducation: 0.25,
         culturalDistance: 0.85, integrationMixing: 0.25, scarcity: 0.5,
         languageFriction: 0.55, historicalGrievance: 0.6 },
  },
  {
    name: 'Free-Rider Cascade',
    note: 'Begins cooperative; visible defection erodes trust; contributors withdraw effort; system slides into a low-output equilibrium.',
    s: { agentCount: 90, groupCount: 3, averageAlignment: 0.7, magnitudeVariance: 0.3,
         freeRiderPct: 0.13, subgroupLoyalty: 0.45, adaptability: 0.45,
         sharedIdentity: 0.65, institutionalTrust: 0.7, enforcementStrength: 0.22,
         enforcementFairness: 0.5, corruption: 0.2, civicEducation: 0.55,
         culturalDistance: 0.3, integrationMixing: 0.65, scarcity: 0.5,
         languageFriction: 0.2, historicalGrievance: 0.2 },
  },
  {
    name: 'Parallel Society',
    note: 'Subgroups align internally toward different angles. Civic vector is faint. Coordination cost stays high indefinitely.',
    s: { agentCount: 100, groupCount: 4, averageAlignment: 0.42, magnitudeVariance: 0.4,
         freeRiderPct: 0.08, subgroupLoyalty: 0.85, adaptability: 0.1,
         sharedIdentity: 0.3, institutionalTrust: 0.5, enforcementStrength: 0.4,
         enforcementFairness: 0.6, corruption: 0.25, civicEducation: 0.3,
         culturalDistance: 0.6, integrationMixing: 0.2, scarcity: 0.3,
         languageFriction: 0.45, historicalGrievance: 0.3 },
  },
  {
    name: 'Strong Military Unit',
    note: 'High task cohesion, strong hierarchy, shared ritual, clear mission. Enforcement is firm but felt as legitimate.',
    s: { agentCount: 50, groupCount: 1, averageAlignment: 0.92, magnitudeVariance: 0.15,
         freeRiderPct: 0.02, subgroupLoyalty: 0.2, adaptability: 0.3,
         sharedIdentity: 0.95, institutionalTrust: 0.85, enforcementStrength: 0.75,
         enforcementFairness: 0.8, corruption: 0.05, civicEducation: 0.7,
         culturalDistance: 0.1, integrationMixing: 0.9, scarcity: 0.3,
         languageFriction: 0.05, historicalGrievance: 0.05 },
  },
  {
    name: 'Utopian Commune',
    note: 'Initial idealism. Latent free-rider tendency surfaces over time; contribution decays; institutions too weak to correct.',
    s: { agentCount: 60, groupCount: 1, averageAlignment: 0.85, magnitudeVariance: 0.3,
         freeRiderPct: 0.18, subgroupLoyalty: 0.3, adaptability: 0.5,
         sharedIdentity: 0.8, institutionalTrust: 0.5, enforcementStrength: 0.1,
         enforcementFairness: 0.7, corruption: 0.1, civicEducation: 0.5,
         culturalDistance: 0.2, integrationMixing: 0.8, scarcity: 0.4,
         languageFriction: 0.05, historicalGrievance: 0.05 },
  },
];

// ─── Agent initialisation ───────────────────────────────────────────────────

function makeAgents(s) {
  const { agentCount, groupCount, averageAlignment, magnitudeVariance,
          freeRiderPct, culturalDistance, subgroupLoyalty, adaptability } = s;
  const sharedGoal = 0;
  const agents = [];

  // Group base angles spread by cultural distance
  const groupAngles = [];
  for (let g = 0; g < groupCount; g++) {
    const offset = groupCount > 1
      ? ((g / (groupCount - 1)) - 0.5) * culturalDistance * Math.PI * 1.4
      : 0;
    groupAngles.push(sharedGoal + offset);
  }

  for (let i = 0; i < agentCount; i++) {
    const groupId = i % groupCount;
    const groupBaseAngle = groupAngles[groupId];

    const misalignment = 1 - averageAlignment;
    const jitter = (Math.random() - 0.5) * Math.PI * misalignment * 1.1;
    const angle = groupBaseAngle + jitter;

    const baseMag = 0.65;
    const magnitude = Math.max(0.25, baseMag + (Math.random() - 0.5) * magnitudeVariance);
    const competence = 0.45 + Math.random() * 0.5;

    const isFreeRider = Math.random() < freeRiderPct;
    const baselineContribution = isFreeRider ? 0.18 : 0.7 + Math.random() * 0.25;
    const extraction = isFreeRider ? 0.7 + Math.random() * 0.3 : 0.28 + Math.random() * 0.25;

    // Spatial clustering by group
    const groupPosAngle = groupCount > 1 ? (groupId / groupCount) * TAU : 0;
    const clusterX = groupCount > 1 ? Math.cos(groupPosAngle) * 0.32 : 0;
    const clusterY = groupCount > 1 ? Math.sin(groupPosAngle) * 0.32 : 0;
    const r = 0.18 + Math.random() * 0.16;
    const a2 = Math.random() * TAU;
    const px = clusterX + Math.cos(a2) * r;
    const py = clusterY + Math.sin(a2) * r;

    agents.push({
      id: i,
      groupId,
      groupBaseAngle,
      angle,
      magnitude,
      competence,
      contribution: baselineContribution,
      contributionBaseline: baselineContribution,
      extraction,
      isFreeRider,
      tolerance: 0.1 + Math.random() * 0.22,
      // Per-agent multipliers so live sliders still feel responsive
      adaptMult: 0.5 + Math.random() * 0.7,
      sgLoyaltyMult: 0.5 + Math.random() * 0.7,
      civLoyaltyMult: 0.5 + Math.random() * 0.7,
      x: Math.max(-0.92, Math.min(0.92, px)),
      y: Math.max(-0.92, Math.min(0.92, py)),
      cascadeLevel: 0,
    });
  }
  return agents;
}

// ─── Simulation step ────────────────────────────────────────────────────────

function step(agents, s, sharedGoal, dt) {
  const {
    institutionalTrust, sharedIdentity, enforcementStrength, enforcementFairness,
    corruption, civicEducation, culturalDistance, integrationMixing, scarcity,
    languageFriction, historicalGrievance, subgroupLoyalty,
  } = s;

  const legitimacy = Math.max(0, institutionalTrust * enforcementFairness * (1 - corruption));
  const civicPull = sharedIdentity * legitimacy * 0.6 + civicEducation * 0.4;

  // Burden = average shortfall (extraction over contribution)
  let burden = 0;
  for (const a of agents) burden += Math.max(0, a.extraction - a.contribution);
  burden /= agents.length;

  const cascadePressure = burden * (1 - enforcementFairness * 0.5) * (1 + scarcity * 0.6);
  const perceivedBurden = burden * (1 + scarcity * 0.8) * (1 + (1 - enforcementFairness) * 0.4);

  for (const a of agents) {
    // Effective subgroup vs civic pull (live from settings × per-agent multiplier)
    const aSg = subgroupLoyalty * a.sgLoyaltyMult;
    const aCiv = s.averageAlignment * a.civLoyaltyMult;
    const aAdapt = s.adaptability * a.adaptMult;

    const sgWeight = aSg * (1 + historicalGrievance * 0.4) * (1 - integrationMixing * 0.4);
    const civWeight = civicPull * aCiv;
    const total = sgWeight + civWeight + 0.001;

    // Circular weighted mean of two angles
    const tx = Math.cos(a.groupBaseAngle) * sgWeight + Math.cos(sharedGoal) * civWeight;
    const ty = Math.sin(a.groupBaseAngle) * sgWeight + Math.sin(sharedGoal) * civWeight;
    const desired = Math.atan2(ty, tx);

    let delta = desired - a.angle;
    while (delta > Math.PI) delta -= TAU;
    while (delta < -Math.PI) delta += TAU;

    const noise = (1 - institutionalTrust) * (Math.random() - 0.5) * 0.04 * dt;
    const turnRate = aAdapt * 0.04 * dt;
    a.angle += delta * turnRate + noise;

    // Free-rider cascade: contributors withdraw under perceived unfairness
    if (!a.isFreeRider) {
      if (perceivedBurden > a.tolerance && legitimacy < 0.7) {
        const decay = cascadePressure * 0.05 * dt;
        a.contribution = Math.max(0.18, a.contribution - decay);
        a.cascadeLevel = Math.min(1, a.cascadeLevel + decay * 2);
      } else if (institutionalTrust > 0.6 && perceivedBurden < a.tolerance * 0.6) {
        a.contribution = Math.min(a.contributionBaseline, a.contribution + 0.008 * dt);
        a.cascadeLevel = Math.max(0, a.cascadeLevel - 0.01 * dt);
      }
    } else {
      // Free-riders nudged by enforcement only when fair
      const enf = enforcementStrength * enforcementFairness;
      if (enf > 0.5) {
        a.contribution = Math.min(0.5, a.contribution + enf * 0.005 * dt);
      } else {
        a.contribution = Math.max(0.1, a.contribution - 0.003 * dt);
      }
    }
  }

  // ─ Aggregate metrics ─
  let sumX = 0, sumY = 0, grossMag = 0, alignSum = 0;
  const groupVecs = {};
  let cascadeCount = 0;

  for (const a of agents) {
    const eff = a.magnitude * a.competence * a.contribution;
    const vx = Math.cos(a.angle) * eff;
    const vy = Math.sin(a.angle) * eff;
    sumX += vx; sumY += vy;
    grossMag += eff;
    alignSum += Math.cos(a.angle - sharedGoal);
    if (a.cascadeLevel > 0.4) cascadeCount++;

    if (!groupVecs[a.groupId]) groupVecs[a.groupId] = { x: 0, y: 0, c: 0 };
    groupVecs[a.groupId].x += vx;
    groupVecs[a.groupId].y += vy;
    groupVecs[a.groupId].c++;
  }

  const N = agents.length;
  const totalVec = { x: sumX / N, y: sumY / N };
  const totalMag = Math.hypot(sumX, sumY) / N;
  const alignment = alignSum / N;

  // Subgroup angular spread (circular variance of group mean angles)
  const groupAngles = Object.values(groupVecs).map(g => Math.atan2(g.y, g.x));
  let subgroupSpread = 0;
  if (groupAngles.length > 1) {
    let cs = 0, ss = 0;
    for (const ga of groupAngles) { cs += Math.cos(ga); ss += Math.sin(ga); }
    subgroupSpread = 1 - Math.hypot(cs, ss) / groupAngles.length;
  }

  const cohesion = Math.max(0, Math.min(1,
    Math.max(0, alignment) * (0.4 + 0.6 * institutionalTrust) * (0.4 + 0.6 * sharedIdentity)
  ));
  const fragmentation = Math.max(0, Math.min(1,
    subgroupSpread * culturalDistance * subgroupLoyalty * (1 - sharedIdentity * 0.5) * (1 - institutionalTrust * 0.4) * 1.4
  ));

  const coordinationCost = Math.min(1,
    culturalDistance * (1 - sharedIdentity) * (1 - institutionalTrust) * (1 - integrationMixing) * 1.2
    + languageFriction * 0.25
  );
  const enforcementCost = Math.min(1, enforcementStrength * enforcementStrength * (1 - sharedIdentity * 0.35));
  const freeRiderBurden = burden;

  const grossOutput = grossMag / N;
  const netOutput = Math.max(0,
    totalMag - coordinationCost * 0.4 - freeRiderBurden * 0.45 - enforcementCost * 0.25
  );

  return {
    totalVec, totalMag, grossOutput, alignment, cohesion, fragmentation,
    coordinationCost, enforcementCost, freeRiderBurden, netOutput,
    legitimacy, subgroupSpread, cascadeCount,
  };
}

// ─── Render to canvas ───────────────────────────────────────────────────────

function drawArrowhead(ctx, x, y, angle, size, color, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.55);
  ctx.lineTo(-size * 0.7, 0);
  ctx.lineTo(-size, size * 0.55);
  ctx.closePath();
  if (filled) ctx.fill(); else ctx.stroke();
  ctx.restore();
}

function render(ctx, dims, agents, m, s, sharedGoal, t) {
  const { width: W, height: H } = dims;
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.min(W, H) * 0.44;

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // Grid: brightness = institutional trust × (1 - corruption)
  const gridAlpha = 0.025 + 0.085 * s.institutionalTrust * (1 - s.corruption * 0.7);
  ctx.strokeStyle = `rgba(217, 160, 90, ${gridAlpha})`;
  ctx.lineWidth = 0.5;
  const gridStep = 32;
  for (let x = (cx % gridStep); x < W; x += gridStep) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = (cy % gridStep); y < H; y += gridStep) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Outer ring
  ctx.strokeStyle = C.borderSoft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 12, 0, TAU);
  ctx.stroke();

  // Group halos
  const groups = {};
  for (const a of agents) {
    if (!groups[a.groupId]) groups[a.groupId] = { sx: 0, sy: 0, c: 0 };
    groups[a.groupId].sx += a.x;
    groups[a.groupId].sy += a.y;
    groups[a.groupId].c++;
  }
  for (const [gid, g] of Object.entries(groups)) {
    const mx = cx + (g.sx / g.c) * R;
    const my = cy + (g.sy / g.c) * R;
    const color = GROUP_COLORS[gid % GROUP_COLORS.length];
    const radius = R * (0.28 + 0.05 * (1 - s.integrationMixing));
    const grad = ctx.createRadialGradient(mx, my, 0, mx, my, radius);
    grad.addColorStop(0, color + '20');
    grad.addColorStop(0.6, color + '0a');
    grad.addColorStop(1, color + '00');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(mx, my, radius, 0, TAU);
    ctx.fill();
  }

  // Friction lines between distant subgroups (when fragmentation high)
  if (m.fragmentation > 0.35) {
    const groupCenters = Object.entries(groups).map(([gid, g]) => ({
      gid: parseInt(gid),
      x: cx + (g.sx / g.c) * R,
      y: cy + (g.sy / g.c) * R,
    }));
    ctx.strokeStyle = `rgba(194, 96, 79, ${(m.fragmentation - 0.3) * 0.5})`;
    ctx.lineWidth = 0.8;
    ctx.setLineDash([3, 5]);
    for (let i = 0; i < groupCenters.length; i++) {
      for (let j = i + 1; j < groupCenters.length; j++) {
        ctx.beginPath();
        ctx.moveTo(groupCenters[i].x, groupCenters[i].y);
        ctx.lineTo(groupCenters[j].x, groupCenters[j].y);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  // Fragmentation pulse ring
  if (m.fragmentation > 0.55) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.003);
    const alpha = (m.fragmentation - 0.55) * 0.55 * pulse;
    ctx.strokeStyle = `rgba(194, 96, 79, ${alpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 6, 0, TAU);
    ctx.stroke();
  }

  // Agent arrows
  for (const a of agents) {
    const px = cx + a.x * R;
    const py = cy + a.y * R;
    const eff = a.magnitude * a.competence * a.contribution;
    const len = 9 + eff * 28;
    const ex = px + Math.cos(a.angle) * len;
    const ey = py + Math.sin(a.angle) * len;

    let color = GROUP_COLORS[a.groupId % GROUP_COLORS.length];
    if (a.isFreeRider) color = C.crimsonDim;
    else if (a.cascadeLevel > 0.3) {
      // Lerp toward crimson as cascade progresses
      color = C.crimsonDim;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2 + eff * 0.8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    drawArrowhead(ctx, ex, ey, a.angle, 4 + eff * 1.5, color, true);

    ctx.fillStyle = color + '99';
    ctx.beginPath();
    ctx.arc(px, py, 1.4, 0, TAU);
    ctx.fill();
  }

  // Shared civic vector (dashed amber)
  const goalLen = R * 0.78;
  ctx.strokeStyle = C.amberDim;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sharedGoal) * goalLen, cy + Math.sin(sharedGoal) * goalLen);
  ctx.stroke();
  ctx.setLineDash([]);
  drawArrowhead(ctx,
    cx + Math.cos(sharedGoal) * goalLen,
    cy + Math.sin(sharedGoal) * goalLen,
    sharedGoal, 11, C.amberDim, false);

  // Total system vector (thick, bright)
  const tvAngle = Math.atan2(m.totalVec.y, m.totalVec.x);
  const tvLen = Math.min(R * 0.9, m.totalMag * R * 1.6);
  ctx.strokeStyle = C.amberBright;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(tvAngle) * tvLen, cy + Math.sin(tvAngle) * tvLen);
  ctx.stroke();
  drawArrowhead(ctx,
    cx + Math.cos(tvAngle) * tvLen,
    cy + Math.sin(tvAngle) * tvLen,
    tvAngle, 14, C.amberBright, true);

  // Origin hub
  ctx.fillStyle = C.bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Legend (bottom-left)
  ctx.font = '10.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = C.textDim;
  ctx.fillText('— — civic vector', 14, H - 26);
  ctx.fillStyle = C.amberBright;
  ctx.fillText('▶▶ system vector', 14, H - 10);

  // Top-right: angular reading
  const deg = (tvAngle * 180 / Math.PI + 360) % 360;
  ctx.fillStyle = C.textFaint;
  ctx.textAlign = 'right';
  ctx.font = '10px "IBM Plex Mono", monospace';
  ctx.fillText(`θ ${deg.toFixed(1)}°  ‖v‖ ${m.totalMag.toFixed(3)}`, W - 14, H - 10);
}

// ─── Educational note generator ─────────────────────────────────────────────

function diagnose(m, s, presetNote) {
  const lines = [];
  if (presetNote) lines.push(presetNote);

  if (m.fragmentation > 0.55)
    lines.push('Fragmentation is acute — subgroups align internally but pull against each other; the system vector shrinks below the gross output.');
  if (m.cohesion > 0.7)
    lines.push('Cohesion is high. Trust is doing the work institutions would otherwise pay for in monitoring and enforcement.');
  if (m.cascadeCount > Math.max(3, s.agentCount * 0.15))
    lines.push('A free-rider cascade is in progress: contributors are visibly withdrawing effort. Trust decay tends to be path-dependent.');
  if (s.enforcementStrength > 0.65 && s.enforcementFairness < 0.5)
    lines.push('Heavy unfair enforcement raises resentment faster than compliance — legitimacy is bleeding even where rules are obeyed.');
  if (s.culturalDistance > 0.6 && s.sharedIdentity < 0.4)
    lines.push('Wide cultural distance with weak shared identity. Without an alignment field, subgroups rotate inward, not civically.');
  if (m.netOutput < m.totalMag * 0.5 && m.totalMag > 0.1)
    lines.push('More than half of vector output is consumed by coordination cost, free-rider drag, and enforcement overhead.');
  if (s.scarcity > 0.6 && s.institutionalTrust < 0.5)
    lines.push('Scarcity under low institutional trust pushes extraction up and contribution down — the classic conditions for a defection spiral.');
  if (s.corruption > 0.5)
    lines.push('Corruption hollows out legitimacy. Enforcement becomes a tax on the compliant rather than a service to them.');

  return lines.length === 1 && presetNote
    ? lines
    : lines.length === 0
      ? ['System is in moderate equilibrium. Push a slider to test a hypothesis.']
      : lines;
}

// ─── React component ────────────────────────────────────────────────────────

const initialPreset = PRESETS[2]; // High-Trust Society

export default function VectorCohesionSimulator() {
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS, ...initialPreset.s });
  const [activePreset, setActivePreset] = useState(initialPreset.name);
  const [tab, setTab] = useState('agents');
  const [paused, setPaused] = useState(false);
  const [metrics, setMetrics] = useState({
    totalVec: { x: 0, y: 0 }, totalMag: 0, grossOutput: 0,
    alignment: 0, cohesion: 0, fragmentation: 0,
    coordinationCost: 0, enforcementCost: 0, freeRiderBurden: 0,
    netOutput: 0, legitimacy: 0, subgroupSpread: 0, cascadeCount: 0,
  });
  const [history, setHistory] = useState([]);

  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const agentsRef = useRef([]);
  const settingsRef = useRef(settings);
  const reinitKeyRef = useRef('');

  // Maintain agent list when reinit-relevant keys change
  useEffect(() => {
    settingsRef.current = settings;
    const reinitKey = SCHEMA.filter(s => s.reinit).map(s => settings[s.k]).join('|');
    if (reinitKey !== reinitKeyRef.current) {
      agentsRef.current = makeAgents(settings);
      reinitKeyRef.current = reinitKey;
      setHistory([]);
    }
  }, [settings]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    function resize() {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const size = Math.max(280, Math.min(rect.width, rect.height));
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(resize);
    if (wrapRef.current) ro.observe(wrapRef.current);

    let last = performance.now();
    let frameCount = 0;
    let raf;

    const loop = (t) => {
      const dt = Math.min(50, t - last) / 16;
      last = t;
      if (!paused && agentsRef.current.length) {
        const m = step(agentsRef.current, settingsRef.current, 0, dt);
        frameCount++;
        if (frameCount % 6 === 0) {
          setMetrics(m);
          setHistory(prev => {
            const next = [...prev, {
              cohesion: m.cohesion,
              fragmentation: m.fragmentation,
              netOutput: m.netOutput,
              freeRider: m.freeRiderBurden,
            }];
            return next.length > 200 ? next.slice(-200) : next;
          });
        }
        const sizePx = parseFloat(canvas.style.width);
        render(ctx, { width: sizePx, height: sizePx }, agentsRef.current, m, settingsRef.current, 0, t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [paused]);

  const applyPreset = useCallback((p) => {
    setSettings({ ...DEFAULT_SETTINGS, ...p.s });
    setActivePreset(p.name);
    reinitKeyRef.current = ''; // force re-init
  }, []);

  const updateSetting = useCallback((k, v) => {
    setSettings(prev => ({ ...prev, [k]: v }));
    setActivePreset(null);
  }, []);

  const reseed = useCallback(() => {
    reinitKeyRef.current = '';
    agentsRef.current = makeAgents(settingsRef.current);
    setHistory([]);
  }, []);

  const presetNote = activePreset ? PRESETS.find(p => p.name === activePreset)?.note : null;
  const diagnosis = useMemo(() => diagnose(metrics, settings, presetNote), [metrics, settings, presetNote]);

  return (
    <div style={styles.shell}>
      <FontImports />

      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>SYSTEMS-THINKING MODEL · v0.1</div>
          <h1 style={styles.title}>
            <span style={styles.titleItalic}>Vector</span>
            <span style={styles.titleAmp}> ✕ </span>
            <span style={styles.titleItalic}>Cohesion</span>
            <span style={styles.titleNormal}> Simulator</span>
          </h1>
          <div style={styles.dek}>
            A field of arrows. Some align with the civic goal; some pull elsewhere.
            Institutions and friction decide which.
          </div>
        </div>
        <div style={styles.headerRight}>
          <button style={styles.iconBtn} onClick={() => setPaused(p => !p)}>
            {paused ? '▶ resume' : '⏸ pause'}
          </button>
          <button style={styles.iconBtn} onClick={reseed}>↻ reseed</button>
        </div>
      </header>

      <div style={styles.rule} />

      {/* Preset row */}
      <div style={styles.presetRow}>
        <div style={styles.presetLabel}>SCENARIO</div>
        <div style={styles.presetList}>
          {PRESETS.map(p => (
            <button
              key={p.name}
              onClick={() => applyPreset(p)}
              style={{
                ...styles.presetBtn,
                ...(activePreset === p.name ? styles.presetBtnActive : {}),
              }}
            >
              {p.name}
            </button>
          ))}
          {!activePreset && (
            <span style={styles.customTag}>· custom configuration</span>
          )}
        </div>
      </div>

      <div style={styles.main}>
        {/* LEFT: canvas + metrics + diagnosis */}
        <div style={styles.left}>
          <MetricStrip m={metrics} settings={settings} />

          <div ref={wrapRef} style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvas} />
            <div style={styles.canvasLegend}>
              <LegendDot color={C.amber} label="civic goal" />
              {Array.from({ length: settings.groupCount }).map((_, i) => (
                <LegendDot key={i} color={GROUP_COLORS[i]} label={GROUP_NAMES[i]} />
              ))}
              <LegendDot color={C.crimsonDim} label="defector / free-rider" />
            </div>
          </div>

          <div style={styles.notesRow}>
            <div style={styles.diagnosisCard}>
              <div style={styles.cardHeader}>
                <span style={styles.cardEyebrow}>FIELD NOTE</span>
                {activePreset && <span style={styles.cardTag}>{activePreset}</span>}
              </div>
              {diagnosis.map((line, i) => (
                <p key={i} style={styles.diagnosisLine}>{line}</p>
              ))}
            </div>
            <div style={styles.historyCard}>
              <div style={styles.cardEyebrow}>TIME SERIES</div>
              <HistoryChart history={history} />
              <div style={styles.histLegend}>
                <span style={{ color: C.amber }}>● cohesion</span>
                <span style={{ color: C.crimson }}>● fragmentation</span>
                <span style={{ color: C.teal }}>● net output</span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: controls */}
        <div style={styles.right}>
          <div style={styles.tabs}>
            {['agents', 'institutions', 'friction'].map(tk => (
              <button
                key={tk}
                onClick={() => setTab(tk)}
                style={{
                  ...styles.tabBtn,
                  ...(tab === tk ? styles.tabBtnActive : {}),
                }}
              >
                {tk}
              </button>
            ))}
          </div>

          <div style={styles.sliders}>
            {SCHEMA.filter(s => s.sec === tab).map(s => (
              <SliderRow
                key={s.k}
                schema={s}
                value={settings[s.k]}
                onChange={v => updateSetting(s.k, v)}
              />
            ))}
          </div>

          <div style={styles.glossary}>
            <div style={styles.cardEyebrow}>GLOSSARY · {tab}</div>
            {GLOSSARY[tab].map(([term, def]) => (
              <div key={term} style={styles.glossRow}>
                <span style={styles.glossTerm}>{term}</span>
                <span style={styles.glossDef}>{def}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <footer style={styles.footer}>
        <div>
          The simulation does not answer <em>"is diversity good or bad?"</em> — only:
          <em> under what conditions do diverse agents align into a productive collective,
          and under what conditions do they fragment into opposing vectors?</em>
        </div>
      </footer>
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function MetricStrip({ m, settings }) {
  const tiles = [
    { label: 'cohesion',         val: m.cohesion,         tone: tone3(m.cohesion, true) },
    { label: 'fragmentation',    val: m.fragmentation,    tone: tone3(m.fragmentation, false) },
    { label: 'system ‖v‖',       val: m.totalMag,         tone: tone3(m.totalMag * 1.5, true) },
    { label: 'gross output',     val: m.grossOutput,      tone: 'neutral' },
    { label: 'net output',       val: m.netOutput,        tone: tone3(m.netOutput * 1.5, true) },
    { label: 'free-rider drag',  val: m.freeRiderBurden,  tone: tone3(m.freeRiderBurden * 1.5, false) },
    { label: 'coord. cost',      val: m.coordinationCost, tone: tone3(m.coordinationCost, false) },
    { label: 'enforcement cost', val: m.enforcementCost,  tone: tone3(m.enforcementCost, false) },
    { label: 'legitimacy',       val: m.legitimacy,       tone: tone3(m.legitimacy, true) },
  ];
  return (
    <div style={styles.metricStrip}>
      {tiles.map(t => <MetricTile key={t.label} {...t} />)}
    </div>
  );
}

function MetricTile({ label, val, tone }) {
  const color = tone === 'good' ? C.sage : tone === 'bad' ? C.crimson : tone === 'mid' ? C.amber : C.textDim;
  const bar = Math.min(1, Math.max(0, val));
  return (
    <div style={styles.metricTile}>
      <div style={styles.metricLabel}>{label}</div>
      <div style={{ ...styles.metricVal, color }}>{val.toFixed(3)}</div>
      <div style={styles.metricBar}>
        <div style={{ ...styles.metricBarFill, width: `${bar * 100}%`, background: color }} />
      </div>
    </div>
  );
}

function SliderRow({ schema, value, onChange }) {
  const display = schema.fmt === 'pct'
    ? `${(value * 100).toFixed(0)}%`
    : schema.fmt === 'int'
      ? value.toFixed(0)
      : value.toFixed(2);
  return (
    <div style={styles.sliderRow}>
      <div style={styles.sliderHead}>
        <span style={styles.sliderLabel}>{schema.l}</span>
        <span style={styles.sliderValue}>{display}</span>
      </div>
      <input
        type="range"
        min={schema.min}
        max={schema.max}
        step={schema.step}
        value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={styles.slider}
        className="vcs-slider"
      />
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <span style={styles.legendItem}>
      <span style={{ ...styles.legendDot, background: color }} />
      <span style={styles.legendLabel}>{label}</span>
    </span>
  );
}

function HistoryChart({ history }) {
  const W = 320, H = 90, pad = 6;
  if (history.length < 2) {
    return <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      <text x={W/2} y={H/2} textAnchor="middle" fill={C.textFaint} fontSize="10" fontFamily="IBM Plex Mono">
        accumulating…
      </text>
    </svg>;
  }
  const pathFor = (key, color) => {
    const pts = history.map((h, i) => {
      const x = pad + (i / (history.length - 1)) * (W - 2 * pad);
      const v = Math.max(0, Math.min(1, h[key]));
      const y = H - pad - v * (H - 2 * pad);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
    return <path d={pts} stroke={color} strokeWidth="1.4" fill="none" />;
  };
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      <line x1={pad} y1={H/2} x2={W-pad} y2={H/2} stroke={C.borderSoft} strokeWidth="0.5" strokeDasharray="2 4" />
      {pathFor('cohesion', C.amber)}
      {pathFor('fragmentation', C.crimson)}
      {pathFor('netOutput', C.teal)}
    </svg>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function tone3(v, higherIsBetter) {
  const x = Math.max(0, Math.min(1, v));
  if (higherIsBetter) {
    if (x > 0.66) return 'good';
    if (x > 0.33) return 'mid';
    return 'bad';
  }
  if (x > 0.66) return 'bad';
  if (x > 0.33) return 'mid';
  return 'good';
}

const GLOSSARY = {
  agents: [
    ['alignment', 'angular agreement with the civic goal'],
    ['magnitude', 'how hard an agent pulls'],
    ['free-rider', 'extraction > contribution'],
    ['adaptability', 'rate at which agents rotate toward institutional pull'],
  ],
  institutions: [
    ['legitimacy', 'trust × fairness × (1 − corruption)'],
    ['shared identity', 'an alignment field across subgroups'],
    ['enforcement', 'compliance pressure; pays for itself only when fair'],
    ['civic education', 'increases agents\' civic loyalty weight'],
  ],
  friction: [
    ['cultural distance', 'angular spread between subgroup vectors'],
    ['integration mixing', 'reduces subgroup spatial clustering'],
    ['scarcity', 'amplifies free-rider cascade pressure'],
    ['grievance', 'inflates subgroup-loyalty weight'],
  ],
};

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = {
  shell: {
    minHeight: '100vh',
    background: C.bg,
    color: C.text,
    fontFamily: '"IBM Plex Sans", -apple-system, system-ui, sans-serif',
    padding: '28px 36px 40px',
    boxSizing: 'border-box',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 20,
  },
  eyebrow: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 10.5,
    letterSpacing: '0.18em',
    color: C.textFaint,
    marginBottom: 4,
  },
  title: {
    fontFamily: '"Fraunces", Georgia, serif',
    fontSize: 'clamp(36px, 5vw, 56px)',
    fontWeight: 300,
    margin: 0,
    color: C.text,
    lineHeight: 1,
    letterSpacing: '-0.01em',
  },
  titleItalic: {
    fontStyle: 'italic',
    fontWeight: 400,
    color: C.amber,
  },
  titleAmp: {
    color: C.textFaint,
    fontWeight: 200,
    margin: '0 0.05em',
  },
  titleNormal: {
    fontWeight: 300,
    color: C.text,
  },
  dek: {
    fontFamily: '"Fraunces", Georgia, serif',
    fontStyle: 'italic',
    fontSize: 16,
    color: C.textDim,
    marginTop: 10,
    maxWidth: 540,
    lineHeight: 1.4,
  },
  headerRight: {
    display: 'flex',
    gap: 10,
  },
  iconBtn: {
    background: 'transparent',
    border: `1px solid ${C.border}`,
    color: C.textDim,
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 11,
    letterSpacing: '0.08em',
    padding: '8px 14px',
    cursor: 'pointer',
    borderRadius: 0,
    transition: 'all 120ms',
  },
  rule: {
    height: 1,
    background: `linear-gradient(to right, ${C.border}, ${C.border} 30%, transparent)`,
    margin: '24px 0 18px',
  },
  presetRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    marginBottom: 22,
    flexWrap: 'wrap',
  },
  presetLabel: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 10,
    letterSpacing: '0.18em',
    color: C.textFaint,
    paddingRight: 10,
    borderRight: `1px solid ${C.border}`,
  },
  presetList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  presetBtn: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    color: C.textDim,
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 11.5,
    letterSpacing: '0.02em',
    padding: '6px 11px',
    cursor: 'pointer',
    borderRadius: 0,
    transition: 'all 120ms',
  },
  presetBtnActive: {
    background: C.amberDim,
    color: C.bg,
    borderColor: C.amber,
  },
  customTag: {
    fontFamily: '"Fraunces", serif',
    fontStyle: 'italic',
    fontSize: 12,
    color: C.textFaint,
    marginLeft: 8,
  },
  main: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 360px',
    gap: 28,
  },
  left: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
    minWidth: 0,
  },
  metricStrip: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
    gap: 1,
    background: C.border,
    border: `1px solid ${C.border}`,
  },
  metricTile: {
    background: C.panel,
    padding: '10px 12px',
    minHeight: 62,
  },
  metricLabel: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 9.5,
    letterSpacing: '0.1em',
    color: C.textFaint,
    textTransform: 'uppercase',
  },
  metricVal: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 16,
    fontWeight: 500,
    marginTop: 4,
    fontVariantNumeric: 'tabular-nums',
  },
  metricBar: {
    height: 2,
    background: C.borderSoft,
    marginTop: 6,
    overflow: 'hidden',
  },
  metricBarFill: {
    height: '100%',
    transition: 'width 200ms',
  },
  canvasWrap: {
    position: 'relative',
    background: C.bg,
    border: `1px solid ${C.border}`,
    aspectRatio: '1',
    width: '100%',
    maxWidth: 720,
    margin: '0 auto',
    minHeight: 360,
  },
  canvas: {
    display: 'block',
    width: '100%',
    height: '100%',
  },
  canvasLegend: {
    position: 'absolute',
    top: 10,
    right: 10,
    background: C.bg + 'd8',
    border: `1px solid ${C.borderSoft}`,
    padding: '8px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    display: 'inline-block',
    borderRadius: 0,
  },
  legendLabel: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 10,
    color: C.textDim,
  },
  notesRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)',
    gap: 14,
  },
  diagnosisCard: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderLeft: `3px solid ${C.amber}`,
    padding: '14px 16px',
  },
  historyCard: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    padding: '12px 14px',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardEyebrow: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 9.5,
    letterSpacing: '0.18em',
    color: C.textFaint,
    textTransform: 'uppercase',
  },
  cardTag: {
    fontFamily: '"Fraunces", serif',
    fontStyle: 'italic',
    fontSize: 12,
    color: C.amber,
  },
  diagnosisLine: {
    fontFamily: '"Fraunces", Georgia, serif',
    fontSize: 13.5,
    lineHeight: 1.55,
    color: C.text,
    margin: '6px 0 0',
  },
  histLegend: {
    display: 'flex',
    gap: 12,
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 9.5,
    color: C.textDim,
    marginTop: 4,
  },
  right: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  tabs: {
    display: 'flex',
    gap: 0,
    borderBottom: `1px solid ${C.border}`,
  },
  tabBtn: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    borderBottom: `2px solid transparent`,
    color: C.textDim,
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 11.5,
    letterSpacing: '0.1em',
    padding: '10px 0',
    cursor: 'pointer',
    textTransform: 'lowercase',
  },
  tabBtnActive: {
    color: C.amber,
    borderBottomColor: C.amber,
  },
  sliders: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    padding: '14px 4px 4px',
  },
  sliderRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  sliderHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sliderLabel: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 11.5,
    color: C.textDim,
    letterSpacing: '0.02em',
  },
  sliderValue: {
    fontFamily: '"IBM Plex Mono", monospace',
    fontSize: 11.5,
    color: C.amber,
    fontVariantNumeric: 'tabular-nums',
  },
  slider: {
    width: '100%',
    accentColor: C.amber,
  },
  glossary: {
    marginTop: 6,
    padding: '12px 14px',
    background: C.panel,
    border: `1px solid ${C.border}`,
  },
  glossRow: {
    display: 'flex',
    gap: 10,
    fontSize: 11.5,
    lineHeight: 1.4,
    marginTop: 6,
  },
  glossTerm: {
    fontFamily: '"IBM Plex Mono", monospace',
    color: C.teal,
    minWidth: 110,
    fontSize: 10.5,
  },
  glossDef: {
    fontFamily: '"Fraunces", serif',
    fontStyle: 'italic',
    color: C.textDim,
    fontSize: 12,
  },
  footer: {
    marginTop: 26,
    paddingTop: 18,
    borderTop: `1px solid ${C.border}`,
    fontFamily: '"Fraunces", Georgia, serif',
    fontSize: 13,
    fontStyle: 'normal',
    color: C.textDim,
    lineHeight: 1.55,
    maxWidth: 920,
  },
};

// ─── Font + slider styling injection ────────────────────────────────────────

function FontImports() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;1,9..144,300;1,9..144,400&family=IBM+Plex+Mono:wght@300;400;500&family=IBM+Plex+Sans:wght@300;400;500&display=swap');

      body { background: ${C.bg}; margin: 0; }
      * { box-sizing: border-box; }

      input[type="range"].vcs-slider {
        -webkit-appearance: none;
        appearance: none;
        height: 18px;
        background: transparent;
        cursor: pointer;
      }
      input[type="range"].vcs-slider::-webkit-slider-runnable-track {
        height: 2px;
        background: ${C.border};
      }
      input[type="range"].vcs-slider::-moz-range-track {
        height: 2px;
        background: ${C.border};
      }
      input[type="range"].vcs-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 12px;
        height: 12px;
        background: ${C.amber};
        margin-top: -5px;
        border: none;
        border-radius: 0;
        transition: background 120ms;
      }
      input[type="range"].vcs-slider::-webkit-slider-thumb:hover {
        background: ${C.amberBright};
      }
      input[type="range"].vcs-slider::-moz-range-thumb {
        width: 12px;
        height: 12px;
        background: ${C.amber};
        border: none;
        border-radius: 0;
      }

      button:hover {
        color: ${C.amber} !important;
      }
      button[style*="${C.amberDim}"]:hover {
        color: ${C.bg} !important;
      }

      @media (max-width: 980px) {
        [data-vcs-main] {
          grid-template-columns: 1fr !important;
        }
      }
    `}</style>
  );
}
