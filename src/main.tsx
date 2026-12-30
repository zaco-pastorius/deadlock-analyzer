import {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {I18nProvider} from './i18n';
import {isTauriDesktop, keepDoubleClickFromMaximizing} from './utils/desktopBridge';
import './index.css';

const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const OverlayApp = lazy(() => import('./components/OverlayApp'));
const CounterMiniApp = lazy(() => import('./components/CounterMiniApp'));

const pathname = location.pathname.replace(/\/+$/, '');
const isAdmin = pathname === '/admin';
const overlayParam = new URLSearchParams(location.search).get('overlay');
const isCounterMini = overlayParam === 'counter';
const isOverlayUrl = overlayParam === '1' || isCounterMini || pathname === '/overlay';
// The overlay ships only in the desktop app; `npm run dev` keeps it reachable for UI work
const isOverlay = isOverlayUrl && (isTauriDesktop() || import.meta.env.DEV);

if (isOverlayUrl && !isOverlay) {
  history.replaceState(null, '', '/');
}

if (isOverlay) {
  document.documentElement.classList.add('overlay-window');
  document.body.classList.add('overlay-window');
  keepDoubleClickFromMaximizing();
}

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    {isAdmin ? (
      <Suspense fallback={null}>
        <AdminDashboard />
      </Suspense>
    ) : isOverlay ? (
      <Suspense fallback={null}>
        {isCounterMini ? <CounterMiniApp /> : <OverlayApp />}
      </Suspense>
    ) : (
      <App />
    )}
  </I18nProvider>
);

if (isTauriDesktop()) {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void (async () => {
        try {
          const hadController = Boolean(navigator.serviceWorker.controller);
          const registrations = await navigator.serviceWorker.getRegistrations();
          const unregistered = await Promise.all(
            registrations.map((reg) => reg.unregister().catch(() => false))
          );
          let deletedCaches = false;
          if ('caches' in window) {
            const keys = await caches.keys();
            if (keys.length > 0) {
              await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
              deletedCaches = true;
            }
          }
          const removedAny =
            hadController || unregistered.some(Boolean) || (registrations.length > 0 && deletedCaches);
          if (removedAny && !sessionStorage.getItem('dlaz_sw_cleared')) {
            sessionStorage.setItem('dlaz_sw_cleared', '1');
            window.location.reload();
          }
        } catch {
          // ignore cleanup failures in restricted WebView2 environments
        }
      })();
    });
  }
} else if (import.meta.env.PROD && !isOverlay && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // ignore service worker registration failures in restricted environments
    });
  });
}
