import { describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';
import { hashPassword } from '../auth/password';
import { createSession, SESSION_COOKIE } from '../auth/session';

const env = { nodeEnv: 'test' as const, port: 0, databaseUrl: 'postgres://unused' };

async function seed(store: MemoryStore, username: string, role: 'admin' | 'player') {
  const user = await store.createUser({
    username,
    passwordHash: await hashPassword('secret123'),
    role,
  });
  const { token } = await createSession(store, user.id);
  return { user, cookie: `${SESSION_COOKIE}=${token}` };
}

describe('admin routes', () => {
  it('requires admin', async () => {
    const store = new MemoryStore();
    const app = buildApp({ store, env });
    const unauth = await app.inject({ method: 'GET', url: '/api/admin/invites' });
    expect(unauth.statusCode).toBe(401);
    expect(unauth.json()).toEqual({ error: 'UNAUTHORIZED' });

    const player = await seed(store, 'player1', 'player');
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/invites',
      headers: { cookie: player.cookie },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toEqual({ error: 'FORBIDDEN' });
    await app.close();
  });

  it('creates invite with defaults, disables it, never leaks passwordHash', async () => {
    const store = new MemoryStore();
    const admin = await seed(store, 'admin1', 'admin');
    const app = buildApp({ store, env });

    const created = await app.inject({
      method: 'POST',
      url: '/api/admin/invites',
      headers: { cookie: admin.cookie },
      payload: {},
    });
    expect(created.statusCode).toBe(201);
    const invite = created.json().invite;
    expect(invite).toMatchObject({ maxUses: 1, usedCount: 0, disabled: false, note: '' });
    expect(invite.code).toMatch(/^[A-Z2-9]{8}$/);
    const days = (new Date(invite.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/admin/invites/${invite.id}`,
      headers: { cookie: admin.cookie },
      payload: { disabled: true },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().invite.disabled).toBe(true);

    const users = await app.inject({
      method: 'GET',
      url: '/api/admin/users',
      headers: { cookie: admin.cookie },
    });
    expect(users.statusCode).toBe(200);
    expect(users.json().users).toEqual([{ id: admin.user.id, username: 'admin1', role: 'admin' }]);
    await app.close();
  });

  it('supports custom invite fields and rejects invalid edits', async () => {
    const store = new MemoryStore();
    const admin = await seed(store, 'admin1', 'admin');
    const app = buildApp({ store, env });

    const created = await app.inject({
      method: 'POST',
      url: '/api/admin/invites',
      headers: { cookie: admin.cookie },
      payload: { maxUses: 3, expiresInDays: null, note: 'for friends' },
    });
    expect(created.statusCode).toBe(201);
    const invite = created.json().invite;
    expect(invite).toMatchObject({ maxUses: 3, expiresAt: null, note: 'for friends' });

    const bad = await app.inject({
      method: 'POST',
      url: '/api/admin/invites',
      headers: { cookie: admin.cookie },
      payload: { maxUses: 0 },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toEqual({ error: 'INVALID_INPUT' });

    const badDate = await app.inject({
      method: 'PATCH',
      url: `/api/admin/invites/${invite.id}`,
      headers: { cookie: admin.cookie },
      payload: { expiresAt: 'not-a-date' },
    });
    expect(badDate.statusCode).toBe(400);

    const missing = await app.inject({
      method: 'PATCH',
      url: '/api/admin/invites/00000000-0000-0000-0000-000000000000',
      headers: { cookie: admin.cookie },
      payload: { disabled: true },
    });
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toEqual({ error: 'NOT_FOUND' });
    await app.close();
  });
});
