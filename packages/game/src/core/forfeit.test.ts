import { describe, expect, it } from 'vitest';
import { forfeitPlayer } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

describe('forfeitPlayer', () => {
  it('eliminates the leaver, discards their cards and starts the next alive turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['plain-1'], ['plain-2']],
    });
    const leaverBefore = state.players.find((player) => player.userId === 'u1')!;
    for (const player of state.players) {
      player.hand = [];
      player.inPlay = [];
    }
    resetTurn(state, leaverBefore.seat);
    leaverBefore.hand = [card('beer', '6', 'hearts', 'leaver-beer')];
    leaverBefore.inPlay = [card('barrel', 'Q', 'spades', 'leaver-barrel')];

    const result = forfeitPlayer(state, 'u1');
    const leaver = result.state.players.find((player) => player.userId === 'u1')!;
    expect(leaver.alive).toBe(false);
    expect(leaver.leftTable).toBe(true);
    expect(leaver.hp).toBe(0);
    expect(leaver.hand).toHaveLength(0);
    expect(leaver.inPlay).toHaveLength(0);
    expect(result.state.discard.map((c) => c.id)).toEqual(
      expect.arrayContaining(['leaver-beer', 'leaver-barrel']),
    );
    expect(result.state.phase).toBe('playing');
    expect(result.state.pending).toBeNull();
    const nextSeat = (leaverBefore.seat + 1) % 3;
    expect(result.state.currentSeat).toBe(nextSeat);
    expect(result.state.turnStep).toBe('play');
    expect(result.state.players[nextSeat]!.hand).toHaveLength(2);
    expect(result.events).toContainEqual(
      expect.objectContaining({
        type: 'player_eliminated',
        playerId: 'u1',
        reason: 'forfeit',
      }),
    );
    expect(result.state.version).toBe(state.version + 1);
  });

  it('returns cards held by an interrupted choice to the discard pile', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['plain-1'], ['plain-2']],
    });
    const leaver = state.players.find((player) => player.userId === 'u1')!;
    for (const player of state.players) {
      player.hand = [];
      player.inPlay = [];
    }
    resetTurn(state, leaver.seat);
    const held = [
      card('beer', '6', 'hearts', 'held-a'),
      card('missed', '7', 'spades', 'held-b'),
      card('bang', '8', 'clubs', 'held-c'),
    ];
    state.pending = {
      kind: 'kit_choose',
      playerId: 'u1',
      cards: held,
      chooseCount: 2,
    };

    const result = forfeitPlayer(state, 'u1');
    expect(result.state.pending).toBeNull();
    expect(result.state.discard.map((c) => c.id)).toEqual(
      expect.arrayContaining(['held-a', 'held-b', 'held-c']),
    );
    const nextSeat = (leaver.seat + 1) % 3;
    expect(result.state.currentSeat).toBe(nextSeat);
    expect(result.state.players[nextSeat]!.hand).toHaveLength(2);
  });

  it('finishes an FFA game when a leaver leaves only one alive player', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['plain-1']],
    });
    resetTurn(state, 0);
    const result = forfeitPlayer(state, 'u2');
    expect(result.state.phase).toBe('finished');
    expect(result.state.winner).toEqual({ winnerUserIds: ['u1'], winningSide: 'ffa' });
    expect(result.state.pending).toBeNull();
    expect(result.events.some((event) => event.type === 'game_finished')).toBe(true);
  });

  it('eliminates a 0-hp player caught mid lethal-save when another player forfeits', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 4,
      chars: [['plain-0'], ['plain-1'], ['plain-2'], ['plain-3']],
    });
    const leaver = state.players.find((player) => player.userId === 'u1')!;
    const dying = state.players.find((player) => player.userId === 'u2')!;
    for (const player of state.players) {
      player.hand = [];
      player.inPlay = [];
    }
    resetTurn(state, leaver.seat);
    dying.hp = 0;
    state.pending = {
      kind: 'lethal_save',
      playerId: 'u2',
      sourcePlayerId: 'u1',
      reason: 'bang',
    };

    const result = forfeitPlayer(state, 'u1');
    expect(result.state.players.find((player) => player.userId === 'u2')?.alive).toBe(false);
    expect(result.state.players.filter((player) => player.alive)).toHaveLength(2);
    expect(result.state.phase).toBe('playing');
  });

  it('does nothing when an already eliminated player leaves', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['plain-1'], ['plain-2']],
    });
    const dead = state.players.find((player) => player.userId === 'u3')!;
    resetTurn(state, (dead.seat + 1) % 3);
    dead.alive = false;
    dead.hp = 0;
    const currentSeat = state.currentSeat;
    const result = forfeitPlayer(state, 'u3');
    expect(result.events).toHaveLength(0);
    expect(result.state.version).toBe(state.version);
    expect(result.state.currentSeat).toBe(currentSeat);
    expect(result.state.phase).toBe('playing');
  });
});
