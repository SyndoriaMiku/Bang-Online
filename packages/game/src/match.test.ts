import { describe, expect, it } from 'vitest';
import { createInitialMatch } from './index';

const players = [
  { userId: 'u1', username: 'an' },
  { userId: 'u2', username: 'binh' },
];

describe('createInitialMatch', () => {
  it('creates playing match for ffa with 2 players', () => {
    const match = createInitialMatch('ffa', players);
    expect(match.mode).toBe('ffa');
    expect(match.status).toBe('playing');
    expect(match.turnSeat).toBe(0);
    expect(match.version).toBe(1);
    expect(match.players).toEqual([
      { userId: 'u1', username: 'an', seat: 0 },
      { userId: 'u2', username: 'binh', seat: 1 },
    ]);
  });

  it('rejects bang-classic with fewer than 4 players', () => {
    expect(() => createInitialMatch('bang-classic', players)).toThrow('INVALID_PLAYER_COUNT');
  });

  it('rejects more than 7 players', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({
      userId: `u${i + 1}`,
      username: `p${i + 1}`,
    }));
    expect(() => createInitialMatch('ffa', eight)).toThrow('INVALID_PLAYER_COUNT');
  });
});
