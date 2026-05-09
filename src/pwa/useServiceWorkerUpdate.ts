// Wires SW `waiting` → consent → SKIP_WAITING → controllerchange → reload.
// NEVER calls skipWaiting() unconditionally.

import { useEffect, useState } from 'react';

type UpdateState = {
  needsRefresh: boolean;
  updateApp: () => void;
};

export function useServiceWorkerUpdate(): UpdateState {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let mounted = true;

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg || !mounted) return;

      const check = () => {
        if (reg.waiting && mounted) setWaiting(reg.waiting);
      };
      check();

      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller && mounted) {
            setWaiting(sw);
          }
        });
      });
    });

    const onControllerChange = () => window.location.reload();
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  return {
    needsRefresh: waiting !== null,
    updateApp: () => waiting?.postMessage({ type: 'SKIP_WAITING' }),
  };
}
