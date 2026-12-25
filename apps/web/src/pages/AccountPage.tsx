import { useEffect, useState, type FormEvent } from 'react';
import type { AuthUser } from '@bang/game';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { authErrorMessage } from '../lib/errors';
import { useLanguage } from '../lib/i18n';

export const ACCOUNT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,24}$/;

export interface AccountStatus {
  usernameChangeAvailableAt: string | null;
  passwordChangeAvailableAt: string | null;
}

interface AccountPageContentProps {
  user: AuthUser;
  updateUser(user: AuthUser): void;
  initialStatus?: AccountStatus;
  initialNow?: number;
}

type SubmitResult = { ok: true; user: AuthUser } | { ok: false; error: string };

export function validateUsernameForm(currentPassword: string, username: string): string | null {
  if (!currentPassword || !USERNAME_PATTERN.test(username.trim())) return 'INVALID_INPUT';
  return null;
}

export function validatePasswordForm(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (!currentPassword || newPassword.length < 8 || newPassword.length > 200 || !confirmPassword) {
    return 'INVALID_INPUT';
  }
  if (newPassword !== confirmPassword) return 'PASSWORD_MISMATCH';
  return null;
}

export function isCooldownActive(availableAt: string | null, nowMs = Date.now()): boolean {
  if (!availableAt) return false;
  const time = Date.parse(availableAt);
  return Number.isFinite(time) && time > nowMs;
}

export function formatCooldown(
  availableAt: string | null,
  language: 'vi' | 'en',
  nowMs = Date.now(),
): string | null {
  if (!availableAt || !isCooldownActive(availableAt, nowMs)) return null;
  const date = new Date(availableAt);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export async function submitUsernameChange(input: {
  currentPassword: string;
  username: string;
  updateUser(user: AuthUser): void;
}): Promise<SubmitResult> {
  const error = validateUsernameForm(input.currentPassword, input.username);
  if (error) return { ok: false, error };
  try {
    const data = await api<{ user: AuthUser }>('/api/auth/account/username', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: input.currentPassword, username: input.username.trim() }),
    });
    input.updateUser(data.user);
    return { ok: true, user: data.user };
  } catch (err) {
    return { ok: false, error: err instanceof ApiError ? err.code : 'INTERNAL' };
  }
}

export async function submitPasswordChange(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  updateUser(user: AuthUser): void;
}): Promise<SubmitResult> {
  const error = validatePasswordForm(input.currentPassword, input.newPassword, input.confirmPassword);
  if (error) return { ok: false, error };
  try {
    const data = await api<{ user: AuthUser }>('/api/auth/account/password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        confirmPassword: input.confirmPassword,
      }),
    });
    input.updateUser(data.user);
    return { ok: true, user: data.user };
  } catch (err) {
    return { ok: false, error: err instanceof ApiError ? err.code : 'INTERNAL' };
  }
}

export function AccountPageContent({ user, updateUser, initialStatus, initialNow }: AccountPageContentProps) {
  const { language, t } = useLanguage();
  const [usernameAvailableAt, setUsernameAvailableAt] = useState(initialStatus?.usernameChangeAvailableAt ?? null);
  const [passwordAvailableAt, setPasswordAvailableAt] = useState(initialStatus?.passwordChangeAvailableAt ?? null);
  const [statusError, setStatusError] = useState('');
  const [now, setNow] = useState(initialNow ?? Date.now());

  const [newUsername, setNewUsername] = useState('');
  const [usernameCurrentPassword, setUsernameCurrentPassword] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [usernameSuccess, setUsernameSuccess] = useState(false);
  const [busyUsername, setBusyUsername] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [busyPassword, setBusyPassword] = useState(false);

  useEffect(() => {
    if (initialStatus) return;
    let active = true;
    api<{ account: AuthUser } & AccountStatus>('/api/auth/account')
      .then((data) => {
        if (!active) return;
        setUsernameAvailableAt(data.usernameChangeAvailableAt);
        setPasswordAvailableAt(data.passwordChangeAvailableAt);
      })
      .catch((err) => {
        if (active) setStatusError(err instanceof ApiError ? err.code : 'INTERNAL');
      });
    return () => { active = false; };
  }, [initialStatus]);

  useEffect(() => {
    if (initialNow !== undefined) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [initialNow]);

  useEffect(() => () => {
    setUsernameCurrentPassword('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }, []);

  const usernameCoolingDown = isCooldownActive(usernameAvailableAt, now);
  const passwordCoolingDown = isCooldownActive(passwordAvailableAt, now);
  const usernameCooldownText = formatCooldown(usernameAvailableAt, language, now);
  const passwordCooldownText = formatCooldown(passwordAvailableAt, language, now);

  async function handleUsernameSubmit(event: FormEvent) {
    event.preventDefault();
    setUsernameError('');
    setUsernameSuccess(false);
    setBusyUsername(true);
    const result = await submitUsernameChange({
      currentPassword: usernameCurrentPassword,
      username: newUsername,
      updateUser,
    });
    if (result.ok) {
      setUsernameCurrentPassword('');
      setNewUsername('');
      setUsernameSuccess(true);
      const nextNow = Date.now();
      setNow(nextNow);
      setUsernameAvailableAt(new Date(nextNow + ACCOUNT_COOLDOWN_MS).toISOString());
    } else {
      setUsernameError(result.error);
    }
    setBusyUsername(false);
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);
    setBusyPassword(true);
    const result = await submitPasswordChange({
      currentPassword,
      newPassword,
      confirmPassword,
      updateUser,
    });
    if (result.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(true);
      const nextNow = Date.now();
      setNow(nextNow);
      setPasswordAvailableAt(new Date(nextNow + ACCOUNT_COOLDOWN_MS).toISOString());
    } else {
      setPasswordError(result.error);
    }
    setBusyPassword(false);
  }

  const usernameDisabled = usernameCoolingDown || busyUsername;
  const passwordDisabled = passwordCoolingDown || busyPassword;

  return <div className="stack account-page">
    <header className="page-head">
      <div>
        <h1>{t('account.title')}</h1>
        <p className="hint">{t('account.description')}</p>
      </div>
    </header>

    <section className="panel account-current">
      <span className="eyebrow">{t('account.currentUsername')}</span>
      <strong>{user.username}</strong>
    </section>

    {statusError && <p className="error" role="alert">{t('account.loadError')}</p>}

    <div className="account-grid">
      <section className="panel">
        <h2>{t('account.usernameSection')}</h2>
        {usernameCooldownText ? <p className="hint account-cooldown">{t('account.cooldownUsername', { date: usernameCooldownText })}</p> : null}
        <form className="form" onSubmit={(event) => void handleUsernameSubmit(event)}>
          <label className="field">
            {t('account.newUsername')}
            <input
              value={newUsername}
              onChange={(event) => setNewUsername(event.target.value)}
              autoComplete="username"
              disabled={usernameDisabled}
              required
            />
          </label>
          <p className="hint">{t('account.usernameRule')}</p>
          <label className="field">
            {t('account.currentPassword')}
            <input
              type="password"
              value={usernameCurrentPassword}
              onChange={(event) => setUsernameCurrentPassword(event.target.value)}
              autoComplete="current-password"
              disabled={usernameDisabled}
              required
            />
          </label>
          {usernameError && <p className="error" role="alert">{authErrorMessage(usernameError, language)}</p>}
          {usernameSuccess && <p className="hint account-success" role="status">{t('account.usernameSuccess')}</p>}
          <button type="submit" className="btn btn-primary" disabled={usernameDisabled}>
            {busyUsername ? t('account.saving') : t('account.saveUsername')}
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>{t('account.passwordSection')}</h2>
        {passwordCooldownText ? <p className="hint account-cooldown">{t('account.cooldownPassword', { date: passwordCooldownText })}</p> : null}
        <form className="form" onSubmit={(event) => void handlePasswordSubmit(event)}>
          <label className="field">
            {t('account.currentPassword')}
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              disabled={passwordDisabled}
              required
            />
          </label>
          <label className="field">
            {t('account.newPassword')}
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              disabled={passwordDisabled}
              required
            />
          </label>
          <p className="hint">{t('account.passwordRule')}</p>
          <label className="field">
            {t('account.confirmPassword')}
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              disabled={passwordDisabled}
              required
            />
          </label>
          {passwordError && <p className="error" role="alert">{authErrorMessage(passwordError, language)}</p>}
          {passwordSuccess && <p className="hint account-success" role="status">{t('account.passwordSuccess')}</p>}
          <button type="submit" className="btn btn-primary" disabled={passwordDisabled}>
            {busyPassword ? t('account.saving') : t('account.savePassword')}
          </button>
        </form>
      </section>
    </div>
  </div>;
}

export function AccountPage() {
  const { user, updateUser } = useAuth();
  if (!user) return null;
  return <AccountPageContent user={user} updateUser={updateUser} />;
}
