import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { PublicUser, Store } from '../db/store';
import { getSessionUser, SESSION_COOKIE } from '../auth/session';
import { generateCode } from '../codes';

function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isNote(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 200;
}

async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
  store: Store,
): Promise<PublicUser | null> {
  const user = await getSessionUser(store, request.cookies[SESSION_COOKIE]);
  if (!user) {
    reply.code(401).send({ error: 'UNAUTHORIZED' });
    return null;
  }
  if (user.role !== 'admin') {
    reply.code(403).send({ error: 'FORBIDDEN' });
    return null;
  }
  return user;
}

export function registerAdminRoutes(app: FastifyInstance, deps: { store: Store }): void {
  const { store } = deps;

  app.get('/api/admin/invites', async (request, reply) => {
    if (!(await requireAdmin(request, reply, store))) return;
    return { invites: await store.listInvites() };
  });

  app.post('/api/admin/invites', async (request, reply) => {
    const admin = await requireAdmin(request, reply, store);
    if (!admin) return;

    const body = (request.body ?? {}) as Record<string, unknown>;
    const maxUses = body.maxUses === undefined ? 1 : body.maxUses;
    const expiresInDays = body.expiresInDays === undefined ? 7 : body.expiresInDays;
    const note = body.note === undefined ? '' : body.note;

    if (
      !isIntInRange(maxUses, 1, 100) ||
      !(expiresInDays === null || isIntInRange(expiresInDays, 1, 3650)) ||
      !isNote(note)
    ) {
      return reply.code(400).send({ error: 'INVALID_INPUT' });
    }

    const expiresAt =
      expiresInDays === null
        ? null
        : new Date(Date.now() + expiresInDays * 86_400_000).toISOString();

    const invite = await store.createInvite({
      code: generateCode(8),
      maxUses,
      expiresAt,
      note,
      createdBy: admin.id,
    });
    return reply.code(201).send({ invite });
  });

  app.patch('/api/admin/invites/:id', async (request, reply) => {
    if (!(await requireAdmin(request, reply, store))) return;

    const id = (request.params as { id?: string }).id ?? '';
    const body = (request.body ?? {}) as Record<string, unknown>;
    const patch: { maxUses?: number; expiresAt?: string | null; disabled?: boolean; note?: string } = {};

    if (body.maxUses !== undefined) {
      if (!isIntInRange(body.maxUses, 1, 100)) {
        return reply.code(400).send({ error: 'INVALID_INPUT' });
      }
      patch.maxUses = body.maxUses;
    }
    if (body.expiresAt !== undefined) {
      if (body.expiresAt === null) {
        patch.expiresAt = null;
      } else if (typeof body.expiresAt === 'string') {
        const date = new Date(body.expiresAt);
        if (Number.isNaN(date.getTime())) {
          return reply.code(400).send({ error: 'INVALID_INPUT' });
        }
        patch.expiresAt = date.toISOString();
      } else {
        return reply.code(400).send({ error: 'INVALID_INPUT' });
      }
    }
    if (body.disabled !== undefined) {
      if (typeof body.disabled !== 'boolean') {
        return reply.code(400).send({ error: 'INVALID_INPUT' });
      }
      patch.disabled = body.disabled;
    }
    if (body.note !== undefined) {
      if (!isNote(body.note)) {
        return reply.code(400).send({ error: 'INVALID_INPUT' });
      }
      patch.note = body.note;
    }

    const invite = await store.updateInvite(id, patch);
    if (!invite) {
      return reply.code(404).send({ error: 'NOT_FOUND' });
    }
    return { invite };
  });

  app.get('/api/admin/users', async (request, reply) => {
    if (!(await requireAdmin(request, reply, store))) return;
    return { users: await store.listUsers() };
  });
}
