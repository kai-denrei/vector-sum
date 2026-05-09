import type { CSSProperties, ReactNode } from 'react';
import { C, FONT } from './theme';

type Tab = 'simulator' | 'lunch' | 'philosophy';

type Props = {
  tab: Tab;
  onTabChange: (t: Tab) => void;
  rightSlot?: ReactNode;
};

export function Header({ tab, onTabChange, rightSlot }: Props) {
  return (
    <header style={styles.header}>
      <div style={styles.headerInner}>
        <div style={styles.titleBlock}>
          <div style={styles.eyebrow}>SYSTEMS-THINKING MODEL · v0.1</div>
          <h1 style={styles.title}>
            <span style={styles.titleItalic}>Vector</span>
            <span style={styles.titleAmp}> ✕ </span>
            <span style={styles.titleItalic}>Cohesion</span>
          </h1>
          <div style={styles.dek}>
            A field of arrows. Some align with the civic goal; some pull elsewhere.
            Institutions and friction decide which.
          </div>
        </div>
        {rightSlot && <div style={styles.headerRight}>{rightSlot}</div>}
      </div>

      <nav style={styles.tabs} aria-label="Sections">
        {(['simulator', 'lunch', 'philosophy'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => onTabChange(t)}
            className={tab === t ? 'vcs-btn-active' : 'vcs-btn'}
            style={{
              ...styles.tabBtn,
              ...(tab === t ? styles.tabBtnActive : {}),
            }}
            aria-current={tab === t ? 'page' : undefined}
          >
            {t}
          </button>
        ))}
      </nav>
      <div style={styles.rule} />
    </header>
  );
}

const styles: Record<string, CSSProperties> = {
  header: {
    padding: '24px clamp(16px, 4vw, 40px) 0',
    background: C.bg,
  },
  headerInner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 16,
    flexWrap: 'wrap',
    maxWidth: 1280,
    margin: '0 auto',
  },
  titleBlock: { minWidth: 0, flex: '1 1 auto' },
  eyebrow: {
    fontFamily: FONT.mono,
    fontSize: 10.5,
    letterSpacing: '0.18em',
    color: C.textFaint,
    marginBottom: 6,
  },
  title: {
    fontFamily: FONT.serif,
    fontSize: 'clamp(34px, 5.4vw, 56px)',
    fontWeight: 300,
    margin: 0,
    color: C.text,
    lineHeight: 1,
    letterSpacing: '-0.01em',
  },
  titleItalic: { fontStyle: 'italic', fontWeight: 400, color: C.amber },
  titleAmp: { color: C.textFaint, fontWeight: 200, margin: '0 0.05em' },
  dek: {
    fontFamily: FONT.serif,
    fontStyle: 'italic',
    fontSize: 'clamp(14px, 1.6vw, 16.5px)',
    color: C.textDim,
    marginTop: 10,
    maxWidth: 540,
    lineHeight: 1.4,
  },
  headerRight: {
    display: 'flex',
    gap: 10,
    alignItems: 'center',
    flexShrink: 0,
  },
  tabs: {
    display: 'flex',
    gap: 0,
    marginTop: 22,
    maxWidth: 1280,
    margin: '22px auto 0',
  },
  tabBtn: {
    background: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: C.textDim,
    fontFamily: FONT.mono,
    fontSize: 12,
    letterSpacing: '0.16em',
    padding: '14px 18px',
    cursor: 'pointer',
    textTransform: 'uppercase',
    minHeight: 44,
  },
  tabBtnActive: {
    color: C.amber,
    borderBottomColor: C.amber,
  },
  rule: {
    height: 1,
    background: `linear-gradient(to right, ${C.border}, ${C.border} 40%, transparent)`,
    maxWidth: 1280,
    margin: '0 auto',
  },
};
