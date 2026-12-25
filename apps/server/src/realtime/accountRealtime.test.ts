import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as clientIo, type Socket as ClientSocket } from 'socket.io-client';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';
import { hashPassword } from '../auth/password';
import { createSession, SESSION_COOKIE } from '../auth/session';
import { registerAccountRoutes } from '../auth/accountRoutes';
import { RoomManager } from '../rooms/manager';
import { attachRealtime } from './socket';

async function startServer() {
  const store = new MemoryStore();
  const rooms = new RoomManager();
  const app = buildApp({ store, env: { nodeEnv: 'test' as const, port: 0, databaseUrl: 'x' } });
  const ioServer = new Server(app.server, { serveClient: false });
  const realtime = attachRealtime(ioServer, { store, rooms });
  registerAccountRoutes(app, { store, realtime });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const port = (app.server.address() as AddressInfo).port;

  async function seedUser(username: string) {
    const user = await store.createUser({
      username,
      passwordHash: await hashPassword('secret123'),
      role: 'player',
    });
    async function addSession() {
      const { token } = await createSession(store, user.id);
      return { token, cookie: `${SESSION_COOKIE}=${token}` };
    }
    const session = await addSession();
    return { user, ...session, addSession };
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

function waitForDisconnect(socket: ClientSocket): Promise<string> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('disconnect timeout')), 3000);
    socket.once('disconnect', (reason) => {
      clearTimeout(timer);
      resolve(reason);
    });
  });
}

describe('account realtime updates', () => {
  it('updates current-session socket identity in place, preserves the waiting-room snapshot, and uses the new name for the next room', async () => {
    const server = await startServer();
    const seeded = await server.seedUser('old_name');
    const socket = await connect(server.url, seeded.cookie);
    try {
      const created = await emitAck<{ ok: boolean; room: { id: string; players: Array<{ username: string }> } }>(
        socket,
        'room:create',
        { mode: 'ffa' },
      );
      expect(created.ok).toBe(true);
      expect(created.room.players[0]!.username).toBe('old_name');

      const changed = await server.app.inject({
        method: 'POST',
        url: '/api/auth/account/username',
        headers: { cookie: seeded.cookie },
        payload: { currentPassword: 'secret123', username: 'new_name' },
      });
      expect(changed.statusCode).toBe(200);
      expect(changed.json().user.username).toBe('new_name');

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(socket.connected).toBe(true);
      const serverSocket = [...server.ioServer.sockets.sockets.values()].find((item) => item.data.user.id === seeded.user.id);
      expect(serverSocket?.data.user.username).toBe('new_name');
      expect(server.rooms.getRoomForUser(seeded.user.id)?.players[0]?.username).toBe('old_name');

      const left = await emitAck<{ ok: boolean }>(socket, 'room:leave', {});
      expect(left.ok).toBe(true);
      const recreated = await emitAck<{ ok: boolean; room: { players: Array<{ username: string }> } }>(
        socket,
        'room:create',
        { mode: 'ffa' },
      );
      expect(recreated.ok).toBe(true);
      expect(recreated.room.players[0]!.username).toBe('new_name');
    } finally {
      socket.close();
      await server.close();
    }
  });

  it('disconnects sockets belonging to other sessions on password change and keeps all current-session sockets', async () => {
    const server = await startServer();
    const seeded = await server.seedUser('player');
    const otherSession = await seeded.addSession();
    const currentA = await connect(server.url, seeded.cookie);
    const currentB = await connect(server.url, seeded.cookie);
    const other = await connect(server.url, otherSession.cookie);
    try {
      const disconnected = waitForDisconnect(other);
      const changed = await server.app.inject({
        method: 'POST',
        url: '/api/auth/account/password',
        headers: { cookie: seeded.cookie },
        payload: { currentPassword: 'secret123', newPassword: 'newsecret123', confirmPassword: 'newsecret123' },
      });
      expect(changed.statusCode).toBe(200);
      await expect(disconnected).resolves.toBe('io server disconnect');

      expect(other.connected).toBe(false);
      expect(currentA.connected).toBe(true);
      expect(currentB.connected).toBe(true);

      const currentMe = await server.app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: seeded.cookie } });
      expect(currentMe.statusCode).toBe(200);
      const revokedMe = await server.app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie: otherSession.cookie } });
      expect(revokedMe.statusCode).toBe(401);
    } finally {
      currentA.close();
      currentB.close();
      other.close();
      await server.close();
    }
  });
});
