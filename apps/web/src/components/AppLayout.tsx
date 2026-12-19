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
        <div className="topbar-brand">
          Bang! <span>Online</span>
        </div>
        <nav className="topbar-nav">
          <NavLink to="/lobby">Phòng chơi</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">Quản trị</NavLink>}
        </nav>
        <div className="topbar-user">
          <span className={connected ? 'status-dot online' : 'status-dot offline'} />
          <span>{connected ? 'Đã kết nối' : 'Mất kết nối'}</span>
          <strong>{user?.username}</strong>
          <button className="btn btn-secondary btn-small" onClick={handleLogout}>
            Đăng xuất
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
