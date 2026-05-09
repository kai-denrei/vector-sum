import type { CSSProperties } from 'react';
import { C, FONT } from '../shared/theme';
import { useServiceWorkerUpdate } from './useServiceWorkerUpdate';

export function UpdateToast() {
  const { needsRefresh, updateApp } = useServiceWorkerUpdate();
  if (!needsRefresh) return null;

  return (
    <div role="status" aria-live="polite" style={styles.wrap}>
      <span style={styles.text}>New version available</span>
      <button onClick={updateApp} style={styles.btn} className="vcs-btn">
        refresh
      </button>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  wrap: {
    position: 'fixed',
    bottom: 16,
    right: 16,
    zIndex: 1000,
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderLeft: `3px solid ${C.amber}`,
    padding: '10px 12px 10px 14px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 6px 24px rgba(0,0,0,0.5)',
    maxWidth: 'calc(100vw - 32px)',
  },
  text: {
    fontFamily: FONT.mono,
    fontSize: 11.5,
    letterSpacing: '0.06em',
    color: C.text,
  },
  btn: {
    background: 'transparent',
    border: `1px solid ${C.amberDim}`,
    color: C.amber,
    fontFamily: FONT.mono,
    fontSize: 11,
    letterSpacing: '0.1em',
    padding: '6px 12px',
    cursor: 'pointer',
    textTransform: 'lowercase',
  },
};
