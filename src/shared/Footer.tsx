import type { CSSProperties } from 'react';
import { C, FONT } from './theme';

export function Footer() {
  return (
    <footer style={styles.footer}>
      <div style={styles.inner}>
        The simulation does not answer <em style={styles.em}>"is diversity good or bad?"</em> — only:
        <em style={styles.em}>
          {' '}
          under what conditions do diverse agents align into a productive collective, and under what
          conditions do they fragment into opposing vectors?
        </em>
      </div>
      <div style={styles.meta}>
        Vector × Cohesion · v0.1 · pedagogical · not a predictor
      </div>
    </footer>
  );
}

const styles: Record<string, CSSProperties> = {
  footer: {
    marginTop: 40,
    padding: '24px clamp(16px, 4vw, 40px) 32px',
    borderTop: `1px solid ${C.border}`,
  },
  inner: {
    fontFamily: FONT.serif,
    fontSize: 13.5,
    color: C.textDim,
    lineHeight: 1.6,
    maxWidth: 920,
    margin: '0 auto',
  },
  em: { fontStyle: 'italic', color: C.text },
  meta: {
    fontFamily: FONT.mono,
    fontSize: 10,
    letterSpacing: '0.18em',
    color: C.textFaint,
    marginTop: 18,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
};
