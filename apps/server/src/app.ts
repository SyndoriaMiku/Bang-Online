import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import type { AppEnv } from './env';
import type { Store } from './db/store';

export interface BuildAppDeps {
  store: Store;
  env: AppEnv;
  webDistDir?: string;
}

export function buildApp({ env }: BuildAppDeps): FastifyInstance {
  const app = Fastify({ logger: env.nodeEnv !== 'test' });
  app.register(cookie);

  app.get('/api/health', async () => ({ ok: true }));

  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    reply.code(500).send({ error: 'INTERNAL' });
  });

  return app;
}
