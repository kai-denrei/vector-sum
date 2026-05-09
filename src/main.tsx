import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Register the service worker manually so we control update UX.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        registerSW({
          immediate: true,
          onRegisterError(err) {
            // eslint-disable-next-line no-console
            console.warn('[pwa] sw register failed', err);
          },
        });
      })
      .catch(() => {
        // dev mode without PWA — fine
      });
  });
}
