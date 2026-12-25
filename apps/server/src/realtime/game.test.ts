import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as clientIo, type Socket as ClientSocket } from 'socket.io-client';
import type { GameUpdatePayload } from '@bang/game';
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

function waitForEvent<T>(
  socket: ClientSocket,
  event: string,
  predicate: (payload: T) => boolean,
  timeoutMs = 3000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timeout waiting for ${event}`));
    }, timeoutMs);
    const handler = (payload: T) => {
      if (predicate(payload)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(payload);
      }
    };
    socket.on(event, handler);
  });
}

async function startFfaRoom(server: Awaited<ReturnType<typeof startServer>>) {
  const anUser = await server.seedUser('an1');
  const binhUser = await server.seedUser('binh');
  const s1 = await connect(server.url, anUser.cookie);
  const s2 = await connect(server.url, binhUser.cookie);

  const draft1Promise = waitForEvent<GameUpdatePayload>(
    s1,
    'game:update',
    (p) => p.view.phase === 'draft',
  );
  const draft2Promise = waitForEvent<GameUpdatePayload>(
    s2,
    'game:update',
    (p) => p.view.phase === 'draft',
  );

  const created = await emitAck<{ ok: boolean; room: { id: string; code: string } }>(
    s1,
    'room:create',
    { mode: 'ffa' },
  );
  expect(created.ok).toBe(true);
  await emitAck(s2, 'room:join', { code: created.room.code });
  await emitAck(s2, 'room:ready', { ready: true });
  const started = await emitAck<{ ok: boolean; room: { status: string } }>(
    s1,
    'room:start',
    {},
  );
  expect(started.ok).toBe(true);
  const draft1 = await draft1Promise;
  const draft2 = await draft2Promise;

  return {
    anUser,
    binhUser,
    s1,
    s2,
    draft1,
    draft2,
    roomId: created.room.id,
    close: async () => {
      s1.close();
      s2.close();
      await server.close();
    },
  };
}

describe('realtime game protocol', () => {
  it('start sends private draft views; draft transitions to playing; hands stay private; reconnect syncs view', async () => {
    const server = await startServer();
    const ctx = await startFfaRoom(server);
    try {
      expect(ctx.draft1.view.you.draftOptions).toHaveLength(2);
      expect(ctx.draft2.view.you.draftOptions).toHaveLength(2);
      expect(
        JSON.stringify(ctx.draft2.view).includes(ctx.draft1.view.you.draftOptions[0]!),
      ).toBe(false);
      expect(ctx.draft1.view.players.every((p) => !('draftOptions' in p))).toBe(true);

      const pick1 = ctx.draft1.view.you.draftOptions[0]!;
      const pick2 = ctx.draft2.view.you.draftOptions[0]!;
      const choose1 = await emitAck<{ ok: boolean }>(ctx.s1, 'game:action', {
        type: 'draft_choose',
        characterIds: [pick1],
      });
      expect(choose1.ok).toBe(true);
      const playing1Promise = waitForEvent<GameUpdatePayload>(
        ctx.s1,
        'game:update',
        (p) => p.view.phase === 'playing',
      );
      const playing2Promise = waitForEvent<GameUpdatePayload>(
        ctx.s2,
        'game:update',
        (p) => p.view.phase === 'playing',
      );
      const choose2 = await emitAck<{ ok: boolean }>(ctx.s2, 'game:action', {
        type: 'draft_choose',
        characterIds: [pick2],
      });
      expect(choose2.ok).toBe(true);
      const playing1 = await playing1Promise;
      const playing2 = await playing2Promise;

      expect(playing1.view.you.characterIds).toEqual([pick1]);
      expect(playing2.view.you.characterIds).toEqual([pick2]);
      expect(playing1.view.you.hand.length).toBeGreaterThan(0);
      const hiddenCardId = playing1.view.you.hand[0]!.id;
      expect(JSON.stringify(playing2)).not.toContain(hiddenCardId);

      // invalid game action returns error ack without crashing
      const bad = await emitAck<{ ok: boolean; error?: string }>(ctx.s1, 'game:action', {
        type: 'play_card',
        cardId: 'does-not-exist',
      });
      expect(bad.ok).toBe(false);
      expect(typeof bad.error).toBe('string');

      // reconnect receives current filtered view with no replay events
      ctx.s1.close();
      const reconnect = clientIo(server.url, {
        transports: ['websocket'],
        reconnection: false,
        extraHeaders: { Cookie: ctx.anUser.cookie },
      });
      const reconnectViewPromise = waitForEvent<GameUpdatePayload>(
        reconnect,
        'game:update',
        (p) => p.view.phase === 'playing' || p.view.phase === 'finished',
      );
      await new Promise<void>((resolve, reject) => {
        reconnect.on('connect', () => resolve());
        reconnect.on('connect_error', reject);
      });
      const reconnectView = await reconnectViewPromise;
      expect(reconnectView.events).toEqual([]);
      expect(reconnectView.view.you.userId).toBe(ctx.anUser.user.id);
      expect(reconnectView.view.you.hand.length).toBeGreaterThan(0);
      reconnect.close();
    } finally {
      await ctx.close();
    }
  });

  it('lets a player leave an active game, forfeiting and updating the remaining player', async () => {
    const server = await startServer();
    const ctx = await startFfaRoom(server);
    try {
      const pick1 = ctx.draft1.view.you.draftOptions[0]!;
      const pick2 = ctx.draft2.view.you.draftOptions[0]!;
      await emitAck(ctx.s1, 'game:action', { type: 'draft_choose', characterIds: [pick1] });
      const playing1Promise = waitForEvent<GameUpdatePayload>(
        ctx.s1,
        'game:update',
        (p) => p.view.phase === 'playing',
      );
      const playing2Promise = waitForEvent<GameUpdatePayload>(
        ctx.s2,
        'game:update',
        (p) => p.view.phase === 'playing',
      );
      await emitAck(ctx.s2, 'game:action', { type: 'draft_choose', characterIds: [pick2] });
      const playing1 = await playing1Promise;
      const playing2 = await playing2Promise;
      const current = playing1.view.players.find((p) => p.seat === playing1.view.currentSeat)!;
      expect(playing2.view.players.some((p) => p.userId === current.userId)).toBe(true);
      const leaverIsAn = current.userId === ctx.anUser.user.id;
      const leaverSocket = leaverIsAn ? ctx.s1 : ctx.s2;
      const stayerSocket = leaverIsAn ? ctx.s2 : ctx.s1;
      const stayerId = leaverIsAn ? ctx.binhUser.user.id : ctx.anUser.user.id;

      const finishedPromise = waitForEvent<GameUpdatePayload>(
        stayerSocket,
        'game:update',
        (p) => p.view.phase === 'finished',
      );
      const roomUpdatePromise = waitForEvent<{
        room: { status: string; players: { userId: string }[]; match: { phase: string } };
      }>(
        stayerSocket,
        'room:update',
        (p) => p.room?.status === 'playing' && p.room.players.length === 1,
      );
      const leaverRoomNullPromise = waitForEvent<{ room: null }>(
        leaverSocket,
        'room:update',
        (p) => p.room === null,
      );
      const left = await emitAck<{ ok: boolean }>(leaverSocket, 'room:leave', {});
      expect(left.ok).toBe(true);

      const finished = await finishedPromise;
      expect(finished.view.winner).toEqual({ winnerUserIds: [stayerId], winningSide: 'ffa' });
      expect(finished.events).toContainEqual(
        expect.objectContaining({ type: 'player_eliminated', playerId: current.userId, reason: 'forfeit' }),
      );
      const roomUpdate = await roomUpdatePromise;
      expect(roomUpdate.room.players.map((player) => player.userId)).toEqual([stayerId]);
      expect(roomUpdate.room.match.phase).toBe('finished');
      await leaverRoomNullPromise;
    } finally {
      await ctx.close();
    }
  });

  it('host rematch after finished game emits fresh draft views; non-host rejected', async () => {
    const server = await startServer();
    const ctx = await startFfaRoom(server);
    try {
      const game = server.rooms.getGameState(ctx.roomId)!;
      game.phase = 'finished';
      game.winner = { winnerUserIds: [ctx.anUser.user.id], winningSide: 'ffa' };

      const rejected = await emitAck<{ ok: boolean; error?: string }>(
        ctx.s2,
        'room:rematch',
        {},
      );
      expect(rejected).toMatchObject({ ok: false, error: 'NOT_HOST' });

      const draft2Promise = waitForEvent<GameUpdatePayload>(
        ctx.s2,
        'game:update',
        (p) => p.view.phase === 'draft',
      );
      const rematched = await emitAck<{
        ok: boolean;
        room: { status: string; match: { phase: string } };
      }>(ctx.s1, 'room:rematch', {});
      expect(rematched.ok).toBe(true);
      expect(rematched.room.status).toBe('playing');
      expect(rematched.room.match.phase).toBe('draft');
      const fresh = await draft2Promise;
      expect(fresh.view.phase).toBe('draft');
      expect(fresh.view.you.draftOptions).toHaveLength(2);
      expect(fresh.events).toEqual([]);
    } finally {
      await ctx.close();
    }
  });
});
