import type { Server as SocketIOServer, Socket } from 'socket.io';
import { parseCookie } from 'cookie';
import {
  GameError,
  filterEventsForUser,
  getGameView,
  type GameAction,
  type GameEvent,
  type GameState,
  type ModeId,
  type RoomView,
} from '@bang/game';
import type { PublicUser, Store } from '../db/store';
import { getSessionUser, hashToken, SESSION_COOKIE } from '../auth/session';
import { RoomError, type RoomManager } from '../rooms/manager';

function respond(ack: unknown, result: unknown): void {
  if (typeof ack === 'function') {
    (ack as (response: unknown) => void)(result);
  }
}

async function handleAck(ack: unknown, fn: () => unknown): Promise<void> {
  try {
    const result = await fn();
    respond(ack, { ok: true, ...(result as Record<string, unknown>) });
  } catch (error) {
    if (error instanceof RoomError || error instanceof GameError) {
      respond(ack, { ok: false, error: error.code });
    } else {
      console.error(error);
      respond(ack, { ok: false, error: 'INTERNAL' });
    }
  }
}

export interface AccountRealtime {
  updateSessionIdentity(sessionTokenHash: string, user: PublicUser): void;
  disconnectSessions(sessionTokenHashes: readonly string[]): void;
}

export function attachRealtime(
  io: SocketIOServer,
  deps: { store: Store; rooms: RoomManager },
): AccountRealtime {
  const { store, rooms } = deps;
  const userSockets = new Map<string, Set<Socket>>();
  const sessionSockets = new Map<string, Set<Socket>>();

  const emitRoomTo = (userId: string, room: RoomView | null): void => {
    for (const socket of userSockets.get(userId) ?? []) {
      socket.emit('room:update', { room });
    }
  };

  const refreshRooms = (
    before: RoomView | null,
    after: RoomView | null,
    extraUserIds: string[] = [],
  ): void => {
    const ids = new Set<string>();
    for (const player of before?.players ?? []) ids.add(player.userId);
    for (const player of after?.players ?? []) ids.add(player.userId);
    for (const id of extraUserIds) ids.add(id);
    for (const id of ids) {
      emitRoomTo(id, rooms.getRoomForUser(id));
    }
  };

  const broadcastLobby = (): void => {
    io.emit('lobby:update', { rooms: rooms.listOpenRooms() });
  };

  const emitGameToUser = (userId: string, game: GameState, events: GameEvent[]): void => {
    for (const socket of userSockets.get(userId) ?? []) {
      socket.emit('game:update', {
        view: getGameView(game, userId),
        events: filterEventsForUser(events, userId),
      });
    }
  };

  const broadcastGame = (room: RoomView, game: GameState, events: GameEvent[]): void => {
    for (const player of room.players) {
      emitGameToUser(player.userId, game, events);
    }
  };

  io.use((socket, next) => {
    void (async () => {
      try {
        const cookies = parseCookie(socket.handshake.headers.cookie ?? '');
        const user = await getSessionUser(store, cookies[SESSION_COOKIE]);
        if (!user) {
          next(new Error('UNAUTHORIZED'));
          return;
        }
        socket.data.user = user;
        socket.data.sessionTokenHash = hashToken(cookies[SESSION_COOKIE]!);
        next();
      } catch {
        next(new Error('UNAUTHORIZED'));
      }
    })();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as PublicUser;
    let sockets = userSockets.get(user.id);
    if (!sockets) {
      sockets = new Set();
      userSockets.set(user.id, sockets);
    }
    sockets.add(socket);
    const sessionTokenHash = socket.data.sessionTokenHash as string;
    let sessionSocketSet = sessionSockets.get(sessionTokenHash);
    if (!sessionSocketSet) {
      sessionSocketSet = new Set();
      sessionSockets.set(sessionTokenHash, sessionSocketSet);
    }
    sessionSocketSet.add(socket);

    socket.emit('lobby:update', { rooms: rooms.listOpenRooms() });
    const existing = rooms.getRoomForUser(user.id);
    if (existing) {
      const after = rooms.setConnected(user.id, true);
      refreshRooms(existing, after);
      const game = rooms.getGameState(existing.id);
      if (game) {
        socket.emit('game:update', {
          view: getGameView(game, user.id),
          events: [],
        });
      }
    } else {
      socket.emit('room:update', { room: null });
    }

    socket.on('room:create', (payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const body = payload as { mode?: ModeId; selectedPacks?: unknown } | undefined;
        const mode = body?.mode as ModeId;
        const before = rooms.getRoomForUser(user.id);
        const room = rooms.createRoom(user, mode, body?.selectedPacks);
        refreshRooms(before, room);
        broadcastLobby();
        return { room };
      });
    });

    socket.on('room:join', (payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const code = String((payload as { code?: unknown } | undefined)?.code ?? '');
        const before = rooms.getRoomForUser(user.id);
        const room = rooms.joinRoom(user, code);
        refreshRooms(before, room);
        broadcastLobby();
        return { room };
      });
    });

    socket.on('room:leave', (_payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const before = rooms.getRoomForUser(user.id);
        const { room: after, game, events } = rooms.leaveRoom(user.id);
        refreshRooms(before, after);
        broadcastLobby();
        if (after && game) broadcastGame(after, game, events);
        return {};
      });
    });

    socket.on('room:ready', (payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const ready = Boolean((payload as { ready?: unknown } | undefined)?.ready);
        const before = rooms.getRoomForUser(user.id);
        const room = rooms.setReady(user.id, ready);
        refreshRooms(before, room);
        return { room };
      });
    });

    socket.on('room:kick', (payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const targetUserId = String((payload as { userId?: unknown } | undefined)?.userId ?? '');
        const before = rooms.getRoomForUser(user.id);
        const room = rooms.kick(user.id, targetUserId);
        refreshRooms(before, room, [targetUserId]);
        broadcastLobby();
        return { room };
      });
    });

    socket.on('room:start', (_payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const before = rooms.getRoomForUser(user.id);
        const room = rooms.startMatch(user.id);
        refreshRooms(before, room);
        broadcastLobby();
        const game = rooms.getGameState(room.id);
        if (game) broadcastGame(room, game, []);
        return { room };
      });
    });

    socket.on('game:action', (payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const before = rooms.getRoomForUser(user.id);
        const result = rooms.applyGameAction(user.id, payload as GameAction);
        refreshRooms(before, result.room);
        broadcastGame(result.room, result.game, result.events);
        return {};
      });
    });

    socket.on('room:rematch', (_payload: unknown, ack?: unknown) => {
      void handleAck(ack, () => {
        const before = rooms.getRoomForUser(user.id);
        const room = rooms.rematch(user.id);
        refreshRooms(before, room);
        broadcastLobby();
        const game = rooms.getGameState(room.id);
        if (game) broadcastGame(room, game, []);
        return { room };
      });
    });

    socket.on('disconnect', () => {
      const sessionSet = sessionSockets.get(sessionTokenHash);
      if (sessionSet) {
        sessionSet.delete(socket);
        if (sessionSet.size === 0) sessionSockets.delete(sessionTokenHash);
      }
      const current = userSockets.get(user.id);
      if (current) {
        current.delete(socket);
        if (current.size > 0) return;
        userSockets.delete(user.id);
      }
      const before = rooms.getRoomForUser(user.id);
      if (!before) return;
      const after = rooms.setConnected(user.id, false);
      refreshRooms(before, after);
      broadcastLobby();
    });
  });

  return {
    updateSessionIdentity(tokenHash, nextUser) {
      for (const socket of sessionSockets.get(tokenHash) ?? []) {
        const current = socket.data.user as PublicUser | undefined;
        if (current) {
          current.username = nextUser.username;
          current.role = nextUser.role;
        }
      }
    },
    disconnectSessions(tokenHashes) {
      for (const tokenHash of tokenHashes) {
        const sockets = [...(sessionSockets.get(tokenHash) ?? [])];
        sessionSockets.delete(tokenHash);
        for (const socket of sockets) socket.disconnect(true);
      }
    },
  };
}
