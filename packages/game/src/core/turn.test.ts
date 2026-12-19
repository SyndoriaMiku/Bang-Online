import { describe, expect, it } from 'vitest';
import { GameError, applyAction, getGameView } from '../index';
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
});
