import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as clientIo, type Socket as ClientSocket } from 'socket.io-client';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';
import { hashPassword } from '../auth/password';
import { createSession, SESSION_COOKIE } from '../auth/session';
import { RoomManager } from '../rooms/manager';
import { attachRealtime } from './socket';

async function startServer() {
  const store = new MemoryStore();
  const rooms = new RoomManager();
  const app = buildApp({
    store,
    env: { nodeEnv: 'test' as const, port: 0, databaseUrl: 'x' },
  });
  const ioServer = new Server(app.server, { serveClient: false });
  attachRealtime(ioServer, { store, rooms });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const port = (app.server.address() as AddressInfo).port;

  async function seedUser(username: string) {
    const user = await store.createUser({
      username,
      passwordHash: await hashPassword('secret123'),
      role: 'player',
    });
    const { token } = await createSession(store, user.id);
    return { user, cookie: `${SESSION_COOKIE}=${token}` };
  }

  async function close() {
    ioServer.close();
    await app.close();
  }

  return { store, rooms, app, ioServer, url: `http://127.0.0.1:${port}`, seedUser, close };
}

function connect(url: string, cookie: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = clientIo(url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Cookie: cookie },
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (error) => reject(error));
  });
}

function emitAck<T>(socket: ClientSocket, event: string, payload: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`ack timeout: ${event}`)), 3000);
    socket.emit(event, payload, (response: T) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

describe('realtime socket', () => {
  it('rejects unauthenticated sockets', async () => {
    const server = await startServer();
    const socket = clientIo(server.url, { transports: ['websocket'], reconnection: false });
    const error = await new Promise<Error>((resolve) => socket.on('connect_error', resolve));
    expect(error.message).toBe('UNAUTHORIZED');
    socket.close();
    await server.close();
  });

  it('creates, joins, readies and starts an ffa match', async () => {
    const server = await startServer();
    const anUser = await server.seedUser('an1');
    const binhUser = await server.seedUser('binh');
    const an = await connect(server.url, anUser.cookie);
    const binh = await connect(server.url, binhUser.cookie);

    const created = await emitAck<{ ok: boolean; room: { id: string; code: string } }>(
      an,
      'room:create',
      { mode: 'ffa' },
    );
    expect(created.ok).toBe(true);
    expect(created.room.code).toMatch(/^[A-Z2-9]{6}$/);

    const joined = await emitAck<{ ok: boolean; room: { players: unknown[] } }>(
      binh,
      'room:join',
      { code: created.room.code },
    );
    expect(joined.ok).toBe(true);
    expect(joined.room.players).toHaveLength(2);

    const ready = await emitAck<{ ok: boolean }>(binh, 'room:ready', { ready: true });
    expect(ready.ok).toBe(true);

    const playingUpdate = new Promise<{ room: { status: string; match: { mode: string } } }>(
      (resolve) => {
        binh.on('room:update', (payload) => {
          if (payload.room?.status === 'playing') resolve(payload);
        });
      },
    );
    const started = await emitAck<{
      ok: boolean;
      room: { status: string; match: { mode: string } };
    }>(an, 'room:start', {});
    expect(started.ok).toBe(true);
    expect(started.room.status).toBe('playing');
    expect(started.room.match.mode).toBe('ffa');

    const update = await playingUpdate;
    expect(update.room.match.mode).toBe('ffa');

    an.close();
    binh.close();
    await server.close();
  });

  it('sends room null when reconnecting after being removed from a waiting room', async () => {
    const server = await startServer();
    const anUser = await server.seedUser('an1');
    const an = await connect(server.url, anUser.cookie);
    const created = await emitAck<{ ok: boolean; room: { code: string } }>(an, 'room:create', {
      mode: 'ffa',
    });
    expect(created.ok).toBe(true);
    an.close();
    for (let i = 0; i < 100 && server.rooms.listOpenRooms().length > 0; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(server.rooms.listOpenRooms()).toHaveLength(0);

    const reconnect = clientIo(server.url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Cookie: anUser.cookie },
    });
    try {
      const roomUpdate = new Promise<{ room: unknown }>((resolve) =>
        reconnect.on('room:update', resolve),
      );
      await new Promise<void>((resolve, reject) => {
        reconnect.on('connect', () => resolve());
        reconnect.on('connect_error', reject);
      });
      const payload = await Promise.race([
        roomUpdate,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('no room:update on reconnect')), 500),
        ),
      ]);
      expect(payload.room).toBeNull();
    } finally {
      reconnect.close();
      await server.close();
    }
  });

  it('notifies a kicked player with room null', async () => {
    const server = await startServer();
    const anUser = await server.seedUser('an1');
    const binhUser = await server.seedUser('binh');
    const an = await connect(server.url, anUser.cookie);
    const binh = await connect(server.url, binhUser.cookie);

    const created = await emitAck<{ ok: boolean; room: { code: string } }>(an, 'room:create', {
      mode: 'ffa',
    });
    await emitAck(binh, 'room:join', { code: created.room.code });

    const kickedUpdate = new Promise<{ room: unknown }>((resolve) => {
      binh.on('room:update', (payload) => {
        if (payload.room === null) resolve(payload);
      });
    });
    const kicked = await emitAck<{ ok: boolean }>(an, 'room:kick', { userId: binhUser.user.id });
    expect(kicked.ok).toBe(true);
    expect((await kickedUpdate).room).toBeNull();

    an.close();
    binh.close();
    await server.close();
  });
});
