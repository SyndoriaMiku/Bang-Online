import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { localizedErrorMessage } from '../lib/errors';
import { useLanguage } from '../lib/i18n';
import { CARD_BACK } from '../lib/assets';
import { LanguageSelector } from '../components/LanguageSelector';

export function RegisterPage() {
  const { user, register } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/lobby" replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorCode('');
    setSubmitting(true);
    try {
      await register(username.trim(), password, inviteCode.trim().toUpperCase());
      navigate('/lobby');
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INTERNAL';
      setErrorCode(code);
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
        <div className="auth-toolbar">
          <LanguageSelector />
        </div>
        <div className="auth-brand-row">
          <img src={CARD_BACK} alt="" className="auth-card-back" />
          <div><span className="eyebrow">{t('auth.registerEyebrow')}</span><div className="brand">Bang! <span>Online</span></div></div>
        </div>
        <p className="subtitle">{t('auth.registerTitle')}</p>
        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            {t('auth.inviteCode')}
            <input
              className="mono-input"
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value.toUpperCase())}
              placeholder={t('auth.invitePlaceholder')}
              required
            />
          </label>
          <label className="field">
            {t('auth.username')}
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
            {t('auth.password')}
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          {errorCode && <p className="error" role="alert">{localizedErrorMessage('auth', errorCode, language)}</p>}
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? t('auth.registering') : t('auth.register')}
          </button>
        </form>
        <p className="hint">
          {t('auth.hasAccount')} <Link to="/login">{t('auth.loginLink')}</Link>
        </p>
      </motion.div>
    </div>
  );
}
