import { describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';
import { hashToken, SESSION_COOKIE } from './session';

const env = { nodeEnv: 'test' as const, port: 0, databaseUrl: 'postgres://unused' };

describe('auth routes', () => {
  it('registers with valid invite, auto-login, me, logout', async () => {
    const store = new MemoryStore();
    await store.createInvite({ code: 'INVITE01', maxUses: 1, expiresAt: null, note: '', createdBy: null });
    const app = buildApp({ store, env });

    const reg = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'an1', password: 'secret123', inviteCode: 'INVITE01' },
    });
    expect(reg.statusCode).toBe(201);
    expect(reg.json()).toEqual({
      user: { id: expect.any(String), username: 'an1', role: 'player' },
    });
    const cookie = reg.headers['set-cookie']!.toString().split(';')[0]!;
    expect(cookie.startsWith(`${SESSION_COOKIE}=`)).toBe(true);

    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.username).toBe('an1');

    const reuse = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'binh', password: 'secret123', inviteCode: 'INVITE01' },
    });
    expect(reuse.statusCode).toBe(400);
    expect(reuse.json()).toEqual({ error: 'INVITE_EXHAUSTED' });
    expect(reuse.headers['set-cookie']).toBeUndefined();

    const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } });
    expect(logout.statusCode).toBe(204);
    const meAfter = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(meAfter.statusCode).toBe(401);
    await app.close();
  });

  it('rejects disabled/expired invites without setting a session', async () => {
    const store = new MemoryStore();
    await store.createInvite({
      code: 'EXPIREDX',
      maxUses: 1,
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
      note: '',
      createdBy: null,
    });
    await store.createInvite({ code: 'DISABLED', maxUses: 1, expiresAt: null, note: '', createdBy: null });
    const disabled = (await store.listInvites()).find((i) => i.code === 'DISABLED')!;
    await store.updateInvite(disabled.id, { disabled: true });
    const app = buildApp({ store, env });

    const expired = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'an1', password: 'secret123', inviteCode: 'EXPIREDX' },
    });
    expect(expired.statusCode).toBe(400);
    expect(expired.json()).toEqual({ error: 'INVITE_EXPIRED' });
    expect(expired.headers['set-cookie']).toBeUndefined();

    const off = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'binh', password: 'secret123', inviteCode: 'DISABLED' },
    });
    expect(off.statusCode).toBe(400);
    expect(off.json()).toEqual({ error: 'INVITE_INVALID' });
    expect(off.headers['set-cookie']).toBeUndefined();
    await app.close();
  });

  it('rejects duplicate username with 409 and does not consume another use', async () => {
    const store = new MemoryStore();
    await store.createInvite({ code: 'MULTI123', maxUses: 2, expiresAt: null, note: '', createdBy: null });
    const app = buildApp({ store, env });
    await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'an1', password: 'secret123', inviteCode: 'MULTI123' },
    });
    const dup = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'an1', password: 'secret123', inviteCode: 'MULTI123' },
    });
    expect(dup.statusCode).toBe(409);
    expect(dup.json()).toEqual({ error: 'USERNAME_TAKEN' });
    expect(dup.headers['set-cookie']).toBeUndefined();
    const invite = (await store.listInvites()).find((i) => i.code === 'MULTI123')!;
    expect(invite.usedCount).toBe(1);
    await app.close();
  });

  it('login rejects wrong password and succeeds with right one', async () => {
    const store = new MemoryStore();
    await store.createInvite({ code: 'INVITE02', maxUses: 1, expiresAt: null, note: '', createdBy: null });
    const app = buildApp({ store, env });
    await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'an1', password: 'secret123', inviteCode: 'INVITE02' },
    });

    const bad = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'an1', password: 'wrongpass' },
    });
    expect(bad.statusCode).toBe(401);
    expect(bad.json()).toEqual({ error: 'INVALID_CREDENTIALS' });

    const ok = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'an1', password: 'secret123' },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user).toEqual({ id: expect.any(String), username: 'an1', role: 'player' });
    expect(ok.headers['set-cookie']!.toString()).toContain(`${SESSION_COOKIE}=`);
    await app.close();
  });

  it('rejects invalid input without creating user', async () => {
    const store = new MemoryStore();
    const app = buildApp({ store, env });
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'ab', password: 'secret123', inviteCode: 'X' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'INVALID_INPUT' });
    expect(await store.findUserByUsername('ab')).toBeNull();
    await app.close();
  });

  it('rejects expired sessions', async () => {
    const store = new MemoryStore();
    const user = await store.createUser({ username: 'an1', passwordHash: 'h', role: 'player' });
    const token = 'expired-token';
    await store.createSession({
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });
    const app = buildApp({ store, env });
    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
    });
    expect(res.statusCode).toBe(401);
    await app.close();
  });
});
