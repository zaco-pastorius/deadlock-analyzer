import {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {I18nProvider} from './i18n';
import './index.css';

const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const isAdmin = location.pathname.replace(/\/+$/, '') === '/admin';

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    {isAdmin ? (
      <Suspense fallback={null}>
        <AdminDashboard />
      </Suspense>
    ) : (
      <App />
    )}
  </I18nProvider>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // ignore service worker registration failures in restricted environments
    });
  });
}
