import { describe, expect, it } from 'vitest';
import type { PendingState, PendingView } from '@bang/game';
import { buildPendingAction } from './gameActions';

const bang: PendingState = {
  kind: 'bang_respond',
  playerId: 'u1',
  sourcePlayerId: 'u2',
  sourceCardId: 'c1',
  requiresMisses: 1,
  missesSoFar: 0,
  barrelsUsed: [],
};

describe('buildPendingAction', () => {
  it('builds bang response actions with optional selection', () => {
    expect(buildPendingAction(bang, { choice: 'pass' })).toEqual({
      type: 'bang_respond',
      choice: 'pass',
    });
    expect(buildPendingAction(bang, { choice: 'play_missed', cardId: 'm1' })).toEqual({
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'm1',
    });
    expect(buildPendingAction(bang, { choice: 'play_missed' })).toBeNull();
    expect(
      buildPendingAction(bang, { choice: 'use_barrel', barrelId: 'innate' }),
    ).toEqual({ type: 'bang_respond', choice: 'use_barrel', cardId: 'innate' });
  });

  it('builds a lucky duke choice from a bang response', () => {
    const lucky: PendingState = {
      ...bang,
      lucky: { cards: [], outcomes: [false, true] },
    };
    expect(buildPendingAction(lucky, { choice: 'lucky_duke', cardId: 'l1' })).toEqual({
      type: 'lucky_duke_choice',
      cardId: 'l1',
    });
    expect(buildPendingAction(lucky, { choice: 'lucky_duke' })).toBeNull();
  });

  it('builds duel and indians choices', () => {
    const duel: PendingView = {
      kind: 'duel',
      playerId: 'u1',
      otherPlayerId: 'u2',
      sourceCardId: 'd1',
    };
    expect(buildPendingAction(duel, { choice: 'discard_bang', cardId: 'b1' })).toEqual({
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'b1',
    });
    expect(buildPendingAction(duel, { choice: 'take_damage' })).toEqual({
      type: 'duel_choice',
      choice: 'take_damage',
    });
    expect(buildPendingAction(duel, { choice: 'discard_bang' })).toBeNull();

    const indians: PendingView = { kind: 'indians_response', playerId: 'u1', sourcePlayerId: 'u2' };
    expect(buildPendingAction(indians, { choice: 'discard_bang', cardId: 'b2' })).toEqual({
      type: 'indians_choice',
      choice: 'discard_bang',
      cardId: 'b2',
    });
    expect(buildPendingAction(indians, { choice: 'take_damage' })).toEqual({
      type: 'indians_choice',
      choice: 'take_damage',
    });
  });

  it('builds lethal responses for beer, sid heal and pass', () => {
    const pending: PendingView = { kind: 'lethal_save', playerId: 'u1', sourcePlayerId: 'u2', reason: 'bang' };
    expect(buildPendingAction(pending, { choice: 'pass' })).toEqual({
      type: 'lethal_respond',
      choice: 'pass',
    });
    expect(buildPendingAction(pending, { choice: 'beer', cardId: 'beer1' })).toEqual({
      type: 'lethal_respond',
      choice: 'play_beer',
      cardId: 'beer1',
    });
    expect(buildPendingAction(pending, { choice: 'sid', cardIds: ['a', 'b'] })).toEqual({
      type: 'lethal_respond',
      choice: 'sid_heal',
      cardIds: ['a', 'b'],
    });
    expect(buildPendingAction(pending, { choice: 'sid', cardIds: ['a'] })).toBeNull();
  });

  it('requires exact distinct card count for discard excess', () => {
    const pending = { kind: 'discard_excess', playerId: 'u1', count: 2 } as PendingState;
    expect(buildPendingAction(pending, { cardIds: ['a', 'b'] })).toEqual({
      type: 'discard_cards',
      cardIds: ['a', 'b'],
    });
    expect(buildPendingAction(pending, { cardIds: ['a'] })).toBeNull();
    expect(buildPendingAction(pending, { cardIds: ['a', 'a'] })).toBeNull();
  });

  it('builds draw modifier, kit and jesse/pedro source actions', () => {
    expect(
      buildPendingAction(
        { kind: 'draw_modifier_choice', playerId: 'u1', modifiers: ['black-jack'] },
        { modifier: 'black-jack' },
      ),
    ).toEqual({ type: 'choose_draw_modifier', modifier: 'black-jack' });
    const modifier: PendingState = {
      kind: 'draw_modifier_choice',
      playerId: 'u1',
      modifiers: ['black-jack', 'kit-carlson'],
    };
    expect(buildPendingAction(modifier, { modifier: 'kit-carlson' })).toEqual({
      type: 'choose_draw_modifier',
      modifier: 'kit-carlson',
    });
    expect(buildPendingAction(modifier, { modifier: 'pedro-ramirez' })).toBeNull();

    const kit: PendingState = {
      kind: 'kit_choose',
      playerId: 'u1',
      cards: [
        { id: 'k1', key: 'beer', suit: 'hearts', rank: '6' },
        { id: 'k2', key: 'beer', suit: 'hearts', rank: '7' },
        { id: 'k3', key: 'beer', suit: 'hearts', rank: '8' },
      ],
      chooseCount: 2,
    };
    expect(buildPendingAction(kit, { cardIds: ['k1', 'k2'] })).toEqual({
      type: 'kit_choose',
      cardIds: ['k1', 'k2'],
    });
    expect(buildPendingAction(kit, { cardIds: ['k1'] })).toBeNull();

    const jesse: PendingState = { kind: 'jesse_source', playerId: 'u1', targets: ['u2', 'u3'] };
    expect(buildPendingAction(jesse, { source: 'deck' })).toEqual({ type: 'jesse_source', source: 'deck' });
    expect(buildPendingAction(jesse, { source: 'u2' })).toEqual({ type: 'jesse_source', source: 'u2' });
    expect(buildPendingAction(jesse, { source: 'u9' })).toBeNull();

    const pedro: PendingState = { kind: 'pedro_source', playerId: 'u1', canDiscard: true };
    expect(buildPendingAction(pedro, { source: 'discard', cardId: 'd1' })).toEqual({ type: 'pedro_source', source: 'discard', cardId: 'd1' });
    expect(buildPendingAction(pedro, { source: 'discard' })).toBeNull();
    expect(buildPendingAction(pedro, { source: 'deck' })).toEqual({ type: 'pedro_source', source: 'deck' });
  });

  it('builds general store and lucky draw-check choices', () => {
    const store: PendingState = {
      kind: 'general_store_pick',
      playerId: 'u1',
      cards: [{ id: 'g1', key: 'beer', suit: 'hearts', rank: '6' }],
      queue: [],
    };
    expect(buildPendingAction(store, { cardId: 'g1' })).toEqual({
      type: 'general_store_pick',
      cardId: 'g1',
    });
    expect(buildPendingAction(store, { cardId: 'g2' })).toBeNull();

    const lucky: PendingState = {
      kind: 'draw_check_choice',
      playerId: 'u1',
      check: 'jail',
      cards: [{ id: 'l1', key: 'missed', suit: 'hearts', rank: '2' }],
      outcomes: [true],
    };
    expect(buildPendingAction(lucky, { cardId: 'l1' })).toEqual({
      type: 'lucky_duke_choice',
      cardId: 'l1',
    });
    expect(buildPendingAction(lucky, { cardId: 'missing' })).toBeNull();
  });

  it('rejects redacted/unknown pending views', () => {
    expect(buildPendingAction({ kind: 'bang_respond', playerId: 'u9' }, { choice: 'pass' })).toBeNull();
  });
});
