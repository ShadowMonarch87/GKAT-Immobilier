import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ThemeProvider }          from './context/ThemeContext';
import { AuthProvider, useAuth }  from './context/AuthContext';
import { Toaster }                from './components/ui';
import Navbar                     from './components/layout/Navbar';
import HomePage                   from './pages/public/HomePage';
import BiensPage                  from './pages/public/BiensPage';
import CartePage                  from './pages/public/CartePage';
import LoginPage                  from './pages/auth/LoginPage';
import RegisterPage               from './pages/auth/RegisterPage';
import ForgotPasswordPage         from './pages/auth/ForgotPasswordPage';
import DashboardPage              from './pages/dashboard/DashboardPage';
import PaiementsDoc               from './pages/public/PaiementsDoc';

/* Redirige vers /login en mémorisant la page d'origine */
function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>
      Chargement…
    </div>
  );
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Pages publiques */}
      <Route path="/"      element={<><Navbar /><HomePage /></>} />
      <Route path="/biens" element={<><Navbar /><BiensPage /></>} />
      <Route path="/carte" element={<><Navbar /><CartePage /></>} />

      {/* Auth */}
      <Route path="/login"           element={<LoginPage />} />
      <Route path="/register"        element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Documentation */}
      <Route path="/paiements-info" element={<><Navbar /><PaiementsDoc /></>} />

      {/* Dashboard protégé */}
      <Route path="/dashboard" element={
        <PrivateRoute><DashboardPage /></PrivateRoute>
      } />
      <Route path="/dashboard/publier" element={
        <PrivateRoute><DashboardPage initialTab="new" /></PrivateRoute>
      } />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
          <Toaster />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
