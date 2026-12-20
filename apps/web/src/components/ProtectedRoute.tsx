import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useLanguage } from '../lib/i18n';

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  if (loading) return <div className="screen-center">{t('app.loading')}</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function AdminRoute() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  if (loading) return <div className="screen-center">{t('app.loading')}</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/lobby" replace />;
  return <Outlet />;
}
