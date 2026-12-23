import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";
import LoadingSpinner from "./components/LoadingSpinner";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";

// Signed-in pages load on demand, so the public pages stay small (no charts)
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const RequestsPage = lazy(() => import("./pages/RequestsPage"));
const PredictionsPage = lazy(() => import("./pages/PredictionsPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const AlertsPage = lazy(() => import("./pages/AlertsPage"));

function Layout({ children, light = false }) {
  return (
    <div className="app-shell min-h-screen bg-cream font-body">
      <a href="#content" className="app-skip">Skip to content</a>
      <Navbar />
      {/* No z-index on main: the drawer and modal must be able to cover the header */}
      <main id="content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Pages not yet redesigned keep a dark panel, as they still use the old dark styles */}
        <div className={light ? "" : "min-h-[70vh] rounded-lg bg-slate-950 p-4 font-sans text-slate-100 sm:p-6"}>
          <Suspense fallback={<LoadingSpinner fullPage />}>{children}</Suspense>
        </div>
      </main>
    </div>
  );
}

/** Redirect students away from admin-only pages */
function AdminOnly({ children }) {
  const { isAdmin, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/requests" replace />;
  return children;
}

/** Students land on /requests; admins on / */
function HomeRedirect() {
  const { isAdmin } = useAuth();
  return isAdmin ? <DashboardPage /> : <Navigate to="/requests" replace />;
}

/** "/" is the public landing page when signed out, the app home when signed in */
function Root() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Layout light><HomeRedirect /></Layout> : <LandingPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Signed out: landing. Admin: dashboard. Student: /requests */}
          <Route path="/" element={<Root />} />

          {/* Shared — both roles */}
          <Route path="/requests" element={
            <ProtectedRoute>
              <Layout light><RequestsPage /></Layout>
            </ProtectedRoute>
          } />
          <Route path="/predictions" element={
            <ProtectedRoute>
              <Layout light><PredictionsPage /></Layout>
            </ProtectedRoute>
          } />

          {/* Admin-only pages */}
          <Route path="/analytics" element={
            <AdminOnly>
              <Layout light><AnalyticsPage /></Layout>
            </AdminOnly>
          } />
          <Route path="/alerts" element={
            <AdminOnly>
              <Layout light><AlertsPage /></Layout>
            </AdminOnly>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
