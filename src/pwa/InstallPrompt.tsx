import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { C, FONT } from '../shared/theme';

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const DISMISS_KEY = 'vcs.install.dismissed';

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // iPad on iOS 13+ reports MacIntel; check touch support
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (ua.includes('Macintosh') && 'ontouchend' in document)
  );
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS-specific
    // @ts-expect-error - non-standard
    navigator.standalone === true
  );
}

/** Small "install" pill shown in the header on Chromium browsers. */
export function InstallButton() {
  const [event, setEvent] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(isStandalone());

  useEffect(() => {
    if (installed) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as BIPEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [installed]);

  if (installed || !event) return null;

  return (
    <button
      onClick={async () => {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === 'accepted') setEvent(null);
      }}
      className="vcs-btn vcs-tap"
      style={styles.pill}
      aria-label="Install Vector × Cohesion"
    >
      ↓ install
    </button>
  );
}

/** One-time dismissible iOS A2HS hint, only shown to non-installed iOS Safari users. */
export function IOSInstallHint() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isIOS() || isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY)) return;
    // Delay so it doesn't smack the user on first paint
    const t = window.setTimeout(() => setShow(true), 4000);
    return () => window.clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <div role="dialog" aria-label="Install hint" style={styles.hint}>
      <div style={styles.hintRow}>
        <div style={styles.hintText}>
          Install for offline reading. Tap{' '}
          <span style={styles.hintMark} aria-label="share">
            ⇧
          </span>{' '}
          then{' '}
          <em style={{ color: C.amber, fontStyle: 'italic' }}>Add to Home Screen</em>.
        </div>
        <button
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, '1');
            setShow(false);
          }}
          className="vcs-btn"
          style={styles.hintClose}
          aria-label="Dismiss install hint"
        >
          ×
        </button>
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  pill: {
    background: 'transparent',
    border: `1px solid ${C.amberDim}`,
    color: C.amber,
    fontFamily: FONT.mono,
    fontSize: 11.5,
    letterSpacing: '0.1em',
    padding: '8px 14px',
    cursor: 'pointer',
    textTransform: 'lowercase',
  },
  hint: {
    position: 'fixed',
    left: 12,
    right: 12,
    bottom: 12,
    zIndex: 999,
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderLeft: `3px solid ${C.amber}`,
    padding: '12px 14px',
    boxShadow: '0 6px 24px rgba(0,0,0,0.5)',
  },
  hintRow: {
    display: 'flex',
    gap: 12,
    alignItems: 'flex-start',
  },
  hintText: {
    fontFamily: FONT.serif,
    fontSize: 14,
    color: C.text,
    lineHeight: 1.45,
    flex: 1,
  },
  hintMark: {
    fontFamily: FONT.mono,
    color: C.amber,
    fontSize: 14,
  },
  hintClose: {
    background: 'transparent',
    border: 'none',
    color: C.textDim,
    fontSize: 22,
    lineHeight: 1,
    cursor: 'pointer',
    padding: '0 4px',
    minHeight: 28,
  },
};
