import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { SocketProvider, useSocket } from '../lib/socket';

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
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink className="topbar-brand" to="/lobby" aria-label="Bang! Online — về sảnh">
          <span className="brand-mark" aria-hidden="true">B!</span>
          <span className="brand-name">Bang! <em>Online</em></span>
        </NavLink>
        <nav className="topbar-nav" aria-label="Điều hướng chính">
          <NavLink to="/lobby">Sảnh chơi</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">Quản trị</NavLink>}
        </nav>
        <div className="topbar-user">
          <span className={`connection-pill ${connected ? 'is-online' : 'is-offline'}`}>
            <span className="status-dot" aria-hidden="true" />
            {connected ? 'Đang kết nối' : 'Đang nối lại'}
          </span>
          <span className="user-name">{user?.username}</span>
          <button className="btn btn-quiet btn-small" onClick={handleLogout}>
            Thoát
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
      <footer className="app-footer">
        <span>Bang! Online</span>
        <span>Chơi cùng bạn bè</span>
      </footer>
    </div>
  );
}
