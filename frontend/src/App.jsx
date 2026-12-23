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

function Layout({ children }) {
  return (
    <div className="min-h-screen bg-slate-950 ambient-bg">
      <Navbar />
      <main className="z-content max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Suspense fallback={<LoadingSpinner fullPage />}>{children}</Suspense>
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
  return isAuthenticated ? <Layout><HomeRedirect /></Layout> : <LandingPage />;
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
              <Layout><RequestsPage /></Layout>
            </ProtectedRoute>
          } />
          <Route path="/predictions" element={
            <ProtectedRoute>
              <Layout><PredictionsPage /></Layout>
            </ProtectedRoute>
          } />

          {/* Admin-only pages */}
          <Route path="/analytics" element={
            <AdminOnly>
              <Layout><AnalyticsPage /></Layout>
            </AdminOnly>
          } />
          <Route path="/alerts" element={
            <AdminOnly>
              <Layout><AlertsPage /></Layout>
            </AdminOnly>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
