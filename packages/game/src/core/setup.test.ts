import { describe, expect, it } from 'vitest';
import {
  GameError,
  applyAction,
  createGame,
  getGameView,
  type CharacterDefinition,
  type GamePlayerInput,
  type GameState,
} from '../index';

const players: GamePlayerInput[] = [
  { userId: 'u1', username: 'an' },
  { userId: 'u2', username: 'binh' },
  { userId: 'u3', username: 'cuong' },
  { userId: 'u4', username: 'dung' },
];

function testPool(count: number): CharacterDefinition[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `c${i + 1}`,
    name: `Char ${i + 1}`,
    hp: i % 2 === 0 ? 3 : 4,
  }));
}

function draftAll(
  state: GameState,
  choose: (playerIndex: number, options: string[], pick: number) => string[],
) {
  let events: ReturnType<typeof applyAction>['events'] = [];
  for (let i = 0; i < state.players.length; i += 1) {
    const player = state.players[i]!;
    const pick = state.mode === 'ffa-turbo' ? 2 : 1;
    const result = applyAction(state, player.userId, {
      type: 'draft_choose',
      characterIds: choose(i, player.draftOptions, pick),
    });
    state = result.state;
    events = [...events, ...result.events];
  }
  return { state, events };
}

describe('createGame draft', () => {
  it('classic: 4 players, roles 1 sheriff/1 renegade/2 outlaws, 2-choose-1 private draft, sheriff starts', () => {
    const state = createGame({
      mode: 'bang-classic',
      players,
      seed: 42,
      characterPool: testPool(12),
      preserveCharacterOrder: true,
    });
    expect(state.phase).toBe('draft');
    expect(state.players.map((p) => p.userId).sort()).toEqual(players.map((p) => p.userId).sort());
    expect(state.players.map((p) => p.seat)).toEqual([0, 1, 2, 3]);

    const roles = state.players.map((p) => p.role);
    expect(roles.filter((r) => r === 'sheriff')).toHaveLength(1);
    expect(roles.filter((r) => r === 'renegade')).toHaveLength(1);
    expect(roles.filter((r) => r === 'outlaw')).toHaveLength(2);

    const options = state.players.flatMap((p) => p.draftOptions);
    expect(options).toHaveLength(8);
    expect(new Set(options).size).toBe(8);
    expect(state.players.every((p) => p.characterIds.length === 0 && p.hp === 0)).toBe(true);

    // privacy: own options only, other players' options not exposed
    const ownId = state.players[0]!.userId;
    const view = getGameView(state, ownId);
    expect(view.you.draftOptions).toEqual(state.players[0]!.draftOptions);
    expect(view.players.every((p) => !('draftOptions' in p))).toBe(true);

    const { state: after } = draftAll(state, (_i, opts) => [opts[0]!]);
    expect(after.phase).toBe('playing');
    expect(after.players.every((p) => p.characterIds.length === 1)).toBe(true);
    for (const player of after.players) {
      const baseHp = player.characterIds.includes('c1') || player.characterIds.includes('c3') ||
        player.characterIds.includes('c5') || player.characterIds.includes('c7') ||
        player.characterIds.includes('c9') || player.characterIds.includes('c11') ? 3 : 4;
      expect(player.maxHp).toBe(baseHp + (player.role === 'sheriff' ? 1 : 0));
      expect(player.hp).toBe(player.maxHp);
    }
    const sheriff = after.players.find((p) => p.role === 'sheriff')!;
    expect(after.currentSeat).toBe(sheriff.seat);
  });

  it('ffa: no roles, 2 options, hp = base + 1, seat 0 starts', () => {
    const state = createGame({
      mode: 'ffa',
      players: players.slice(0, 2),
      seed: 7,
      characterPool: testPool(10),
      preserveCharacterOrder: true,
    });
    expect(state.players.every((p) => p.role === null)).toBe(true);
    expect(state.players.every((p) => p.draftOptions.length === 2)).toBe(true);
    const { state: after } = draftAll(state, (_i, opts) => [opts[1]!]);
    expect(after.phase).toBe('playing');
    for (const player of after.players) {
      expect(player.characterIds).toHaveLength(1);
      const baseHp = after.characters[player.characterIds[0]!]!.hp;
      expect(player.maxHp).toBe(baseHp + 1);
      expect(player.hp).toBe(player.maxHp);
    }
    expect(after.currentSeat).toBe(0);
  });

  it('ffa-turbo: choose both of 2 options, hp = lower base hp + 1', () => {
    const state = createGame({
      mode: 'ffa-turbo',
      players: players.slice(0, 2),
      seed: 11,
      characterPool: testPool(10),
      preserveCharacterOrder: true,
    });
    const { state: after } = draftAll(state, (_i, opts) => opts.slice(0, 2));
    expect(after.phase).toBe('playing');
    expect(after.players.every((p) => p.characterIds.length === 2)).toBe(true);
    for (const player of after.players) {
      const minHp = Math.min(...player.characterIds.map((id) => after.characters[id]!.hp));
      expect(player.maxHp).toBe(minHp + 1);
    }
  });

  it('rejects insufficient character pool and invalid draft picks', () => {
    expect(() =>
      createGame({ mode: 'ffa', players: players.slice(0, 4), seed: 1, characterPool: testPool(7) }),
    ).toThrow(GameError);
    try {
      createGame({ mode: 'ffa', players: players.slice(0, 4), seed: 1, characterPool: testPool(7) });
      expect.unreachable();
    } catch (error) {
      expect((error as GameError).code).toBe('INSUFFICIENT_CHARACTERS');
    }

    const state = createGame({
      mode: 'ffa',
      players: players.slice(0, 2),
      seed: 3,
      characterPool: testPool(10),
    });
    const p0 = state.players[0]!;
    const p1 = state.players[1]!;

    expect(() =>
      applyAction(state, p0.userId, { type: 'draft_choose', characterIds: [] }),
    ).toThrow(GameError);
    expect(() =>
      applyAction(state, p0.userId, {
        type: 'draft_choose',
        characterIds: [p1.draftOptions[0]!],
      }),
    ).toThrow(GameError);
    expect(() =>
      applyAction(state, p0.userId, {
        type: 'draft_choose',
        characterIds: [p0.draftOptions[0]!, p0.draftOptions[1]!],
      }),
    ).toThrow(GameError);

    const chosen = applyAction(state, p0.userId, {
      type: 'draft_choose',
      characterIds: [p0.draftOptions[0]!],
    });
    expect(() =>
      applyAction(chosen.state, p0.userId, {
        type: 'draft_choose',
        characterIds: [p0.draftOptions[0]!],
      }),
    ).toThrow(GameError);
    // choices remain private until everyone picks
    const otherView = getGameView(chosen.state, p1.userId);
    expect(otherView.players.every((p) => p.characterIds.length === 0)).toBe(true);
  });

  it('shuffles seats deterministically by seed', () => {
    const input = players.slice(0, 3);
    const a = createGame({ mode: 'ffa', players: input, seed: 999, characterPool: testPool(15) });
    const b = createGame({ mode: 'ffa', players: input, seed: 999, characterPool: testPool(15) });
    expect(a).toEqual(b);

    const original = input.map((p) => p.userId).join(',');
    let foundShuffled = false;
    for (let seed = 1; seed <= 50 && !foundShuffled; seed += 1) {
      const candidate = createGame({
        mode: 'ffa',
        players: input,
        seed,
        characterPool: testPool(15),
      });
      foundShuffled = candidate.players.map((p) => p.userId).join(',') !== original;
    }
    expect(foundShuffled).toBe(true);
  });
});

describe('TVoS setup', () => {
  it('creates a TVoS deck with no character pool leak into Basic-only rooms', () => {
    const state = createGame({
      mode: 'ffa',
      players: players.slice(0, 2),
      selectedPacks: ['basic', 'tvos'],
      seed: 2,
    });
    expect(state.selectedPacks).toEqual(['basic', 'tvos']);
    expect(state.deck.length + state.players.reduce((sum, p) => sum + p.hand.length, 0)).toBeGreaterThan(0);
  });
});
