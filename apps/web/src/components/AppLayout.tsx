import { Suspense } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useLanguage } from '../lib/i18n';
import { SocketProvider, useSocket } from '../lib/socket';
import { LanguageSelector } from './LanguageSelector';

export function AppLayout() {
  return (
    <SocketProvider>
      <LayoutContent />
    </SocketProvider>
  );
}

function LayoutContent() {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const { t } = useLanguage();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink className="topbar-brand" to="/lobby" aria-label={t('nav.backLobby')}>
          <span className="brand-mark" aria-hidden="true">B!</span>
          <span className="brand-name">Bang! <em>Online</em></span>
        </NavLink>
        <nav className="topbar-nav" aria-label={t('nav.main')}>
          <NavLink to="/lobby">{t('nav.lobby')}</NavLink>
          <NavLink to="/account">{t('nav.account')}</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">{t('nav.admin')}</NavLink>}
        </nav>
        <div className="topbar-user">
          <LanguageSelector />
          <span className={`connection-pill ${connected ? 'is-online' : 'is-offline'}`}>
            <span className="status-dot" aria-hidden="true" />
            {connected ? t('nav.connected') : t('nav.reconnecting')}
          </span>
          <NavLink className="user-name" to="/account">{user?.username}</NavLink>
          <button className="btn btn-quiet btn-small" onClick={handleLogout}>
            {t('nav.logout')}
          </button>
        </div>
      </header>
      <main className="page">
        <Suspense fallback={<div className="screen-center">{t('app.opening')}</div>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="app-footer">
        <span>Bang! Online</span>
        <span>{t('nav.footer')}</span>
      </footer>
    </div>
  );
}
