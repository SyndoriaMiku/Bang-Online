import { randomUUID } from 'node:crypto';
import {
  MODE_CONFIGS,
  createInitialMatch,
  type ModeId,
  type RoomSummaryView,
  type RoomView,
} from '@bang/game';
import { generateCode } from '../codes';
import type { PublicUser } from '../db/store';

export type RoomErrorCode =
  | 'ALREADY_IN_ROOM'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_STARTED'
  | 'ROOM_PLAYING'
  | 'NOT_HOST'
  | 'NOT_READY'
  | 'INVALID_PLAYER_COUNT'
  | 'PLAYER_NOT_FOUND'
  | 'CANNOT_KICK_SELF'
  | 'INVALID_MODE';

export class RoomError extends Error {
  constructor(public readonly code: RoomErrorCode) {
    super(code);
    this.name = 'RoomError';
  }
}

function cloneRoom(room: RoomView): RoomView {
  return structuredClone(room);
}

export class RoomManager {
  private readonly rooms = new Map<string, RoomView>();

  constructor(private readonly nextCode: (length: number) => string = generateCode) {}

  private findRoomByUserId(userId: string): RoomView | undefined {
    for (const room of this.rooms.values()) {
      if (room.players.some((player) => player.userId === userId)) return room;
    }
    return undefined;
  }

  private findRoomByCode(code: string): RoomView | undefined {
    const normalized = code.trim().toUpperCase();
    for (const room of this.rooms.values()) {
      if (room.code === normalized) return room;
    }
    return undefined;
  }

  private requireRoomByUser(userId: string): RoomView {
    const room = this.findRoomByUserId(userId);
    if (!room) throw new RoomError('ROOM_NOT_FOUND');
    return room;
  }

  listOpenRooms(): RoomSummaryView[] {
    return [...this.rooms.values()]
      .filter((room) => room.status === 'waiting')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.code.localeCompare(b.code))
      .map((room) => ({
        id: room.id,
        code: room.code,
        hostUsername: room.players.find((p) => p.userId === room.hostId)?.username ?? '',
        mode: room.mode,
        playerCount: room.players.length,
        maxPlayers: MODE_CONFIGS[room.mode].maxPlayers,
      }));
  }

  getRoomForUser(userId: string): RoomView | null {
    const room = this.findRoomByUserId(userId);
    return room ? cloneRoom(room) : null;
  }

  createRoom(user: PublicUser, mode: ModeId): RoomView {
    if (this.findRoomByUserId(user.id)) {
      throw new RoomError('ALREADY_IN_ROOM');
    }
    if (!Object.prototype.hasOwnProperty.call(MODE_CONFIGS, mode)) {
      throw new RoomError('INVALID_MODE');
    }

    let code = '';
    for (let attempt = 0; attempt < 100; attempt += 1) {
      code = this.nextCode(6).trim().toUpperCase();
      if (!this.findRoomByCode(code)) break;
      code = '';
    }
    if (!code) throw new Error('CODE_GENERATION_FAILED');

    const room: RoomView = {
      id: randomUUID(),
      code,
      hostId: user.id,
      mode,
      status: 'waiting',
      createdAt: new Date().toISOString(),
      players: [{ userId: user.id, username: user.username, ready: true, connected: true }],
      match: null,
    };
    this.rooms.set(room.id, room);
    return cloneRoom(room);
  }

  joinRoom(user: PublicUser, code: string): RoomView {
    if (this.findRoomByUserId(user.id)) {
      throw new RoomError('ALREADY_IN_ROOM');
    }
    const room = this.findRoomByCode(code);
    if (!room) throw new RoomError('ROOM_NOT_FOUND');
    if (room.status !== 'waiting') throw new RoomError('ROOM_STARTED');
    if (room.players.length >= MODE_CONFIGS[room.mode].maxPlayers) {
      throw new RoomError('ROOM_FULL');
    }
    room.players.push({ userId: user.id, username: user.username, ready: false, connected: true });
    return cloneRoom(room);
  }

  leaveRoom(userId: string): RoomView | null {
    const room = this.requireRoomByUser(userId);
    if (room.status !== 'waiting') throw new RoomError('ROOM_PLAYING');
    const index = room.players.findIndex((player) => player.userId === userId);
    room.players.splice(index, 1);
    if (room.players.length === 0) {
      this.rooms.delete(room.id);
      return null;
    }
    if (room.hostId === userId) {
      room.hostId = room.players[0]!.userId;
    }
    return cloneRoom(room);
  }

  setReady(userId: string, ready: boolean): RoomView {
    const room = this.requireRoomByUser(userId);
    if (room.status !== 'waiting') throw new RoomError('ROOM_PLAYING');
    const player = room.players.find((p) => p.userId === userId);
    if (!player) throw new RoomError('PLAYER_NOT_FOUND');
    player.ready = ready;
    return cloneRoom(room);
  }

  kick(hostId: string, targetUserId: string): RoomView {
    const room = this.requireRoomByUser(hostId);
    if (room.status !== 'waiting') throw new RoomError('ROOM_PLAYING');
    if (room.hostId !== hostId) throw new RoomError('NOT_HOST');
    if (hostId === targetUserId) throw new RoomError('CANNOT_KICK_SELF');
    const index = room.players.findIndex((p) => p.userId === targetUserId);
    if (index < 0) throw new RoomError('PLAYER_NOT_FOUND');
    room.players.splice(index, 1);
    return cloneRoom(room);
  }

  startMatch(userId: string): RoomView {
    const room = this.requireRoomByUser(userId);
    if (room.hostId !== userId) throw new RoomError('NOT_HOST');
    if (room.status !== 'waiting') throw new RoomError('ROOM_STARTED');
    if (room.players.some((player) => !player.ready)) {
      throw new RoomError('NOT_READY');
    }

    let match;
    try {
      match = createInitialMatch(
        room.mode,
        room.players.map((player) => ({ userId: player.userId, username: player.username })),
      );
    } catch {
      throw new RoomError('INVALID_PLAYER_COUNT');
    }
    room.match = match;
    room.status = 'playing';
    return cloneRoom(room);
  }

  setConnected(userId: string, connected: boolean): RoomView | null {
    const room = this.findRoomByUserId(userId);
    if (!room) return null;
    const player = room.players.find((p) => p.userId === userId);
    if (!player) return cloneRoom(room);

    if (connected) {
      player.connected = true;
      return cloneRoom(room);
    }

    if (room.status === 'playing') {
      player.connected = false;
      return cloneRoom(room);
    }

    const index = room.players.findIndex((p) => p.userId === userId);
    room.players.splice(index, 1);
    if (room.players.length === 0) {
      this.rooms.delete(room.id);
      return null;
    }
    if (room.hostId === userId) {
      room.hostId = room.players[0]!.userId;
    }
    return cloneRoom(room);
  }
}
