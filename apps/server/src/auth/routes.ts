import type { FastifyInstance } from 'fastify';
import type { AppEnv } from '../env';
import type { PublicUser, Store } from '../db/store';
import { isValidPassword, isValidUsername } from '../validation';
import { hashPassword, verifyPassword } from './password';
import {
  createSession,
  destroySession,
  getSessionUser,
  SESSION_COOKIE,
  SESSION_TTL_DAYS,
} from './session';

function cookieOptions(env: AppEnv) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.nodeEnv === 'production',
    path: '/',
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  };
}

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: { store: Store; env: AppEnv },
): void {
  const { store, env } = deps;

  app.post('/api/auth/register', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = body.password;
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';

    if (!isValidUsername(username) || !isValidPassword(password) || !inviteCode) {
      return reply.code(400).send({ error: 'INVALID_INPUT' });
    }

    const passwordHash = await hashPassword(password);
    const result = await store.redeemInviteAndCreateUser({
      code: inviteCode.toUpperCase(),
      username,
      passwordHash,
      now: new Date().toISOString(),
    });

    if (!result.ok) {
      switch (result.reason) {
        case 'username_taken':
          return reply.code(409).send({ error: 'USERNAME_TAKEN' });
        case 'invite_exhausted':
          return reply.code(400).send({ error: 'INVITE_EXHAUSTED' });
        case 'invite_expired':
          return reply.code(400).send({ error: 'INVITE_EXPIRED' });
        default:
          return reply.code(400).send({ error: 'INVITE_INVALID' });
      }
    }

    const session = await createSession(store, result.user.id);
    reply.setCookie(SESSION_COOKIE, session.token, cookieOptions(env));
    const user: PublicUser = {
      id: result.user.id,
      username: result.user.username,
      role: result.user.role,
    };
    return reply.code(201).send({ user });
  });

  app.post('/api/auth/login', async (request, reply) => {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = body.password;

    if (!isValidUsername(username) || typeof password !== 'string') {
      return reply.code(400).send({ error: 'INVALID_INPUT' });
    }

    const user = await store.findUserByUsername(username);
    if (!user || !(await verifyPassword(user.passwordHash, password))) {
      return reply.code(401).send({ error: 'INVALID_CREDENTIALS' });
    }

    const session = await createSession(store, user.id);
    reply.setCookie(SESSION_COOKIE, session.token, cookieOptions(env));
    const publicUser: PublicUser = { id: user.id, username: user.username, role: user.role };
    return reply.send({ user: publicUser });
  });

  app.post('/api/auth/logout', async (request, reply) => {
    await destroySession(store, request.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.code(204).send();
  });

  app.get('/api/auth/me', async (request, reply) => {
    const user = await getSessionUser(store, request.cookies[SESSION_COOKIE]);
    if (!user) {
      return reply.code(401).send({ error: 'UNAUTHORIZED' });
    }
    return reply.send({ user });
  });
}
