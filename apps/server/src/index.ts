import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import { loadEnv } from './env';
import { createPool } from './db/pool';
import { runMigrations } from './db/migrations';
import { PgStore } from './db/pgStore';
import { ensureAdmin } from './admin/bootstrap';
import { RoomManager } from './rooms/manager';
import { buildApp } from './app';
import { attachRealtime } from './realtime/socket';
import { registerAccountRoutes } from './auth/accountRoutes';

async function main(): Promise<void> {
  const env = loadEnv();
  const pool = createPool(env.databaseUrl);
  await runMigrations(pool);
  const store = new PgStore(pool);
  await ensureAdmin(store, env, console);

  const rooms = new RoomManager();
  const here = path.dirname(fileURLToPath(import.meta.url));
  const webDistDir = path.resolve(here, '../../web/dist');
  const app = buildApp({ store, env, webDistDir });
  const io = new SocketIOServer(app.server, { serveClient: false });
  const realtime = attachRealtime(io, { store, rooms });
  registerAccountRoutes(app, { store, realtime });

  await app.listen({ port: env.port, host: '0.0.0.0' });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    void (async () => {
      io.close();
      await app.close();
      await pool.end();
      process.exit(0);
    })();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
