import { lazy, Suspense, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Fonts } from './shared/Fonts';
import { Header } from './shared/Header';
import { Footer } from './shared/Footer';
import { InstallButton, IOSInstallHint } from './pwa/InstallPrompt';
import { UpdateToast } from './pwa/UpdateToast';
import { useOnlineStatus } from './pwa/useOnlineStatus';
import { C, FONT } from './shared/theme';

const Simulator = lazy(() => import('./simulator/VectorCohesionSimulator'));
const Philosophy = lazy(() => import('./philosophy/Philosophy'));
const Lunch = lazy(() => import('./lunch/LunchScenario'));

type Tab = 'simulator' | 'lunch' | 'philosophy';

function readTabFromHash(): Tab {
  if (typeof location === 'undefined') return 'simulator';
  const h = location.hash.toLowerCase();
  if (h.startsWith('#philosophy')) return 'philosophy';
  if (h.startsWith('#lunch')) return 'lunch';
  return 'simulator';
}

export default function App() {
  const [tab, setTab] = useState<Tab>(readTabFromHash);
  const online = useOnlineStatus();

  // Sync tab ↔ hash. Preserve query-style suffixes (e.g. #simulator?s=...)
  useEffect(() => {
    const onHash = () => setTab(readTabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const current = location.hash.toLowerCase();
    const desiredPrefix = `#${tab}`;
    if (!current.startsWith(desiredPrefix)) {
      // Only replace the bare-tab prefix; don't clobber share-state suffixes
      // when the suffix belongs to the same tab we're switching to.
      const suffixIdx = current.indexOf('?');
      const suffix = suffixIdx >= 0 ? current.slice(suffixIdx) : '';
      const sameTabSuffix =
        (tab === 'simulator' && current.startsWith('#simulator')) ||
        (tab === 'lunch' && current.startsWith('#lunch'));
      const newHash = `#${tab}${sameTabSuffix ? suffix : ''}`;
      history.replaceState(null, '', newHash);
    }
  }, [tab]);

  // Set correct theme-color when tab changes (both are dark — same value)
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', C.bg);
  }, [tab]);

  return (
    <>
      <Fonts />

      <div style={styles.app}>
        <Header
          tab={tab}
          onTabChange={(t) => {
            // When clicking a tab, normalize hash (no share state)
            history.replaceState(null, '', `#${t}`);
            setTab(t);
            // Scroll to top on tab switch
            window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          }}
          rightSlot={
            <>
              {!online && <span style={styles.offlineBadge}>offline</span>}
              <InstallButton />
            </>
          }
        />

        <main style={styles.main}>
          <Suspense fallback={<TabFallback />}>
            {tab === 'simulator' ? (
              <Simulator />
            ) : tab === 'lunch' ? (
              <Lunch />
            ) : (
              <Philosophy />
            )}
          </Suspense>
        </main>

        <Footer />
      </div>

      <UpdateToast />
      <IOSInstallHint />
    </>
  );
}

function TabFallback() {
  return (
    <div style={styles.fallback} role="status" aria-live="polite">
      <span>loading…</span>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  app: {
    minHeight: '100dvh',
    background: C.bg,
    color: C.text,
    display: 'flex',
    flexDirection: 'column',
  },
  main: {
    flex: '1 1 auto',
    minWidth: 0,
  },
  offlineBadge: {
    fontFamily: FONT.mono,
    fontSize: 10,
    letterSpacing: '0.18em',
    color: C.crimson,
    border: `1px solid ${C.crimsonDim}`,
    padding: '4px 8px',
    textTransform: 'uppercase',
  },
  fallback: {
    display: 'flex',
    justifyContent: 'center',
    padding: '80px 20px',
    fontFamily: FONT.mono,
    fontSize: 11,
    letterSpacing: '0.2em',
    color: C.textFaint,
    textTransform: 'uppercase',
  },
};
