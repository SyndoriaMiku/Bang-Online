import { describe, expect, it, vi } from 'vitest';
import { ensureAdmin } from './bootstrap';
import { MemoryStore } from '../db/memoryStore';
import { verifyPassword } from '../auth/password';

describe('ensureAdmin', () => {
  it('creates admin when none exists and env provided', async () => {
    const store = new MemoryStore();
    await ensureAdmin(store, {
      nodeEnv: 'test',
      port: 0,
      databaseUrl: 'x',
      adminUsername: 'boss',
      adminPassword: 'secret123',
    });
    expect(await store.countAdmins()).toBe(1);
    const user = await store.findUserByUsername('boss');
    expect(user?.role).toBe('admin');
    expect(user?.passwordHash).not.toBe('secret123');
    expect(await verifyPassword(user!.passwordHash, 'secret123')).toBe(true);
  });

  it('does nothing when admin exists', async () => {
    const store = new MemoryStore();
    await store.createUser({ username: 'old', passwordHash: 'h', role: 'admin' });
    await ensureAdmin(store, {
      nodeEnv: 'test',
      port: 0,
      databaseUrl: 'x',
      adminUsername: 'boss',
      adminPassword: 'secret123',
    });
    expect(await store.countAdmins()).toBe(1);
    expect(await store.findUserByUsername('boss')).toBeNull();
  });

  it('warns when no admin and env missing', async () => {
    const store = new MemoryStore();
    const log = { info: vi.fn(), warn: vi.fn() };
    await ensureAdmin(store, { nodeEnv: 'test', port: 0, databaseUrl: 'x' }, log);
    expect(await store.countAdmins()).toBe(0);
    expect(log.warn).toHaveBeenCalled();
  });

  it('throws on invalid admin credentials', async () => {
    const store = new MemoryStore();
    await expect(
      ensureAdmin(store, {
        nodeEnv: 'test',
        port: 0,
        databaseUrl: 'x',
        adminUsername: 'boss',
        adminPassword: 'short',
      }),
    ).rejects.toThrow('Invalid ADMIN_USERNAME/ADMIN_PASSWORD');
  });
});
