import { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell.jsx';
import { LoadingPanel } from './components/UI.jsx';
import { AuthProvider, useAuth } from './lib/AuthContext.jsx';
import { I18nProvider } from './lib/I18nContext.jsx';
import { ToastProvider } from './lib/ToastContext.jsx';
import { LoginPage } from './pages/LoginPage.jsx';

// Route-level code splitting for fast initial load (NFR-005)
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx').then((m) => ({ default: m.DashboardPage })));
const JobCardsListPage = lazy(() => import('./pages/JobCardsListPage.jsx').then((m) => ({ default: m.JobCardsListPage })));
const NewJobCardPage = lazy(() => import('./pages/NewJobCardPage.jsx').then((m) => ({ default: m.NewJobCardPage })));
const JobCardDetailPage = lazy(() => import('./pages/JobCardDetailPage.jsx').then((m) => ({ default: m.JobCardDetailPage })));
const CustomersPage = lazy(() => import('./pages/CustomersPage.jsx').then((m) => ({ default: m.CustomersPage })));
const VehiclesPage = lazy(() => import('./pages/VehiclesPage.jsx').then((m) => ({ default: m.VehiclesPage })));
const GaragesPage = lazy(() => import('./pages/GaragesPage.jsx').then((m) => ({ default: m.GaragesPage })));
const PlaceholderPage = lazy(() => import('./pages/PlaceholderPage.jsx').then((m) => ({ default: m.PlaceholderPage })));

function ProtectedRoutes() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="auth-page"><LoadingPanel /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell />;
}

function LoginGuard() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="auth-page"><LoadingPanel /></div>;
  if (user) return <Navigate to="/" replace />;
  return <LoginPage />;
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <HashRouter>
            <Suspense fallback={<LoadingPanel />}>
              <Routes>
                <Route path="/login" element={<LoginGuard />} />
                <Route element={<ProtectedRoutes />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="/job-cards" element={<JobCardsListPage />} />
                  <Route path="/job-cards/new" element={<NewJobCardPage />} />
                  <Route path="/job-cards/:id" element={<JobCardDetailPage />} />
                  <Route path="/customers" element={<CustomersPage />} />
                  <Route path="/vehicles" element={<VehiclesPage />} />
                  <Route path="/garages" element={<GaragesPage />} />
                  <Route path="/invoices" element={<PlaceholderPage titleKey="nav.invoices" textKey="app.phase3Soon" icon="receipt" />} />
                  <Route path="/reports" element={<PlaceholderPage titleKey="nav.reports" textKey="app.phase4Soon" icon="chart" />} />
                  <Route path="/admin" element={<PlaceholderPage titleKey="nav.admin" textKey="app.phase4Soon" icon="settings" />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </Suspense>
          </HashRouter>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}
