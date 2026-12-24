import { describe, expect, it } from 'vitest';
import { getGameView } from '@bang/game';
import { RoomManager } from './manager';

const an = { id: 'u1', username: 'an', role: 'player' as const };
const binh = { id: 'u2', username: 'binh', role: 'player' as const };
const cuong = { id: 'u3', username: 'cuong', role: 'player' as const };
const dung = { id: 'u4', username: 'dung', role: 'player' as const };

describe('RoomManager', () => {
  it('creates waiting room, joins, ready, starts ffa with 2 players in draft phase', () => {
    const mgr = new RoomManager(() => 'ABC234');
    let room = mgr.createRoom(an, 'ffa');
    expect(room.code).toBe('ABC234');
    expect(room.hostId).toBe('u1');
    expect(room.status).toBe('waiting');
    expect(room.match).toBeNull();
    expect(mgr.getGameState(room.id)).toBeNull();
    expect(room.players[0]).toMatchObject({ userId: 'u1', ready: true, connected: true });
    expect(mgr.listOpenRooms()[0]).toMatchObject({
      code: 'ABC234',
      mode: 'ffa',
      hostUsername: 'an',
      playerCount: 1,
      maxPlayers: 7,
    });

    room = mgr.joinRoom(binh, 'abc234');
    expect(room.players).toHaveLength(2);
    expect(room.players[1]).toMatchObject({ userId: 'u2', ready: false, connected: true });
    expect(mgr.listOpenRooms()[0]).toMatchObject({ playerCount: 2, maxPlayers: 7 });

    expect(() => mgr.startMatch('u1')).toThrow('NOT_READY');
    mgr.setReady('u2', true);
    room = mgr.startMatch('u1');
    expect(room.status).toBe('playing');
    expect(room.match).toMatchObject({ mode: 'ffa', phase: 'draft', winner: null });
    const game = mgr.getGameState(room.id)!;
    expect(game.mode).toBe('ffa');
    expect(game.players.map((p) => p.seat)).toEqual([0, 1]);
    expect(game.phase).toBe('draft');
    expect(mgr.listOpenRooms()).toHaveLength(0);
  });

  it('rejects bang-classic start with 3 players and accepts 4', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'bang-classic');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    mgr.joinRoom(cuong, code);
    mgr.setReady('u3', true);
    expect(() => mgr.startMatch('u1')).toThrow('INVALID_PLAYER_COUNT');

    mgr.joinRoom(dung, code);
    mgr.setReady('u4', true);
    const room = mgr.startMatch('u1');
    expect(room.status).toBe('playing');
    expect(room.match).toMatchObject({ mode: 'bang-classic', phase: 'draft' });
    const game = mgr.getGameState(room.id)!;
    expect(game.players).toHaveLength(4);
    expect(game.players.filter((p) => p.role === 'sheriff')).toHaveLength(1);
  });

  it('enforces host kick, host transfer and waiting disconnect removal', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.joinRoom(cuong, code);
    expect(() => mgr.kick('u2', 'u3')).toThrow('NOT_HOST');
    expect(() => mgr.kick('u1', 'u1')).toThrow('CANNOT_KICK_SELF');
    expect(mgr.kick('u1', 'u3').players.map((p) => p.userId)).toEqual(['u1', 'u2']);

    const afterHostLeave = mgr.leaveRoom('u1').room;
    expect(afterHostLeave?.hostId).toBe('u2');
    expect(mgr.setConnected('u2', false)).toBeNull();
    expect(mgr.listOpenRooms()).toHaveLength(0);
  });

  it('caps ffa room at 7 players', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    for (let i = 2; i <= 7; i += 1) {
      mgr.joinRoom({ id: `u${i}`, username: `p${i}`, role: 'player' }, code);
    }
    expect(() =>
      mgr.joinRoom({ id: 'u8', username: 'p8', role: 'player' }, code),
    ).toThrow('ROOM_FULL');
  });

  it('keeps disconnected seat while playing and restores it on reconnect', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    const room = mgr.startMatch('u1');
    const updated = mgr.setConnected('u2', false)!;
    expect(updated.status).toBe('playing');
    expect(updated.players.find((p) => p.userId === 'u2')?.connected).toBe(false);
    expect(updated.players).toHaveLength(2);
    expect(
      mgr.setConnected('u2', true)!.players.find((p) => p.userId === 'u2')?.connected,
    ).toBe(true);
    expect(mgr.getGameState(room.id)?.phase).toBe('draft');
  });

  it('rejects invalid room operations', () => {
    const mgr = new RoomManager();
    expect(() => mgr.createRoom(an, 'nope' as never)).toThrow('INVALID_MODE');
    const room = mgr.createRoom(an, 'ffa');
    expect(() => mgr.createRoom(an, 'ffa')).toThrow('ALREADY_IN_ROOM');
    expect(() => mgr.joinRoom(binh, 'ZZZZZZ')).toThrow('ROOM_NOT_FOUND');
    mgr.joinRoom(binh, room.code);
    mgr.setReady('u2', true);
    mgr.startMatch('u1');
    expect(() => mgr.joinRoom(cuong, room.code)).toThrow('ROOM_STARTED');
    expect(() => mgr.startMatch('u2')).toThrow('NOT_HOST');
    expect(() => mgr.startMatch('u1')).toThrow('ROOM_STARTED');
    expect(() => mgr.applyGameAction('u1', { type: 'end_turn' })).toThrow();
  });

  it('starts Dodge City ffa for 7 players with 3 draft options from the 31-character pool', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa', ['basic', 'dodge-city']);
    const code = mgr.listOpenRooms()[0]!.code;
    const extras = [binh, cuong, dung, { id: 'u5', username: 'e', role: 'player' as const }, { id: 'u6', username: 'f', role: 'player' as const }, { id: 'u7', username: 'g', role: 'player' as const }];
    for (const user of extras) {
      mgr.joinRoom(user, code);
      mgr.setReady(user.id, true);
    }
    const started = mgr.startMatch('u1');
    const game = mgr.getGameState(started.id)!;
    expect(game.phase).toBe('draft');
    expect(Object.keys(game.characters)).toHaveLength(31);
    expect(game.players.every((player) => player.draftOptions.length === 3)).toBe(true);
  });

  it('allows 8 players in Dodge City Classic with all 8-player roles', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'bang-classic', ['basic', 'dodge-city']);
    const code = mgr.listOpenRooms()[0]!.code;
    const extras = [binh, cuong, dung, { id: 'u5', username: 'e', role: 'player' as const }, { id: 'u6', username: 'f', role: 'player' as const }, { id: 'u7', username: 'g', role: 'player' as const }, { id: 'u8', username: 'h', role: 'player' as const }];
    for (const user of extras) {
      mgr.joinRoom(user, code);
      mgr.setReady(user.id, true);
    }
    const started = mgr.startMatch('u1');
    const game = mgr.getGameState(started.id)!;
    expect(game.phase).toBe('draft');
    expect(game.players).toHaveLength(8);
    expect(game.players.filter((player) => player.role === 'sheriff')).toHaveLength(1);
    expect(game.players.filter((player) => player.role === 'deputy')).toHaveLength(2);
    expect(game.players.filter((player) => player.role === 'renegade')).toHaveLength(2);
    expect(game.players.filter((player) => player.role === 'outlaw')).toHaveLength(3);
  });

  it('applies game actions through draft into playing and tracks match summary', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    const room = mgr.startMatch('u1');
    const game = mgr.getGameState(room.id)!;

    const view1 = getGameView(game, 'u1');
    const view2 = getGameView(game, 'u2');
    expect(view1.you.draftOptions).toHaveLength(2);
    expect(JSON.stringify(view2)).not.toContain(view1.you.draftOptions[0]!);
    const pick1 = view1.you.draftOptions[0]!;
    const pick2 = view2.you.draftOptions[0]!;

    const choose1 = mgr.applyGameAction('u1', {
      type: 'draft_choose',
      characterIds: [pick1],
    });
    expect(choose1.game.phase).toBe('draft');
    const choose2 = mgr.applyGameAction('u2', {
      type: 'draft_choose',
      characterIds: [pick2],
    });
    expect(choose2.game.phase).toBe('playing');
    expect(choose2.room.match?.phase).toBe('playing');
    const after1 = getGameView(choose2.game, 'u1');
    const after2 = getGameView(choose2.game, 'u2');
    expect(after1.you.hand.length).toBeGreaterThan(0);
    expect(JSON.stringify(after2)).not.toContain(after1.you.hand[0]!.id);
    expect(choose2.game.currentSeat).toBeGreaterThanOrEqual(0);
  });

  it('rematch requires finished game and host, resets to fresh draft; finished players can leave', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    const room = mgr.startMatch('u1');
    expect(() => mgr.rematch('u2')).toThrow('NOT_HOST');
    expect(() => mgr.rematch('u1')).toThrow('ROOM_NOT_FINISHED');

    const game = mgr.getGameState(room.id)!;
    game.phase = 'finished';
    game.winner = { winnerUserIds: ['u1'], winningSide: 'ffa' };
    expect(() => mgr.leaveRoom('u1')).not.toThrow();
    expect(mgr.getRoomForUser('u2')?.status).toBe('waiting');
    expect(mgr.getRoomForUser('u2')?.match).toBeNull();
    expect(mgr.getGameState(room.id)).toBeNull();
    expect(mgr.getRoomForUser('u2')?.hostId).toBe('u2');
  });

  it('rematch starts a new draft with same players', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    const room = mgr.startMatch('u1');
    const game = mgr.getGameState(room.id)!;
    game.phase = 'finished';
    game.winner = { winnerUserIds: ['u1'], winningSide: 'ffa' };
    game.version = 99;

    const rematched = mgr.rematch('u1');
    expect(rematched.status).toBe('playing');
    expect(rematched.match).toMatchObject({ mode: 'ffa', phase: 'draft', version: 0 });
    expect(mgr.getGameState(room.id)?.phase).toBe('draft');
    expect(mgr.getGameState(room.id)?.players).toHaveLength(2);
  });

  it('forfeits a player leaving an active FFA match and keeps the game running', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    mgr.joinRoom(cuong, code);
    mgr.setReady('u3', true);
    const started = mgr.startMatch('u1');
    const draftGame = mgr.getGameState(started.id)!;
    for (const userId of ['u1', 'u2', 'u3']) {
      const pick = getGameView(draftGame, userId).you.draftOptions[0]!;
      mgr.applyGameAction(userId, { type: 'draft_choose', characterIds: [pick] });
    }
    const playing = mgr.getGameState(started.id)!;
    expect(playing.phase).toBe('playing');
    const current = playing.players[playing.currentSeat]!;

    const result = mgr.leaveRoom(current.userId);
    expect(result.room?.status).toBe('playing');
    expect(result.room?.players).toHaveLength(2);
    expect(result.room?.players.some((player) => player.userId === current.userId)).toBe(false);
    expect(result.room?.hostId).not.toBe(current.userId);
    expect(result.game?.phase).toBe('playing');
    expect(result.game?.players.find((player) => player.userId === current.userId)?.alive).toBe(false);
    expect(result.game?.players[result.game!.currentSeat]!.alive).toBe(true);
    expect(result.game?.players[result.game!.currentSeat]!.userId).not.toBe(current.userId);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'player_eliminated', playerId: current.userId, reason: 'forfeit' }),
    );
    expect(result.room?.match?.phase).toBe('playing');
    expect(mgr.getRoomForUser(current.userId)).toBeNull();
  });

  it('returns the room to waiting when a player leaves during the draft', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    const started = mgr.startMatch('u1');
    expect(mgr.getGameState(started.id)?.phase).toBe('draft');

    const result = mgr.leaveRoom('u1');
    expect(result.game).toBeNull();
    expect(result.events).toEqual([]);
    expect(result.room?.status).toBe('waiting');
    expect(result.room?.match).toBeNull();
    expect(result.room?.hostId).toBe('u2');
    expect(result.room?.players).toEqual([
      expect.objectContaining({ userId: 'u2', ready: true }),
    ]);
    expect(mgr.getGameState(started.id)).toBeNull();
    expect(mgr.getRoomForUser('u1')).toBeNull();
  });

  it('finishes a two-player FFA when one player forfeits mid-game', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.setReady('u2', true);
    const started = mgr.startMatch('u1');
    const draftGame = mgr.getGameState(started.id)!;
    const pick1 = getGameView(draftGame, 'u1').you.draftOptions[0]!;
    const pick2 = getGameView(draftGame, 'u2').you.draftOptions[0]!;
    mgr.applyGameAction('u1', { type: 'draft_choose', characterIds: [pick1] });
    mgr.applyGameAction('u2', { type: 'draft_choose', characterIds: [pick2] });
    const playing = mgr.getGameState(started.id)!;
    const current = playing.players[playing.currentSeat]!;
    const other = playing.players.find((player) => player.userId !== current.userId)!;

    const result = mgr.leaveRoom(current.userId);
    expect(result.room?.status).toBe('playing');
    expect(result.room?.players.map((player) => player.userId)).toEqual([other.userId]);
    expect(result.room?.hostId).toBe(other.userId);
    expect(result.room?.match?.phase).toBe('finished');
    expect(result.game?.phase).toBe('finished');
    expect(result.game?.winner).toEqual({ winnerUserIds: [other.userId], winningSide: 'ffa' });
    expect(result.events.some((event) => event.type === 'game_finished')).toBe(true);
  });

  it('stores selected packs on create, rejects unavailable packs, and passes them to the deck and rematch', () => {
    const mgr = new RoomManager(() => 'DC2345');
    expect(() => mgr.createRoom(an, 'ffa', ['tvos'])).toThrow('INVALID_PACKS');
    let room = mgr.createRoom(an, 'ffa', ['dodge-city']);
    expect(room.selectedPacks).toEqual(['basic', 'dodge-city']);
    expect(mgr.listOpenRooms()[0]?.selectedPacks).toEqual(['basic', 'dodge-city']);
    room = mgr.joinRoom(binh, 'dc2345');
    mgr.setReady('u2', true);
    mgr.startMatch('u1');
    const started = mgr.getGameState(room.id)!;
    expect(started.selectedPacks).toEqual(['basic', 'dodge-city']);
    expect(started.deck).toHaveLength(120);
  });
})
