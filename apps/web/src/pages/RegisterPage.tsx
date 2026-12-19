import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { authErrorMessage } from '../lib/errors';
import { CARD_BACK } from '../lib/assets';

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/lobby" replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(username.trim(), password, inviteCode.trim().toUpperCase());
      navigate('/lobby');
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INTERNAL';
      setError(authErrorMessage(code));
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
          <div><span className="eyebrow">Lời mời riêng</span><div className="brand">Bang! <span>Online</span></div></div>
        </div>
        <p className="subtitle">Nhập mã mời của chủ bàn để lập tài khoản.</p>
        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            Mã mời
            <input
              className="mono-input"
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
              placeholder="VD: ABCD2345"
              required
            />
          </label>
          <label className="field">
            Tên đăng nhập
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              minLength={3}
              maxLength={24}
              required
            />
          </label>
          <label className="field">
            Mật khẩu
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Đang tạo…' : 'Nhận lời mời'}
          </button>
        </form>
        <p className="hint">
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      </motion.div>
    </div>
  );
}
