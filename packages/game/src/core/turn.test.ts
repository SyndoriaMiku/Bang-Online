import { describe, expect, it } from 'vitest';
import { GameError, advance, applyAction, getGameView } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

describe('turn flow', () => {
  it('deals initial hands, draws 2, and lets current player end turn with hand limit discard', () => {
    const state = createPlayState();
    // plain hp 4 -> ffa maxHp 5; seat0 initial 5 + draw 2 = 7, seat1 = 5
    expect(state.phase).toBe('playing');
    expect(state.currentSeat).toBe(0);
    expect(state.turnStep).toBe('play');
    expect(state.players[0]!.maxHp).toBe(5);
    expect(state.players[0]!.hand).toHaveLength(7);
    expect(state.players[1]!.hand).toHaveLength(5);

    const p0 = state.players[0]!;
    const discardIds = [p0.hand[0]!.id, p0.hand[1]!.id];
    const afterEnd = applyAction(state, p0.userId, { type: 'end_turn' });
    expect(afterEnd.state.pending).toMatchObject({
      kind: 'discard_excess',
      playerId: p0.userId,
      count: 2,
    });
    expect(() =>
      applyAction(afterEnd.state, p0.userId, {
        type: 'discard_cards',
        cardIds: [discardIds[0]!],
      }),
    ).toThrow(GameError);

    const afterDiscard = applyAction(afterEnd.state, p0.userId, {
      type: 'discard_cards',
      cardIds: discardIds,
    });
    expect(afterDiscard.state.pending).toBeNull();
    expect(afterDiscard.state.currentSeat).toBe(1);
    expect(afterDiscard.state.turnStep).toBe('play');
    expect(afterDiscard.state.players[0]!.hand).toHaveLength(5);
    expect(afterDiscard.state.players[1]!.hand).toHaveLength(7);
    expect(afterDiscard.state.discard.map((c) => c.id)).toEqual(
      expect.arrayContaining(discardIds),
    );
  });

  it('ends turn immediately without pending when hand <= hp', () => {
    const state = createPlayState();
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hand = [card('beer'), card('missed')];
    const after = applyAction(state, p0.userId, { type: 'end_turn' }).state;
    expect(after.pending).toBeNull();
    expect(after.currentSeat).toBe(1);
    expect(after.turnStep).toBe('play');
    expect(after.players[1]!.hand).toHaveLength(7);
  });

  it('rejects actions from wrong player and wrong pending player', () => {
    const state = createPlayState();
    resetTurn(state);
    const [p0, p1] = state.players;
    expect(() => applyAction(state, p1!.userId, { type: 'end_turn' })).toThrow('NOT_YOUR_TURN');

    state.players[0]!.hand = [card('bang')];
    state.players[1]!.hp = 5;
    state.players[1]!.maxHp = 5;
    const afterBang = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: state.players[0]!.hand[0]!.id,
      targetId: p1!.userId,
    });
    expect(afterBang.state.pending?.kind).toBe('bang_respond');
    expect(() => applyAction(afterBang.state, p0!.userId, { type: 'end_turn' })).toThrow(
      'NOT_YOUR_PENDING',
    );
    const viewP0 = getGameView(afterBang.state, p0!.userId);
    expect(viewP0.pending).toEqual({ kind: 'bang_respond', playerId: p1!.userId });
  });

  it('hand limit uses current hp after damage', () => {
    const state = createPlayState();
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hp = 2;
    p0.hand = [card('beer'), card('beer'), card('beer')];
    const res = applyAction(state, p0.userId, { type: 'end_turn' });
    expect(res.state.pending).toMatchObject({ kind: 'discard_excess', count: 1 });
  });
  it('locks Jail in FFA modes through the first round and unlocks after the last first turn', () => {
    for (const mode of ['ffa', 'ffa-turbo'] as const) {
      const state = createPlayState({ mode, playerCount: 3 });
      resetTurn(state, 0);
      state.seatTurnCounts = [1, 1, 0];
      const actor = state.players[0]!;
      actor.hand = [card('jail', 'J', 'spades', `jail-${mode}`)];
      expect(() => applyAction(state, actor.userId, { type: 'play_card', cardId: `jail-${mode}`, targetId: state.players[1]!.userId })).toThrow('CARD_UNPLAYABLE');

      state.seatTurnCounts[2] = 1;
      state.stack = [{ kind: 'start_turn', seat: 2 }];
      advance(state, []);
      expect(state.seatTurnCounts[2]).toBe(2);
      expect(getGameView(state, actor.userId).jailUnlocked).toBe(true);
      // The first seat's second turn begins only after the last first turn ended.
      state.currentSeat = 0;
      state.turnStep = 'play';
      const played = applyAction(state, actor.userId, { type: 'play_card', cardId: `jail-${mode}`, targetId: state.players[1]!.userId });
      expect(played.state.players[1]!.inPlay.some((item) => item.key === 'jail')).toBe(true);
    }
  });

  it('counts actual started turns, skipping eliminated and skipped seats for the Jail first-round lock', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state, 0);
    state.seatTurnCounts = [1, 0, 0];
    state.players[1]!.alive = false;
    state.players[2]!.skipNextTurn = true;
    const advanced = applyAction(state, state.players[0]!.userId, { type: 'end_turn' }).state;
    expect(advanced.seatTurnCounts).toEqual([1, 0, 0]);
    expect(advanced.currentSeat).toBe(0);
    expect(getGameView(advanced, state.players[0]!.userId).jailUnlocked).toBe(false);
  });

  it('keeps Jail unlocked in classic and exposes FFA unlock state in GameView', () => {
    const classic = createPlayState({ mode: 'bang-classic', playerCount: 4 });
    expect(getGameView(classic, classic.players[0]!.userId).jailUnlocked).toBe(true);
    const ffa = createPlayState({ mode: 'ffa', playerCount: 3 });
    ffa.seatTurnCounts = [1, 1, 0];
    expect(getGameView(ffa, ffa.players[0]!.userId).jailUnlocked).toBe(false);
    ffa.seatTurnCounts[0] = 2;
    expect(getGameView(ffa, ffa.players[0]!.userId).jailUnlocked).toBe(true);
  });

  it('does not force a locked Jail through Law of the West in FFA', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state, 0);
    state.seatTurnCounts = [1, 1, 0];
    const actor = state.players[0]!;
    actor.hand = [card('jail', 'J', 'spades', 'law-locked-jail')];
    state.lawOfTheWestCardId = 'law-locked-jail';
    expect(() => applyAction(state, actor.userId, { type: 'end_turn' })).not.toThrow('MUST_PLAY_CARD');
  });

});
