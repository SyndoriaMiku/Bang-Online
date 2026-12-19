import { describe, expect, it } from 'vitest';
import { MemoryStore } from './memoryStore';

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
