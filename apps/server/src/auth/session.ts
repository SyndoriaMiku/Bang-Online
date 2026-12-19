import { createHash, randomBytes } from 'node:crypto';
import type { PublicUser, Store } from '../db/store';

export const SESSION_COOKIE = 'sid';
export const SESSION_TTL_DAYS = 30;
const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(
  store: Store,
  userId: string,
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await store.createSession({
    tokenHash: hashToken(token),
    userId,
    expiresAt: expiresAt.toISOString(),
  });
  return { token, expiresAt };
}

export async function getSessionUser(
  store: Store,
  token: string | undefined,
  now: Date = new Date(),
): Promise<PublicUser | null> {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = await store.findSession(tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= now.getTime()) {
    await store.deleteSession(tokenHash);
    return null;
  }
  return session.user;
}

export async function destroySession(store: Store, token: string | undefined): Promise<void> {
  if (!token) return;
  await store.deleteSession(hashToken(token));
}
