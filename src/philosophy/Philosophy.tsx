import { useMemo, type CSSProperties } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
// Vite raw import — the source-of-truth markdown lives at the repo root.
import md from '../../vector_cohesion_philosophy.md?raw';
import { C, FONT } from '../shared/theme';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** A small static SVG echo of the simulator: thin amber arrows converging
 * to one bright system vector, with a dashed civic vector behind. */
function CohesionFlourish() {
  const cx = 60, cy = 60, R = 50;
  const civicAngle = -Math.PI / 6; // ~ -30°
  // A few thin agent arrows
  const agents: Array<{ a: number; len: number; x: number; y: number; opacity: number }> = [
    { a: -Math.PI / 5, len: 16, x: -20, y: -8, opacity: 0.55 },
    { a: -Math.PI / 4, len: 14, x: -10, y: 12, opacity: 0.45 },
    { a: -Math.PI / 7, len: 18, x: 6, y: -16, opacity: 0.55 },
    { a: -Math.PI / 6, len: 13, x: 18, y: 6, opacity: 0.5 },
    { a: -Math.PI / 4.5, len: 12, x: -2, y: 22, opacity: 0.4 },
  ];
  return (
    <svg
      viewBox="0 0 120 120"
      width="120"
      height="120"
      style={styles.flourish}
      aria-hidden="true"
    >
      {/* civic vector — dashed amber dim */}
      <line
        x1={cx}
        y1={cy}
        x2={cx + Math.cos(civicAngle) * R * 0.78}
        y2={cy + Math.sin(civicAngle) * R * 0.78}
        stroke={C.amberDim}
        strokeWidth={1.4}
        strokeDasharray="4 3"
      />
      {/* agent arrows */}
      {agents.map((g, i) => {
        const px = cx + g.x;
        const py = cy + g.y;
        const ex = px + Math.cos(g.a) * g.len;
        const ey = py + Math.sin(g.a) * g.len;
        return (
          <g key={i} opacity={g.opacity}>
            <line x1={px} y1={py} x2={ex} y2={ey} stroke={C.amber} strokeWidth={1} />
            <circle cx={ex} cy={ey} r={1.4} fill={C.amber} />
          </g>
        );
      })}
      {/* system vector — thick bright */}
      <line
        x1={cx}
        y1={cy}
        x2={cx + Math.cos(civicAngle - 0.05) * R * 0.62}
        y2={cy + Math.sin(civicAngle - 0.05) * R * 0.62}
        stroke={C.amberBright}
        strokeWidth={2.6}
      />
      {/* origin dot */}
      <circle cx={cx} cy={cy} r={2.5} fill={C.bg} stroke={C.amber} strokeWidth={1} />
    </svg>
  );
}

export default function Philosophy() {
  // Track index of section-level h2s as we render so we can prepend Roman numerals.
  // We compute this at render time from the markdown source, not from the DOM.
  const h2Index = useMemo(() => {
    let count = 0;
    const map = new Map<string, number>();
    for (const line of md.split('\n')) {
      const m = /^##\s+(.+?)\s*$/.exec(line);
      if (m) {
        map.set(m[1].trim(), count);
        count++;
      }
    }
    return map;
  }, []);

  const components: Components = useMemo(
    () => ({
      h1: () => null, // suppress — page header lives in shell
      h2: ({ children, ...rest }) => {
        const text = String(children).replace(/^[IVX]+\.\s*/, '').trim();
        const idx = h2Index.get(String(children).trim()) ?? h2Index.get(text);
        const numeral = typeof idx === 'number' ? ROMAN[idx] || `${idx + 1}` : null;
        // Strip leading roman + dot from the rendered text since we render it separately
        const cleaned = String(children).replace(/^[IVX]+\.\s*/, '');
        return (
          <h2 className="section" {...rest}>
            {numeral && <span className="eyebrow">§ {numeral}</span>}
            {cleaned}
          </h2>
        );
      },
      a: ({ href, children, ...rest }) => {
        const isExternal = !!href && /^https?:\/\//.test(href);
        return (
          <a
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            {...rest}
          >
            {children}
          </a>
        );
      },
    }),
    [h2Index],
  );

  return (
    <div style={styles.shell}>
      <div style={styles.flourishWrap}>
        <CohesionFlourish />
        <div style={styles.flourishCaption}>companion essay</div>
      </div>

      <article className="prose">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {md}
        </ReactMarkdown>
      </article>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  shell: {
    color: C.text,
    fontFamily: FONT.sans,
    background: C.bg,
  },
  flourishWrap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    paddingTop: 40,
  },
  flourish: {
    display: 'block',
  },
  flourishCaption: {
    fontFamily: FONT.mono,
    fontSize: 10,
    letterSpacing: '0.22em',
    color: C.textFaint,
    textTransform: 'uppercase',
    marginTop: -4,
  },
};
