import { describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';
import type { PublicUser } from '../db/store';
import { hashPassword } from './password';
import { createSession, hashToken, SESSION_COOKIE } from './session';
import { registerAccountRoutes } from './accountRoutes';
import type { AccountRealtime } from '../realtime/socket';

const env = { nodeEnv: 'test' as const, port: 0, databaseUrl: 'postgres://unused' };
const DAY_MS = 24 * 60 * 60 * 1000;

async function setup() {
  const store = new MemoryStore();
  const updates: Array<{ tokenHash: string; user: PublicUser }> = [];
  const disconnects: string[][] = [];
  const realtime: AccountRealtime = {
    updateSessionIdentity(tokenHash, user) { updates.push({ tokenHash, user }); },
    disconnectSessions(tokenHashes) { disconnects.push([...tokenHashes]); },
  };
  const app = buildApp({ store, env });
  registerAccountRoutes(app, { store, realtime });
  return { store, app, updates, disconnects, realtime };
}

async function userWithSession(
  store: MemoryStore,
  username: string,
  password: string,
  role: 'player' | 'admin' = 'player',
) {
  const user = await store.createUser({ username, passwordHash: await hashPassword(password), role });
  const session = await createSession(store, user.id);
  return { user, token: session.token, cookie: `${SESSION_COOKIE}=${session.token}` };
}

describe('account routes', () => {
  it('returns current account cooldown status only to authenticated users', async () => {
    const { store, app } = await setup();
    const { cookie } = await userWithSession(store, 'old_name', 'secret123');

    const anonymous = await app.inject({ method: 'GET', url: '/api/auth/account' });
    expect(anonymous.statusCode).toBe(401);
    expect(anonymous.json()).toEqual({ error: 'UNAUTHORIZED' });

    const status = await app.inject({ method: 'GET', url: '/api/auth/account', headers: { cookie } });
    expect(status.statusCode).toBe(200);
    expect(status.json()).toEqual({
      account: { id: expect.any(String), username: 'old_name', role: 'player' },
      usernameChangeAvailableAt: null,
      passwordChangeAvailableAt: null,
    });
    await app.close();
  });

  it('changes username with current-password verification, updates only the current session, and enforces its cooldown independently', async () => {
    const { store, app, updates, disconnects } = await setup();
    const first = await userWithSession(store, 'old_name', 'secret123');
    const secondSession = await createSession(store, first.user.id);

    const changed = await app.inject({
      method: 'POST',
      url: '/api/auth/account/username',
      headers: { cookie: first.cookie },
      payload: { currentPassword: 'secret123', username: ' new_name ' },
    });
    expect(changed.statusCode).toBe(200);
    expect(changed.json()).toEqual({ user: { id: first.user.id, username: 'new_name', role: 'player' } });
    expect(updates).toEqual([{ tokenHash: hashToken(first.token), user: { id: first.user.id, username: 'new_name', role: 'player' } }]);
    expect(disconnects).toEqual([]);

    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: first.cookie } });
    expect(me.json().user.username).toBe('new_name');
    const status = await app.inject({ method: 'GET', url: '/api/auth/account', headers: { cookie: first.cookie } });
    expect(status.json().account.username).toBe('new_name');
    const usernameAvailableAt = status.json().usernameChangeAvailableAt;
    expect(typeof usernameAvailableAt).toBe('string');
    expect(Date.parse(usernameAvailableAt)).toBeGreaterThan(Date.now() + 6.9 * DAY_MS);
    expect(Date.parse(usernameAvailableAt)).toBeLessThanOrEqual(Date.now() + 7.1 * DAY_MS);
    expect(status.json().passwordChangeAvailableAt).toBeNull();

    const blocked = await app.inject({
      method: 'POST',
      url: '/api/auth/account/username',
      headers: { cookie: first.cookie },
      payload: { currentPassword: 'secret123', username: 'another_name' },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toEqual({ error: 'ACCOUNT_COOLDOWN' });

    const passwordChanged = await app.inject({
      method: 'POST',
      url: '/api/auth/account/password',
      headers: { cookie: first.cookie },
      payload: { currentPassword: 'secret123', newPassword: 'newsecret123', confirmPassword: 'newsecret123' },
    });
    expect(passwordChanged.statusCode).toBe(200);
    expect(updates).toHaveLength(1);
    expect(disconnects).toEqual([[hashToken(secondSession.token)]]);
    await app.close();
  });

  it('rejects wrong current password, invalid usernames, and duplicate usernames without consuming cooldown', async () => {
    const { store, app, updates } = await setup();
    const user = await userWithSession(store, 'player_one', 'secret123');
    await userWithSession(store, 'taken_name', 'secret123');

    const wrong = await app.inject({
      method: 'POST', url: '/api/auth/account/username', headers: { cookie: user.cookie },
      payload: { currentPassword: 'wrong-pass', username: 'next_name' },
    });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toEqual({ error: 'INVALID_CREDENTIALS' });

    const invalid = await app.inject({
      method: 'POST', url: '/api/auth/account/username', headers: { cookie: user.cookie },
      payload: { currentPassword: 'secret123', username: 'ab' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toEqual({ error: 'INVALID_INPUT' });

    const taken = await app.inject({
      method: 'POST', url: '/api/auth/account/username', headers: { cookie: user.cookie },
      payload: { currentPassword: 'secret123', username: 'taken_name' },
    });
    expect(taken.statusCode).toBe(409);
    expect(taken.json()).toEqual({ error: 'USERNAME_TAKEN' });
    expect(updates).toEqual([]);

    const stillFree = await app.inject({
      method: 'POST', url: '/api/auth/account/username', headers: { cookie: user.cookie },
      payload: { currentPassword: 'secret123', username: 'next_name' },
    });
    expect(stillFree.statusCode).toBe(200);
    await app.close();
  });

  it('changes password and revokes other sessions while retaining the current one', async () => {
    const { store, app, disconnects } = await setup();
    const first = await userWithSession(store, 'player_one', 'secret123');
    const secondSession = await createSession(store, first.user.id);

    const changed = await app.inject({
      method: 'POST', url: '/api/auth/account/password', headers: { cookie: first.cookie },
      payload: { currentPassword: 'secret123', newPassword: 'newsecret123', confirmPassword: 'newsecret123' },
    });
    expect(changed.statusCode).toBe(200);
    expect(changed.json()).toEqual({ user: { id: first.user.id, username: 'player_one', role: 'player' } });
    expect(disconnects).toEqual([[hashToken(secondSession.token)]]);

    const currentMe = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: first.cookie } });
    expect(currentMe.statusCode).toBe(200);
    const revokedMe = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: `${SESSION_COOKIE}=${secondSession.token}` } });
    expect(revokedMe.statusCode).toBe(401);
    expect(revokedMe.json()).toEqual({ error: 'UNAUTHORIZED' });

    const oldLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'player_one', password: 'secret123' } });
    expect(oldLogin.statusCode).toBe(401);
    const newLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'player_one', password: 'newsecret123' } });
    expect(newLogin.statusCode).toBe(200);

    const status = await app.inject({ method: 'GET', url: '/api/auth/account', headers: { cookie: first.cookie } });
    expect(status.json().usernameChangeAvailableAt).toBeNull();
    expect(typeof status.json().passwordChangeAvailableAt).toBe('string');
    const blocked = await app.inject({
      method: 'POST', url: '/api/auth/account/password', headers: { cookie: first.cookie },
      payload: { currentPassword: 'newsecret123', newPassword: 'thirdsecret123', confirmPassword: 'thirdsecret123' },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toEqual({ error: 'ACCOUNT_COOLDOWN' });
    const usernameStillFree = await app.inject({
      method: 'POST', url: '/api/auth/account/username', headers: { cookie: first.cookie },
      payload: { currentPassword: 'newsecret123', username: 'renamed_player' },
    });
    expect(usernameStillFree.statusCode).toBe(200);
    await app.close();
  });

  it('rejects password mismatch, invalid new password, and wrong current password without revoking sessions', async () => {
    const { store, app, disconnects } = await setup();
    const first = await userWithSession(store, 'player_one', 'secret123');
    const secondSession = await createSession(store, first.user.id);

    const mismatch = await app.inject({
      method: 'POST', url: '/api/auth/account/password', headers: { cookie: first.cookie },
      payload: { currentPassword: 'secret123', newPassword: 'newsecret123', confirmPassword: 'different123' },
    });
    expect(mismatch.statusCode).toBe(400);
    expect(mismatch.json()).toEqual({ error: 'PASSWORD_MISMATCH' });

    const invalid = await app.inject({
      method: 'POST', url: '/api/auth/account/password', headers: { cookie: first.cookie },
      payload: { currentPassword: 'secret123', newPassword: 'short', confirmPassword: 'short' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toEqual({ error: 'INVALID_INPUT' });

    const wrong = await app.inject({
      method: 'POST', url: '/api/auth/account/password', headers: { cookie: first.cookie },
      payload: { currentPassword: 'wrong-pass', newPassword: 'newsecret123', confirmPassword: 'newsecret123' },
    });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toEqual({ error: 'INVALID_CREDENTIALS' });
    expect(disconnects).toEqual([]);

    const status = await app.inject({ method: 'GET', url: '/api/auth/account', headers: { cookie: first.cookie } });
    expect(status.json().passwordChangeAvailableAt).toBeNull();
    const currentMe = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: `${SESSION_COOKIE}=${secondSession.token}` } });
    expect(currentMe.statusCode).toBe(200);
    await app.close();
  });

  it('allows admin accounts to use the same self-service policy', async () => {
    const { store, app } = await setup();
    const admin = await userWithSession(store, 'admin_one', 'secret123', 'admin');
    const res = await app.inject({
      method: 'POST', url: '/api/auth/account/username', headers: { cookie: admin.cookie },
      payload: { currentPassword: 'secret123', username: 'admin_new' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().user).toMatchObject({ username: 'admin_new', role: 'admin' });
    await app.close();
  });
});
