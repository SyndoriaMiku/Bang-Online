import type { FastifyInstance, FastifyReply } from 'fastify';
import type { AccountChangeResult, PublicUser, Store, User } from '../db/store';
import type { AccountRealtime } from '../realtime/socket';
import { isValidPassword, isValidUsername } from '../validation';
import { hashPassword, verifyPassword } from './password';
import { getSessionUser, hashToken, SESSION_COOKIE } from './session';

export const ACCOUNT_CHANGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

interface AuthContext {
  user: User;
  token: string;
  tokenHash: string;
}

async function getAuthContext(
  request: { cookies: Record<string, string | undefined> },
  reply: FastifyReply,
  store: Store,
): Promise<AuthContext | null> {
  const token = request.cookies[SESSION_COOKIE];
  if (!token) {
    reply.code(401).send({ error: 'UNAUTHORIZED' });
    return null;
  }
  const sessionUser = await getSessionUser(store, token);
  if (!sessionUser) {
    reply.code(401).send({ error: 'UNAUTHORIZED' });
    return null;
  }
  const user = await store.findUserById(sessionUser.id);
  if (!user) {
    reply.code(401).send({ error: 'UNAUTHORIZED' });
    return null;
  }
  return { user, token, tokenHash: hashToken(token) };
}

function availableAt(changedAt: string | null, nowMs: number): string | null {
  if (!changedAt) return null;
  const next = Date.parse(changedAt) + ACCOUNT_CHANGE_COOLDOWN_MS;
  return next > nowMs ? new Date(next).toISOString() : null;
}

function publicUser(user: Pick<User, 'id' | 'username' | 'role'>): PublicUser {
  return { id: user.id, username: user.username, role: user.role };
}

function sendChangeFailure(reply: FastifyReply, result: AccountChangeResult) {
  switch (result) {
    case 'not_found':
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    case 'password_changed':
      return reply.code(409).send({ error: 'ACCOUNT_CHANGED' });
    case 'cooldown':
      return reply.code(429).send({ error: 'ACCOUNT_COOLDOWN' });
    case 'username_taken':
      return reply.code(409).send({ error: 'USERNAME_TAKEN' });
    default:
      return reply.code(400).send({ error: 'INVALID_INPUT' });
  }
}

export function registerAccountRoutes(
  app: FastifyInstance,
  deps: { store: Store; realtime: AccountRealtime },
): void {
  const { store, realtime } = deps;

  app.get('/api/auth/account', async (request, reply) => {
    const context = await getAuthContext(request, reply, store);
    if (!context) return;
    const nowMs = Date.now();
    return reply.send({
      account: publicUser(context.user),
      usernameChangeAvailableAt: availableAt(context.user.usernameChangedAt, nowMs),
      passwordChangeAvailableAt: availableAt(context.user.passwordChangedAt, nowMs),
    });
  });

  app.post('/api/auth/account/username', async (request, reply) => {
    const context = await getAuthContext(request, reply, store);
    if (!context) return;
    const body = (request.body ?? {}) as Record<string, unknown>;
    const currentPassword = body.currentPassword;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    if (typeof currentPassword !== 'string' || !currentPassword || !isValidUsername(username)) {
      return reply.code(400).send({ error: 'INVALID_INPUT' });
    }
    if (!(await verifyPassword(context.user.passwordHash, currentPassword))) {
      return reply.code(401).send({ error: 'INVALID_CREDENTIALS' });
    }
    const result = await store.changeUsername({
      userId: context.user.id,
      expectedPasswordHash: context.user.passwordHash,
      username,
      now: new Date().toISOString(),
      cooldownMs: ACCOUNT_CHANGE_COOLDOWN_MS,
    });
    if (result !== 'updated') return sendChangeFailure(reply, result);
    const updated: PublicUser = { id: context.user.id, username, role: context.user.role };
    realtime.updateSessionIdentity(context.tokenHash, updated);
    return reply.send({ user: updated });
  });

  app.post('/api/auth/account/password', async (request, reply) => {
    const context = await getAuthContext(request, reply, store);
    if (!context) return;
    const body = (request.body ?? {}) as Record<string, unknown>;
    const currentPassword = body.currentPassword;
    const newPassword = body.newPassword;
    const confirmPassword = body.confirmPassword;
    if (
      typeof currentPassword !== 'string' ||
      !currentPassword ||
      typeof newPassword !== 'string' ||
      !isValidPassword(newPassword) ||
      typeof confirmPassword !== 'string'
    ) {
      return reply.code(400).send({ error: 'INVALID_INPUT' });
    }
    if (newPassword !== confirmPassword) {
      return reply.code(400).send({ error: 'PASSWORD_MISMATCH' });
    }
    if (!(await verifyPassword(context.user.passwordHash, currentPassword))) {
      return reply.code(401).send({ error: 'INVALID_CREDENTIALS' });
    }
    const passwordHash = await hashPassword(newPassword);
    const change = await store.changePassword({
      userId: context.user.id,
      expectedPasswordHash: context.user.passwordHash,
      passwordHash,
      currentSessionTokenHash: context.tokenHash,
      now: new Date().toISOString(),
      cooldownMs: ACCOUNT_CHANGE_COOLDOWN_MS,
    });
    if (change.result !== 'updated') return sendChangeFailure(reply, change.result);
    if (change.revokedSessionTokenHashes.length > 0) {
      realtime.disconnectSessions(change.revokedSessionTokenHashes);
    }
    return reply.send({ user: publicUser(context.user) });
  });
}
