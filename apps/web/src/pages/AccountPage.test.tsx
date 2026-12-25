import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AppLayout } from '../components/AppLayout';
import { authErrorMessage } from '../lib/errors';
import { LanguageProvider } from '../lib/i18n';
import {
  AccountPageContent,
  formatCooldown,
  isCooldownActive,
  submitPasswordChange,
  submitUsernameChange,
  validatePasswordForm,
  validateUsernameForm,
} from './AccountPage';

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;
let authState: { user: { id: string; username: string; role: 'player' | 'admin' } | null; updateUser: ReturnType<typeof vi.fn> } = {
  user: { id: 'user-1', username: 'old_name', role: 'player' },
  updateUser: vi.fn(),
};

vi.mock('../lib/auth', () => ({ useAuth: () => authState }));

function wrap(ui: React.ReactNode, entries = ['/account']) {
  return renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter initialEntries={entries}>{ui}</MemoryRouter>
    </LanguageProvider>,
  );
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalLocalStorage === undefined) {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  } else {
    globalThis.localStorage = originalLocalStorage;
  }
  vi.restoreAllMocks();
  authState = {
    user: { id: 'user-1', username: 'old_name', role: 'player' },
    updateUser: vi.fn(),
  };
});

describe('account settings page', () => {
  it('validates username and password forms with the current rules', () => {
    expect(validateUsernameForm('', 'new_name')).toBe('INVALID_INPUT');
    expect(validateUsernameForm('secret123', 'ab')).toBe('INVALID_INPUT');
    expect(validateUsernameForm('secret123', 'bad name')).toBe('INVALID_INPUT');
    expect(validateUsernameForm('secret123', ' new_name ')).toBeNull();
    expect(validateUsernameForm('secret123', 'name_with_123')).toBeNull();

    expect(validatePasswordForm('', 'newsecret123', 'newsecret123')).toBe('INVALID_INPUT');
    expect(validatePasswordForm('secret123', 'short', 'short')).toBe('INVALID_INPUT');
    expect(validatePasswordForm('secret123', 'newsecret123', 'different123')).toBe('PASSWORD_MISMATCH');
    expect(validatePasswordForm('secret123', 'newsecret123', 'newsecret123')).toBeNull();
  });

  it('treats the seven-day boundary as elapsed and formats active cooldowns', () => {
    const now = Date.parse('2026-12-25T00:00:00.000Z');
    const exact = new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
    expect(isCooldownActive('2026-12-25T00:00:00.001Z', now)).toBe(true);
    expect(isCooldownActive(exact, Date.parse(exact) - 1)).toBe(true);
    expect(isCooldownActive(exact, Date.parse(exact))).toBe(false);
    expect(isCooldownActive(null, now)).toBe(false);
    expect(formatCooldown(exact, 'en', Date.parse(exact))).toBeNull();
    expect(formatCooldown('2027-06-15T12:00:00.000Z', 'en', now)).toContain('2027');
  });

  it('renders separate forms and disables only the field whose cooldown is active', () => {
    globalThis.localStorage = {
      getItem: () => 'en',
      setItem: () => undefined,
    } as unknown as Storage;
    const now = Date.parse('2026-12-25T00:00:00.000Z');
    const html = wrap(
      <AccountPageContent
        user={{ id: 'user-1', username: 'old_name', role: 'player' }}
        updateUser={() => undefined}
        initialStatus={{
          usernameChangeAvailableAt: '2027-01-01T00:00:00.000Z',
          passwordChangeAvailableAt: null,
        }}
        initialNow={now}
      />,
    );
    expect((html.match(/<form/g) ?? []).length).toBe(2);
    expect(html).toContain('Change username');
    expect(html).toContain('Change password');
    expect(html).toContain('You can change your username again from');
    expect(html).not.toContain('You can change your password again from');
    expect(html).toContain('disabled');
    expect(html).toContain('old_name');
  });

  it('submits username changes, calls updateUser on success, and returns localized error codes', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: 'user-1', username: 'new_name', role: 'player' } }),
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const updateUser = vi.fn();

    const result = await submitUsernameChange({
      currentPassword: 'secret123',
      username: ' new_name ',
      updateUser,
    });
    expect(result).toEqual({ ok: true, user: { id: 'user-1', username: 'new_name', role: 'player' } });
    expect(updateUser).toHaveBeenCalledWith({ id: 'user-1', username: 'new_name', role: 'player' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/account/username',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ currentPassword: 'secret123', username: 'new_name' }) }),
    );

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ error: 'ACCOUNT_COOLDOWN' }),
    } as never);
    const failed = await submitUsernameChange({ currentPassword: 'secret123', username: 'next_name', updateUser });
    expect(failed).toEqual({ ok: false, error: 'ACCOUNT_COOLDOWN' });
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(authErrorMessage('ACCOUNT_COOLDOWN', 'vi')).toContain('7 ngày');
  });

  it('validates password confirmation and submits password changes with updateUser on success', async () => {
    const updateUser = vi.fn();
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: 'user-1', username: 'old_name', role: 'player' } }),
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const mismatch = await submitPasswordChange({
      currentPassword: 'secret123',
      newPassword: 'newsecret123',
      confirmPassword: 'different123',
      updateUser,
    });
    expect(mismatch).toEqual({ ok: false, error: 'PASSWORD_MISMATCH' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(authErrorMessage('PASSWORD_MISMATCH', 'en')).toBe('The password confirmation does not match.');

    const result = await submitPasswordChange({
      currentPassword: 'secret123',
      newPassword: 'newsecret123',
      confirmPassword: 'newsecret123',
      updateUser,
    });
    expect(result.ok).toBe(true);
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/account/password',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ currentPassword: 'secret123', newPassword: 'newsecret123', confirmPassword: 'newsecret123' }),
      }),
    );
  });

  it('links the header username to /account and keeps /account behind auth', () => {
    const layoutHtml = wrap(<AppLayout />, ['/lobby']);
    expect(layoutHtml).toContain('href="/account"');
    expect(layoutHtml).toContain('old_name');

    const protectedRoute = (
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/account" element={<div>account-screen</div>} />
        </Route>
        <Route path="/login" element={<div>login-screen</div>} />
      </Routes>
    );
    expect(wrap(protectedRoute)).toContain('account-screen');
    authState.user = null;
    expect(wrap(protectedRoute)).not.toContain('account-screen');
  });
});
