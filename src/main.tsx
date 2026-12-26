import {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {I18nProvider} from './i18n';
import './index.css';

const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const OverlayApp = lazy(() => import('./components/OverlayApp'));

const pathname = location.pathname.replace(/\/+$/, '');
const isAdmin = pathname === '/admin';
const isOverlay =
  new URLSearchParams(location.search).get('overlay') === '1' || pathname === '/overlay';

if (isOverlay) {
  document.documentElement.classList.add('overlay-window');
  document.body.classList.add('overlay-window');
}

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    {isAdmin ? (
      <Suspense fallback={null}>
        <AdminDashboard />
      </Suspense>
    ) : isOverlay ? (
      <Suspense fallback={null}>
        <OverlayApp />
      </Suspense>
    ) : (
      <App />
    )}
  </I18nProvider>
);

if (import.meta.env.PROD && !isOverlay && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // ignore service worker registration failures in restricted environments
    });
  });
}
