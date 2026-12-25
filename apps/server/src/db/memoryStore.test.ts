import { describe, expect, it } from 'vitest';
import { MemoryStore } from './memoryStore';

const ACCOUNT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

describe('MemoryStore redeemInviteAndCreateUser', () => {
  it('allows exactly one of two concurrent redemptions of a 1-use invite', async () => {
    const store = new MemoryStore();
    await store.createInvite({ code: 'ONCE1234', maxUses: 1, expiresAt: null, note: '', createdBy: null });
    const now = new Date().toISOString();
    const results = await Promise.all([
      store.redeemInviteAndCreateUser({ code: 'ONCE1234', username: 'an', passwordHash: 'h1', now }),
      store.redeemInviteAndCreateUser({ code: 'ONCE1234', username: 'binh', passwordHash: 'h2', now }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.reason === 'invite_exhausted')).toHaveLength(1);
  });

  it('enforces independent username and password cooldowns at the exact 168-hour boundary', async () => {
    const store = new MemoryStore();
    const user = await store.createUser({ username: 'an', passwordHash: 'hash-0', role: 'player' });
    expect(user.usernameChangedAt).toBeNull();
    expect(user.passwordChangedAt).toBeNull();
    const startedAt = '2026-12-25T00:00:00.000Z';

    expect(await store.changeUsername({ userId: user.id, expectedPasswordHash: 'hash-0', username: 'binh', now: startedAt, cooldownMs: ACCOUNT_COOLDOWN_MS })).toBe('updated');
    expect(await store.changePassword({ userId: user.id, expectedPasswordHash: 'hash-0', passwordHash: 'hash-1', currentSessionTokenHash: 'current', now: startedAt, cooldownMs: ACCOUNT_COOLDOWN_MS })).toMatchObject({ result: 'updated' });

    const insideWindow = new Date(Date.parse(startedAt) + ACCOUNT_COOLDOWN_MS - 1).toISOString();
    const boundary = new Date(Date.parse(startedAt) + ACCOUNT_COOLDOWN_MS).toISOString();
    expect(await store.changeUsername({ userId: user.id, expectedPasswordHash: 'hash-1', username: 'cuong', now: insideWindow, cooldownMs: ACCOUNT_COOLDOWN_MS })).toBe('cooldown');
    expect(await store.changeUsername({ userId: user.id, expectedPasswordHash: 'hash-1', username: 'cuong', now: boundary, cooldownMs: ACCOUNT_COOLDOWN_MS })).toBe('updated');

    const updated = await store.findUserById(user.id);
    expect(updated).toMatchObject({ username: 'cuong', passwordHash: 'hash-1', usernameChangedAt: boundary, passwordChangedAt: startedAt });
  });

  it('rejects duplicate usernames and stale-password updates without consuming cooldowns or revoking sessions', async () => {
    const store = new MemoryStore();
    const first = await store.createUser({ username: 'first', passwordHash: 'hash-0', role: 'player' });
    await store.createUser({ username: 'taken', passwordHash: 'other-hash', role: 'player' });
    await store.createSession({ tokenHash: 'keep', userId: first.id, expiresAt: '2027-12-25T00:00:00.000Z' });
    await store.createSession({ tokenHash: 'other', userId: first.id, expiresAt: '2027-12-25T00:00:00.000Z' });

    expect(await store.changeUsername({ userId: first.id, expectedPasswordHash: 'hash-0', username: 'taken', now: '2026-12-25T00:00:00.000Z', cooldownMs: ACCOUNT_COOLDOWN_MS })).toBe('username_taken');
    expect(await store.changeUsername({ userId: first.id, expectedPasswordHash: 'stale-hash', username: 'next', now: '2026-12-25T00:00:00.000Z', cooldownMs: ACCOUNT_COOLDOWN_MS })).toBe('password_changed');
    const stalePassword = await store.changePassword({ userId: first.id, expectedPasswordHash: 'stale-hash', passwordHash: 'new-hash', currentSessionTokenHash: 'keep', now: '2026-12-25T00:00:00.000Z', cooldownMs: ACCOUNT_COOLDOWN_MS });
    expect(stalePassword).toEqual({ result: 'password_changed', revokedSessionTokenHashes: [] });
    expect(await store.findUserById(first.id)).toMatchObject({ username: 'first', passwordHash: 'hash-0', usernameChangedAt: null, passwordChangedAt: null });
    expect(await store.findSession('keep')).not.toBeNull();
    expect(await store.findSession('other')).not.toBeNull();
  });

  it('changes a password atomically while revoking only this user’s other sessions', async () => {
    const store = new MemoryStore();
    const user = await store.createUser({ username: 'player', passwordHash: 'hash-0', role: 'player' });
    const otherUser = await store.createUser({ username: 'other', passwordHash: 'hash-x', role: 'player' });
    for (const tokenHash of ['current-session', 'other-session-a', 'other-session-b']) {
      await store.createSession({ tokenHash, userId: user.id, expiresAt: '2027-12-25T00:00:00.000Z' });
    }
    await store.createSession({ tokenHash: 'unrelated-user-session', userId: otherUser.id, expiresAt: '2027-12-25T00:00:00.000Z' });
    const changedAt = '2026-12-25T12:30:00.000Z';

    const result = await store.changePassword({ userId: user.id, expectedPasswordHash: 'hash-0', passwordHash: 'hash-1', currentSessionTokenHash: 'current-session', now: changedAt, cooldownMs: ACCOUNT_COOLDOWN_MS });
    expect(result).toEqual({ result: 'updated', revokedSessionTokenHashes: ['other-session-a', 'other-session-b'] });
    expect(await store.findUserById(user.id)).toMatchObject({ passwordHash: 'hash-1', passwordChangedAt: changedAt });
    expect(await store.findSession('current-session')).not.toBeNull();
    expect(await store.findSession('other-session-a')).toBeNull();
    expect(await store.findSession('other-session-b')).toBeNull();
    expect(await store.findSession('unrelated-user-session')).not.toBeNull();
  });

  it('allows only one concurrent username change within a cooldown window', async () => {
    const store = new MemoryStore();
    const user = await store.createUser({ username: 'player', passwordHash: 'hash-0', role: 'player' });
    const now = '2026-12-25T00:00:00.000Z';
    const results = await Promise.all([
      store.changeUsername({ userId: user.id, expectedPasswordHash: 'hash-0', username: 'first-name', now, cooldownMs: ACCOUNT_COOLDOWN_MS }),
      store.changeUsername({ userId: user.id, expectedPasswordHash: 'hash-0', username: 'second-name', now, cooldownMs: ACCOUNT_COOLDOWN_MS }),
    ]);
    expect(results.filter((result) => result === 'updated')).toHaveLength(1);
    expect(results.filter((result) => result === 'cooldown')).toHaveLength(1);
  });

  it('allows only one concurrent password change and revokes sessions for the winner only', async () => {
    const store = new MemoryStore();
    const user = await store.createUser({ username: 'player', passwordHash: 'hash-0', role: 'player' });
    for (const tokenHash of ['session-winner', 'session-other']) {
      await store.createSession({ tokenHash, userId: user.id, expiresAt: '2027-12-25T00:00:00.000Z' });
    }
    const now = '2026-12-25T00:00:00.000Z';
    const results = await Promise.all([
      store.changePassword({ userId: user.id, expectedPasswordHash: 'hash-0', passwordHash: 'hash-1', currentSessionTokenHash: 'session-winner', now, cooldownMs: ACCOUNT_COOLDOWN_MS }),
      store.changePassword({ userId: user.id, expectedPasswordHash: 'hash-0', passwordHash: 'hash-2', currentSessionTokenHash: 'session-other', now, cooldownMs: ACCOUNT_COOLDOWN_MS }),
    ]);
    expect(results.filter((r) => r.result === 'updated')).toHaveLength(1);
    expect(results.filter((r) => r.result === 'password_changed')).toHaveLength(1);
    const updated = await store.findUserById(user.id);
    expect(['hash-1', 'hash-2']).toContain(updated?.passwordHash);
    const survivingSessions = [await store.findSession('session-winner'), await store.findSession('session-other')].filter(Boolean);
    expect(survivingSessions).toHaveLength(1);
  });

  it('rejects expired, disabled, unknown invites and duplicate username', async () => {
    const store = new MemoryStore();
    const past = new Date(Date.now() - 1000).toISOString();
    await store.createInvite({ code: 'EXPIRED1', maxUses: 5, expiresAt: past, note: '', createdBy: null });
    await store.createInvite({ code: 'DISABLED', maxUses: 5, expiresAt: null, note: '', createdBy: null });
    const disabled = (await store.listInvites()).find((i) => i.code === 'DISABLED')!;
    await store.updateInvite(disabled.id, { disabled: true });
    const now = new Date().toISOString();

    expect(
      await store.redeemInviteAndCreateUser({ code: 'EXPIRED1', username: 'a', passwordHash: 'h', now }),
    ).toEqual({ ok: false, reason: 'invite_expired' });
    expect(
      await store.redeemInviteAndCreateUser({ code: 'DISABLED', username: 'b', passwordHash: 'h', now }),
    ).toEqual({ ok: false, reason: 'invite_invalid' });
    expect(
      await store.redeemInviteAndCreateUser({ code: 'NOPE0000', username: 'c', passwordHash: 'h', now }),
    ).toEqual({ ok: false, reason: 'invite_invalid' });

    await store.createInvite({ code: 'GOODCODE', maxUses: 5, expiresAt: null, note: '', createdBy: null });
    const first = await store.redeemInviteAndCreateUser({
      code: 'GOODCODE',
      username: 'an',
      passwordHash: 'h',
      now,
    });
    expect(first.ok).toBe(true);
    expect(
      await store.redeemInviteAndCreateUser({ code: 'GOODCODE', username: 'an', passwordHash: 'h', now }),
    ).toEqual({ ok: false, reason: 'username_taken' });
  });
});
