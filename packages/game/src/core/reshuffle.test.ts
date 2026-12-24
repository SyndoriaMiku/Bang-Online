import { describe, expect, it } from 'vitest';
import { advance, applyAction, type GameEvent } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

function setup(players = 3) {
  const state = createPlayState({ mode: 'ffa', playerCount: players });
  resetTurn(state);
  return state;
}

describe('low-deck automatic reshuffle', () => {
  it('reshuffles discard under the remaining deck as soon as deck drops below total players', () => {
    const state = setup(3);
    const p0 = state.players[0]!;
    p0.hand = [card('stagecoach', '9', 'spades', 'rs-coach')];
    state.deck = [
      card('missed', '2', 'spades', 'rs-d1'),
      card('missed', '3', 'spades', 'rs-d2'),
      card('missed', '4', 'spades', 'rs-d3'),
    ];
    state.discard = [
      card('beer', '6', 'hearts', 'rs-old1'),
      card('beer', '7', 'hearts', 'rs-old2'),
    ];
    const result = applyAction(state, p0.userId, {
      type: 'play_card',
      cardId: 'rs-coach',
    });
    const after = result.state;
    expect(after.players[0]!.hand.map((c) => c.id)).toEqual(['rs-d1', 'rs-d2']);
    // The remaining draw pile stays on top; the shuffled discard goes underneath it.
    expect(after.deck[0]?.id).toBe('rs-d3');
    expect(after.deck).toHaveLength(4);
    expect(after.deck.slice(1).map((c) => c.id).sort()).toEqual(
      ['rs-coach', 'rs-old1', 'rs-old2'].sort(),
    );
    expect(after.discard).toHaveLength(0);
    expect(result.events.some((event) => event.type === 'deck_reshuffled')).toBe(true);
  });

  it('does not reshuffle while deck is exactly equal to total players', () => {
    const state = setup(3);
    const p0 = state.players[0]!;
    p0.hand = [card('beer', '6', 'hearts', 'rs-beer')];
    state.deck = [
      card('missed', '2', 'spades', 'rs-eq1'),
      card('missed', '3', 'spades', 'rs-eq2'),
      card('missed', '4', 'spades', 'rs-eq3'),
    ];
    state.discard = [card('beer', '7', 'hearts', 'rs-old')];
    const result = applyAction(state, p0.userId, {
      type: 'play_card',
      cardId: 'rs-beer',
    });
    expect(result.state.deck.map((c) => c.id)).toEqual(['rs-eq1', 'rs-eq2', 'rs-eq3']);
    expect(result.state.discard.map((c) => c.id)).toEqual(
      expect.arrayContaining(['rs-old', 'rs-beer']),
    );
    expect(result.events.some((event) => event.type === 'deck_reshuffled')).toBe(false);
  });

  it('reshuffles at the end of an action when deck is already low and a card is discarded', () => {
    const state = setup(3);
    const p0 = state.players[0]!;
    p0.hand = [card('beer', '6', 'hearts', 'rs-end-beer')];
    state.deck = [
      card('missed', '2', 'spades', 'rs-end1'),
      card('missed', '3', 'spades', 'rs-end2'),
    ];
    state.discard = [];
    const result = applyAction(state, p0.userId, {
      type: 'play_card',
      cardId: 'rs-end-beer',
    });
    expect(result.state.deck.map((c) => c.id)).toEqual(['rs-end1', 'rs-end2', 'rs-end-beer']);
    expect(result.state.discard).toHaveLength(0);
    expect(result.events.some((event) => event.type === 'deck_reshuffled')).toBe(true);
  });

  it('uses the total number of players in the match, including eliminated seats', () => {
    const state = setup(4);
    state.players[3]!.alive = false;
    const p0 = state.players[0]!;
    p0.hand = [card('beer', '6', 'hearts', 'rs-total-beer')];
    state.deck = [
      card('missed', '2', 'spades', 'rs-total1'),
      card('missed', '3', 'spades', 'rs-total2'),
      card('missed', '4', 'spades', 'rs-total3'),
    ];
    state.discard = [];
    const result = applyAction(state, p0.userId, {
      type: 'play_card',
      cardId: 'rs-total-beer',
    });
    expect(result.state.deck.map((c) => c.id)).toEqual([
      'rs-total1',
      'rs-total2',
      'rs-total3',
      'rs-total-beer',
    ]);
    expect(result.events.some((event) => event.type === 'deck_reshuffled')).toBe(true);
  });

  it('does nothing when deck is low and discard is empty', () => {
    const state = setup(3);
    const p0 = state.players[0]!;
    p0.hand = [];
    state.deck = [
      card('missed', '2', 'spades', 'rs-empty1'),
      card('missed', '3', 'spades', 'rs-empty2'),
    ];
    state.discard = [];
    const events: GameEvent[] = [];
    state.stack = [{ kind: 'draw_phase', playerId: p0.userId, turnId: state.turnId }];
    advance(state, events);
    expect(state.deck).toHaveLength(0);
    expect(state.discard).toHaveLength(0);
    expect(events.some((event) => event.type === 'deck_reshuffled')).toBe(false);
  });

  it('General Store triggers low-deck reshuffle and still reveals one card per living player', () => {
    const state = setup(3);
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('general_store', '9', 'clubs', 'rs-gs')];
    p1!.hand = [];
    p2!.hand = [];
    state.deck = [
      card('missed', '2', 'spades', 'rs-top1'),
      card('missed', '3', 'spades', 'rs-top2'),
    ];
    state.discard = [
      card('beer', '6', 'hearts', 'rs-d1'),
      card('beer', '7', 'hearts', 'rs-d2'),
      card('beer', '8', 'hearts', 'rs-d3'),
    ];
    const played = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'rs-gs',
    });
    expect(played.events.some((event) => event.type === 'deck_reshuffled')).toBe(true);
    expect(played.state.pending).toMatchObject({
      kind: 'general_store_pick',
      playerId: p0!.userId,
    });
    const pending = played.state.pending as {
      kind: 'general_store_pick';
      cards: { id: string }[];
    };
    expect(pending.cards).toHaveLength(3);
    expect(pending.cards.slice(0, 2).map((c) => c.id)).toEqual(['rs-top1', 'rs-top2']);
    expect(['rs-d1', 'rs-d2', 'rs-d3', 'rs-gs']).toContain(pending.cards[2]!.id);
    expect(played.state.discard).toHaveLength(0);

    let cur = played.state;
    cur = applyAction(cur, p0!.userId, {
      type: 'general_store_pick',
      cardId: pending.cards[0]!.id,
    }).state;
    cur = applyAction(cur, p1!.userId, {
      type: 'general_store_pick',
      cardId: pending.cards[1]!.id,
    }).state;
    cur = applyAction(cur, p2!.userId, {
      type: 'general_store_pick',
      cardId: pending.cards[2]!.id,
    }).state;
    expect(cur.pending).toBeNull();
    expect(cur.turnStep).toBe('play');
    expect(cur.players.every((player) => player.hand.length === 1)).toBe(true);
  });
});
