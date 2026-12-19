import { describe, expect, it } from 'vitest';
import { RoomManager } from './manager';

const an = { id: 'u1', username: 'an', role: 'player' as const };
const binh = { id: 'u2', username: 'binh', role: 'player' as const };
const cuong = { id: 'u3', username: 'cuong', role: 'player' as const };
const dung = { id: 'u4', username: 'dung', role: 'player' as const };

describe('RoomManager', () => {
  it('creates waiting room, joins, ready, starts ffa with 2 players', () => {
    const mgr = new RoomManager(() => 'ABC234');
    let room = mgr.createRoom(an, 'ffa');
    expect(room.code).toBe('ABC234');
    expect(room.hostId).toBe('u1');
    expect(room.status).toBe('waiting');
    expect(room.match).toBeNull();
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
    expect(room.match?.mode).toBe('ffa');
    expect(room.match?.players.map((p) => p.seat)).toEqual([0, 1]);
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
    expect(room.match?.mode).toBe('bang-classic');
    expect(room.match?.players).toHaveLength(4);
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

    const afterHostLeave = mgr.leaveRoom('u1');
    expect(afterHostLeave?.hostId).toBe('u2');
    expect(mgr.setConnected('u2', false)).toBeNull();
    expect(mgr.listOpenRooms()).toHaveLength(0);
  });

  it('caps ffa at 7 players and keeps disconnected seat while playing', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    for (let i = 2; i <= 7; i++) {
      mgr.joinRoom({ id: `u${i}`, username: `p${i}`, role: 'player' }, code);
    }
    expect(() => mgr.joinRoom({ id: 'u8', username: 'p8', role: 'player' }, code)).toThrow(
      'ROOM_FULL',
    );
    for (let i = 2; i <= 7; i++) mgr.setReady(`u${i}`, true);
    mgr.startMatch('u1');
    const updated = mgr.setConnected('u2', false)!;
    expect(updated.status).toBe('playing');
    expect(updated.players.find((p) => p.userId === 'u2')?.connected).toBe(false);
    expect(updated.players).toHaveLength(7);
    expect(mgr.setConnected('u2', true)!.players.find((p) => p.userId === 'u2')?.connected).toBe(
      true,
    );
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
    expect(() => mgr.leaveRoom('u1')).toThrow('ROOM_PLAYING');
    expect(() => mgr.startMatch('u1')).toThrow('ROOM_STARTED');
  });
});
