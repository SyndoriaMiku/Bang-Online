import { randomInt, randomUUID } from 'node:crypto';
import {
  MODE_CONFIGS,
  applyAction,
  forfeitPlayer,
  isReadyPackSelection,
  maxPlayersForMode,
  normalizeSelectedPacks,
  createGame,
  type GameAction,
  type GameEvent,
  type GameState,
  type MatchSummary,
  type ModeId,
  type PackId,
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
  | 'INVALID_MODE'
  | 'INVALID_PACKS'
  | 'GAME_NOT_ACTIVE'
  | 'ROOM_NOT_FINISHED';

export class RoomError extends Error {
  constructor(public readonly code: RoomErrorCode) {
    super(code);
    this.name = 'RoomError';
  }
}

export interface LeaveRoomResult {
  room: RoomView | null;
  game: GameState | null;
  events: GameEvent[];
}

function cloneRoom(room: RoomView): RoomView {
  return structuredClone(room);
}

function matchSummary(game: GameState): MatchSummary {
  return {
    mode: game.mode,
    phase: game.phase,
    version: game.version,
    winner: game.winner ? structuredClone(game.winner) : null,
  };
}

export class RoomManager {
  private readonly rooms = new Map<string, RoomView>();
  private readonly games = new Map<string, GameState>();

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
        selectedPacks: room.selectedPacks,
        playerCount: room.players.length,
        maxPlayers: maxPlayersForMode(room.mode, room.selectedPacks),
      }));
  }

  getRoomForUser(userId: string): RoomView | null {
    const room = this.findRoomByUserId(userId);
    return room ? cloneRoom(room) : null;
  }

  getGameState(roomId: string): GameState | null {
    return this.games.get(roomId) ?? null;
  }

  createRoom(user: PublicUser, mode: ModeId, selectedPacks?: unknown): RoomView {
    if (this.findRoomByUserId(user.id)) {
      throw new RoomError('ALREADY_IN_ROOM');
    }
    if (!Object.prototype.hasOwnProperty.call(MODE_CONFIGS, mode)) {
      throw new RoomError('INVALID_MODE');
    }
    if (selectedPacks !== undefined && !isReadyPackSelection(selectedPacks)) {
      throw new RoomError('INVALID_PACKS');
    }
    const packs: PackId[] = normalizeSelectedPacks(selectedPacks);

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
      selectedPacks: packs,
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
    if (room.players.length >= maxPlayersForMode(room.mode, room.selectedPacks)) {
      throw new RoomError('ROOM_FULL');
    }
    room.players.push({ userId: user.id, username: user.username, ready: false, connected: true });
    return cloneRoom(room);
  }

  leaveRoom(userId: string): LeaveRoomResult {
    const room = this.requireRoomByUser(userId);
    const game = this.games.get(room.id);
    let resetToWaiting = false;
    let remainingGame: GameState | null = null;
    let events: GameEvent[] = [];

    if (room.status === 'playing') {
      if (!game || game.phase === 'finished' || game.phase === 'draft') {
        resetToWaiting = true;
      } else {
        const leaving = game.players.find((player) => player.userId === userId);
        if (leaving?.alive) {
          const result = forfeitPlayer(game, userId);
          remainingGame = result.state;
          events = result.events;
          this.games.set(room.id, result.state);
          room.match = matchSummary(result.state);
        }
      }
    }

    if (resetToWaiting) {
      this.games.delete(room.id);
      room.status = 'waiting';
      room.match = null;
    }

    const index = room.players.findIndex((player) => player.userId === userId);
    if (index >= 0) room.players.splice(index, 1);
    if (room.players.length === 0) {
      this.games.delete(room.id);
      this.rooms.delete(room.id);
      return { room: null, game: null, events: [] };
    }
    if (room.hostId === userId) {
      room.hostId = room.players[0]!.userId;
    }
    if (resetToWaiting) {
      for (const player of room.players) {
        player.ready = player.userId === room.hostId;
      }
    }
    return { room: cloneRoom(room), game: remainingGame, events };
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

    const game = createGame({
      mode: room.mode,
      selectedPacks: room.selectedPacks,
      players: room.players.map((player) => ({
        userId: player.userId,
        username: player.username,
      })),
      seed: randomInt(1, 2_147_483_647),
    });
    this.games.set(room.id, game);
    room.match = matchSummary(game);
    room.status = 'playing';
    return cloneRoom(room);
  }

  applyGameAction(
    userId: string,
    action: GameAction,
  ): { room: RoomView; game: GameState; events: GameEvent[] } {
    const room = this.requireRoomByUser(userId);
    const game = this.games.get(room.id);
    if (room.status !== 'playing' || !game) throw new RoomError('GAME_NOT_ACTIVE');
    const result = applyAction(game, userId, action);
    this.games.set(room.id, result.state);
    room.match = matchSummary(result.state);
    return { room: cloneRoom(room), game: result.state, events: result.events };
  }

  rematch(hostId: string): RoomView {
    const room = this.requireRoomByUser(hostId);
    if (room.hostId !== hostId) throw new RoomError('NOT_HOST');
    const game = this.games.get(room.id);
    if (room.status !== 'playing' || !game || game.phase !== 'finished') {
      throw new RoomError('ROOM_NOT_FINISHED');
    }
    const nextGame = createGame({
      mode: room.mode,
      players: room.players.map((player) => ({
        userId: player.userId,
        username: player.username,
      })),
      seed: randomInt(1, 2_147_483_647),
    });
    this.games.set(room.id, nextGame);
    room.match = matchSummary(nextGame);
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
      this.games.delete(room.id);
      this.rooms.delete(room.id);
      return null;
    }
    if (room.hostId === userId) {
      room.hostId = room.players[0]!.userId;
    }
    return cloneRoom(room);
  }
}
