import { existsSync } from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import type { AppEnv } from './env';
import type { Store } from './db/store';
import { registerAuthRoutes } from './auth/routes';
import { registerAdminRoutes } from './admin/routes';

export interface BuildAppDeps {
  store: Store;
  env: AppEnv;
  webDistDir?: string;
}

export function buildApp({ store, env, webDistDir }: BuildAppDeps): FastifyInstance {
  const app = Fastify({ logger: env.nodeEnv !== 'test' });
  app.register(cookie);
  if (webDistDir && existsSync(webDistDir)) {
    app.register(fastifyStatic, { root: webDistDir, wildcard: false });
  }

  app.get('/api/health', async () => ({ ok: true }));
  registerAuthRoutes(app, { store, env });
  registerAdminRoutes(app, { store });

  app.setNotFoundHandler((request, reply) => {
    const pathname = request.url.split('?')[0] ?? '';
    const indexPath = webDistDir ? path.join(webDistDir, 'index.html') : null;
    if (
      request.method === 'GET' &&
      !/^\/api(\/|$)/.test(pathname) &&
      indexPath &&
      existsSync(indexPath)
    ) {
      return reply.type('text/html').sendFile('index.html');
    }
    return reply.code(404).send({ error: 'NOT_FOUND' });
  });

  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);
    reply.code(500).send({ error: 'INTERNAL' });
  });

  return app;
}
