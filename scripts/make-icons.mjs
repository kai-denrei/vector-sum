// Generate PWA icons + favicon from a single SVG source.
// Design: amber arrow on near-black background — echoes the simulator's system vector.
// Output:
//   public/icons/icon-192.png
//   public/icons/icon-512.png
//   public/icons/icon-maskable.png  (with safe-area padding)
//   public/icons/apple-touch-icon-180.png
//   public/favicon.svg

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const iconsDir = resolve(root, 'public/icons');
const publicDir = resolve(root, 'public');

const C = {
  bg: '#0c0a08',
  amber: '#d9a05a',
  amberBright: '#edb872',
  amberDim: '#9c7a45',
  border: '#2c2620',
};

/**
 * Build the artwork SVG.
 * @param {object} opts
 * @param {number} opts.size  – square output size
 * @param {number} opts.pad   – padding (safe-area) in *output* pixels for maskable
 */
function makeSvg({ size, pad = 0 }) {
  const inner = size - pad * 2;
  const cx = size / 2;
  const cy = size / 2;
  // Arrow geometry — angle slightly off horizontal so it feels alive
  const angle = -0.18; // radians
  const arrowLen = inner * 0.42;
  const ex = cx + Math.cos(angle) * arrowLen;
  const ey = cy + Math.sin(angle) * arrowLen;
  const sx = cx - Math.cos(angle) * arrowLen * 0.55;
  const sy = cy - Math.sin(angle) * arrowLen * 0.55;
  const arrowW = inner * 0.06;
  const headSize = inner * 0.11;

  // Arrowhead points
  const ax1 = ex - Math.cos(angle) * headSize - Math.cos(angle - Math.PI / 2) * headSize * 0.55;
  const ay1 = ey - Math.sin(angle) * headSize - Math.sin(angle - Math.PI / 2) * headSize * 0.55;
  const ax2 = ex - Math.cos(angle) * headSize * 0.7;
  const ay2 = ey - Math.sin(angle) * headSize * 0.7;
  const ax3 = ex - Math.cos(angle) * headSize + Math.cos(angle - Math.PI / 2) * headSize * 0.55;
  const ay3 = ey - Math.sin(angle) * headSize + Math.sin(angle - Math.PI / 2) * headSize * 0.55;

  // Two faint companion arrows (echo of agent vectors)
  const ghost = (offX, offY, lengthMul, alpha) => {
    const gsx = cx + offX - Math.cos(angle) * arrowLen * 0.3 * lengthMul;
    const gsy = cy + offY - Math.sin(angle) * arrowLen * 0.3 * lengthMul;
    const gex = cx + offX + Math.cos(angle) * arrowLen * 0.5 * lengthMul;
    const gey = cy + offY + Math.sin(angle) * arrowLen * 0.5 * lengthMul;
    return `<line x1="${gsx.toFixed(1)}" y1="${gsy.toFixed(1)}" x2="${gex.toFixed(1)}" y2="${gey.toFixed(1)}" stroke="${C.amberDim}" stroke-opacity="${alpha}" stroke-width="${(arrowW * 0.4).toFixed(1)}" stroke-linecap="round"/>`;
  };

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${C.bg}"/>
  <!-- subtle grid hint -->
  <g stroke="${C.amber}" stroke-opacity="0.05" stroke-width="${Math.max(0.5, size / 256)}">
    ${Array.from({ length: 9 }, (_, i) => {
      const p = (i + 1) * (size / 10);
      return `<line x1="${p}" y1="0" x2="${p}" y2="${size}"/><line x1="0" y1="${p}" x2="${size}" y2="${p}"/>`;
    }).join('')}
  </g>
  <!-- companion ghost arrows -->
  ${ghost(-inner * 0.18, -inner * 0.06, 0.7, 0.45)}
  ${ghost(-inner * 0.05, inner * 0.16, 0.6, 0.4)}
  ${ghost(inner * 0.08, -inner * 0.18, 0.55, 0.35)}
  <!-- main arrow shaft -->
  <line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}"
        stroke="${C.amberBright}" stroke-width="${arrowW.toFixed(1)}" stroke-linecap="round"/>
  <!-- arrowhead -->
  <polygon points="${ex.toFixed(1)},${ey.toFixed(1)} ${ax1.toFixed(1)},${ay1.toFixed(1)} ${ax2.toFixed(1)},${ay2.toFixed(1)} ${ax3.toFixed(1)},${ay3.toFixed(1)}"
           fill="${C.amberBright}"/>
  <!-- origin hub -->
  <circle cx="${cx}" cy="${cy}" r="${(arrowW * 0.9).toFixed(1)}" fill="${C.bg}" stroke="${C.amber}" stroke-width="${Math.max(1, size / 256)}"/>
</svg>`;
}

async function writePng(svg, outPath, size) {
  const buf = Buffer.from(svg);
  await sharp(buf, { density: 600 }).resize(size, size).png().toFile(outPath);
  console.log('wrote', outPath);
}

async function main() {
  await mkdir(iconsDir, { recursive: true });

  const standard = makeSvg({ size: 512 });
  // Maskable: shrink the artwork into the safe area (~80% of canvas)
  const maskable = makeSvg({ size: 512, pad: 64 });

  // Standard PWA icons
  await writePng(standard, resolve(iconsDir, 'icon-192.png'), 192);
  await writePng(standard, resolve(iconsDir, 'icon-512.png'), 512);

  // Maskable
  await writePng(maskable, resolve(iconsDir, 'icon-maskable.png'), 512);

  // Apple touch icon (180×180)
  await writePng(standard, resolve(iconsDir, 'apple-touch-icon-180.png'), 180);

  // SVG favicon — same artwork, rendered as SVG directly
  await writeFile(resolve(publicDir, 'favicon.svg'), standard, 'utf8');
  console.log('wrote', resolve(publicDir, 'favicon.svg'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
