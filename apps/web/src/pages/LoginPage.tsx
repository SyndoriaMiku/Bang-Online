import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { authErrorMessage } from '../lib/errors';
import { CARD_BACK } from '../lib/assets';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/lobby" replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/lobby');
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INTERNAL';
      setError(
        code === 'INVALID_INPUT' ? 'Nhập tên đăng nhập và mật khẩu.' : authErrorMessage(code),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-screen">
      <motion.div
        className="auth-card"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="auth-brand-row">
          <img src={CARD_BACK} alt="" className="auth-card-back" />
          <div><span className="eyebrow">Bàn bài của anh em</span><div className="brand">Bang! <span>Online</span></div></div>
        </div>
        <p className="subtitle">Mời bạn nhập cuộc. Tên và mật khẩu sẽ giữ chỗ cho ván sau.</p>
        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            Tên đăng nhập
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="field">
            Mật khẩu
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Đang vào…' : 'Lên bàn chơi'}
          </button>
        </form>
        <p className="hint">
          Chưa có tài khoản? <Link to="/register">Đăng ký bằng mã mời</Link>
        </p>
      </motion.div>
    </div>
  );
}
