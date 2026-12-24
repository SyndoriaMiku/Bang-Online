import { describe, expect, it } from 'vitest';
import { applyAction, filterEventsForUser, getGameView, type GameState } from '../index';
import { card, createPlayState, execute, resetTurn } from './testUtils';

function setup(players = 3): GameState {
  const state = createPlayState({ mode: 'ffa', playerCount: players });
  resetTurn(state);
  return state;
}

describe('complex action cards', () => {
  it('Duel alternates Bang discards and damages whoever fails', () => {
    const state = setup();
    const [p0, p1] = state.players;
    const duel = card('duel', 'Q', 'diamonds', 'duel1');
    const b1 = card('bang', '2', 'clubs', 'd-b1');
    const b2 = card('bang', '3', 'clubs', 'd-b2');
    p0!.hand = [duel];
    p1!.hand = [b1, b2];

    const played = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'duel1',
      targetId: p1!.userId,
    });
    expect(played.state.pending).toMatchObject({
      kind: 'duel',
      playerId: p1!.userId,
      otherPlayerId: p0!.userId,
    });

    const p1Answers = applyAction(played.state, p1!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'd-b1',
    });
    expect(p1Answers.state.pending).toMatchObject({
      kind: 'duel',
      playerId: p0!.userId,
      otherPlayerId: p1!.userId,
    });
    expect(() =>
      applyAction(p1Answers.state, p0!.userId, {
        type: 'duel_choice',
        choice: 'discard_bang',
        cardId: 'not-in-hand',
      }),
    ).toThrow('CARD_NOT_IN_HAND');

    const p0Fails = applyAction(p1Answers.state, p0!.userId, {
      type: 'duel_choice',
      choice: 'take_damage',
    });
    expect(p0Fails.state.pending).toBeNull();
    expect(p0Fails.state.players[0]!.hp).toBe(4);
    expect(p0Fails.state.players[1]!.hp).toBe(5);
    expect(p0Fails.events.find((e) => e.type === 'damage')).toMatchObject({
      targetId: p0!.userId,
      sourcePlayerId: p1!.userId,
      reason: 'duel',
    });
  });

  it('Indians! makes each other player discard Bang or lose 1 life', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('indians', 'K', 'diamonds', 'ind1')];
    p1!.hand = [card('bang', '2', 'clubs', 'i-bang')];
    p2!.hand = [];
    p1!.hp = 4;
    p2!.hp = 4;

    const played = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'ind1' });
    expect(played.state.pending).toMatchObject({
      kind: 'indians_response',
      playerId: p1!.userId,
    });
    const p1Discards = applyAction(played.state, p1!.userId, {
      type: 'indians_choice',
      choice: 'discard_bang',
      cardId: 'i-bang',
    });
    expect(p1Discards.state.pending).toBeNull();
    expect(p1Discards.state.players[1]!.hp).toBe(4);
    expect(p1Discards.state.players[2]!.hp).toBe(3);
    expect(p1Discards.state.discard.some((c) => c.id === 'i-bang')).toBe(true);
    expect(p1Discards.state.players[0]!.hp).toBe(5);

    // choosing to take damage instead of discarding Bang
    const state2 = setup();
    state2.players[0]!.hand = [card('indians', 'A', 'diamonds', 'ind2')];
    state2.players[1]!.hand = [card('bang', '2', 'clubs', 'i-bang2')];
    state2.players[2]!.hand = [];
    const played2 = applyAction(state2, state2.players[0]!.userId, {
      type: 'play_card',
      cardId: 'ind2',
    });
    const took = applyAction(played2.state, state2.players[1]!.userId, {
      type: 'indians_choice',
      choice: 'take_damage',
    });
    expect(took.state.players[1]!.hp).toBe(4);
    expect(took.state.players[1]!.hand.map((c) => c.id)).toEqual(['i-bang2']);
  });

  it('Gatling shoots all others in order, is not a BANG! for the turn limit, and Missed! cancels', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('gatling', '10', 'hearts', 'gat'), card('bang', '2', 'clubs', 'later-bang')];
    p1!.hand = [card('missed', '2', 'spades', 'm1')];
    p2!.hand = [];
    p1!.hp = 5;
    p2!.hp = 5;

    const played = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'gat' });
    expect(played.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: p1!.userId,
      requiresMisses: 1,
    });
    const p1Dodges = applyAction(played.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'm1',
    });
    expect(p1Dodges.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: p2!.userId,
    });
    expect(p1Dodges.state.players[1]!.hp).toBe(5);
    const p2Hit = applyAction(p1Dodges.state, p2!.userId, {
      type: 'bang_respond',
      choice: 'pass',
    });
    expect(p2Hit.state.pending).toBeNull();
    expect(p2Hit.state.players[2]!.hp).toBe(4);
    expect(p2Hit.state.players[0]!.bangUsedThisTurn).toBe(0);
    // can still play a Bang! this turn
    const bang = applyAction(p2Hit.state, p0!.userId, {
      type: 'play_card',
      cardId: 'later-bang',
      targetId: p1!.userId,
    });
    expect(bang.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p1!.userId });
  });

  it('General Store reveals one card per alive player and picks clockwise starting with player', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('general_store', '9', 'clubs', 'gs')];
    p1!.hand = [];
    p2!.hand = [];
    state.deck = [
      card('beer', '6', 'hearts', 'g1'),
      card('beer', '7', 'hearts', 'g2'),
      card('beer', '8', 'hearts', 'g3'),
      card('beer', '9', 'hearts', 'g4'),
    ];

    const played = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'gs' });
    expect(played.state.pending).toMatchObject({
      kind: 'general_store_pick',
      playerId: p0!.userId,
    });
    const revealed = (played.state.pending as { cards: { id: string }[] }).cards.map((c) => c.id);
    expect(revealed).toEqual(['g1', 'g2', 'g3']);
    expect(played.events.find((e) => e.type === 'cards_revealed')).toMatchObject({
      reason: 'general_store',
    });

    let cur = execute(played.state, p0!.userId, { type: 'general_store_pick', cardId: 'g1' });
    expect(cur.pending).toMatchObject({ kind: 'general_store_pick', playerId: p1!.userId });
    cur = execute(cur, p1!.userId, { type: 'general_store_pick', cardId: 'g2' });
    expect(cur.pending).toMatchObject({ kind: 'general_store_pick', playerId: p2!.userId });
    cur = execute(cur, p2!.userId, { type: 'general_store_pick', cardId: 'g3' });
    expect(cur.pending).toBeNull();
    expect(cur.players.map((p) => p.hand.map((c) => c.id))).toEqual([['g1'], ['g2'], ['g3']]);
  });

  it('General Store only exposes the revealed list to the current chooser', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('general_store', '9', 'clubs', 'gs-private')];
    p1!.hand = [];
    p2!.hand = [];
    state.deck = [
      card('beer', '6', 'hearts', 'priv-g1'),
      card('beer', '7', 'hearts', 'priv-g2'),
      card('beer', '8', 'hearts', 'priv-g3'),
    ];
    state.discard = [];

    const played = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'gs-private' });
    expect(getGameView(played.state, p0!.userId).pending).toMatchObject({
      kind: 'general_store_pick',
      playerId: p0!.userId,
      cards: [{ id: 'priv-g1' }, { id: 'priv-g2' }, { id: 'priv-g3' }],
    });
    for (const viewer of [p1!, p2!]) {
      const view = getGameView(played.state, viewer.userId);
      expect(view.pending).toEqual({ kind: 'general_store_pick', playerId: p0!.userId });
      expect(JSON.stringify(view)).not.toContain('priv-g');
      expect(JSON.stringify(filterEventsForUser(played.events, viewer.userId))).not.toContain('priv-g');
    }

    const picked0 = applyAction(played.state, p0!.userId, {
      type: 'general_store_pick',
      cardId: 'priv-g1',
    });
    expect(getGameView(picked0.state, p0!.userId).pending).toEqual({
      kind: 'general_store_pick',
      playerId: p1!.userId,
    });
    expect(getGameView(picked0.state, p2!.userId).pending).toEqual({
      kind: 'general_store_pick',
      playerId: p1!.userId,
    });
    expect(getGameView(picked0.state, p1!.userId).pending).toMatchObject({
      kind: 'general_store_pick',
      playerId: p1!.userId,
      cards: [{ id: 'priv-g2' }, { id: 'priv-g3' }],
    });
    expect(JSON.stringify(filterEventsForUser(picked0.events, p0!.userId))).not.toContain('priv-g2');
    expect(JSON.stringify(filterEventsForUser(picked0.events, p0!.userId))).not.toContain('priv-g3');
    expect(JSON.stringify(filterEventsForUser(picked0.events, p2!.userId))).not.toContain('priv-g1');

    const picked1 = applyAction(picked0.state, p1!.userId, {
      type: 'general_store_pick',
      cardId: 'priv-g2',
    });
    expect(getGameView(picked1.state, p0!.userId).pending).toEqual({
      kind: 'general_store_pick',
      playerId: p2!.userId,
    });
    expect(getGameView(picked1.state, p1!.userId).pending).toEqual({
      kind: 'general_store_pick',
      playerId: p2!.userId,
    });
    expect(getGameView(picked1.state, p2!.userId).pending).toMatchObject({
      kind: 'general_store_pick',
      playerId: p2!.userId,
      cards: [{ id: 'priv-g3' }],
    });
    for (const viewer of [p0!, p2!]) {
      expect(JSON.stringify(getGameView(picked1.state, viewer.userId))).not.toContain('priv-g2');
    }
    expect(JSON.stringify(filterEventsForUser(picked1.events, p1!.userId))).toContain('priv-g2');
    expect(JSON.stringify(filterEventsForUser(picked1.events, p0!.userId))).not.toContain('priv-g2');
    expect(JSON.stringify(filterEventsForUser(picked1.events, p2!.userId))).not.toContain('priv-g2');

    const done = applyAction(picked1.state, p2!.userId, {
      type: 'general_store_pick',
      cardId: 'priv-g3',
    });
    expect(done.state.pending).toBeNull();
    for (const viewer of [p0!, p1!, p2!]) {
      expect(getGameView(done.state, viewer.userId).pending).toBeNull();
    }
    expect(JSON.stringify(filterEventsForUser(done.events, p0!.userId))).not.toContain('priv-g3');
    expect(JSON.stringify(filterEventsForUser(done.events, p1!.userId))).not.toContain('priv-g3');
    expect(JSON.stringify(filterEventsForUser(done.events, p2!.userId))).toContain('priv-g3');
    expect(done.state.players.map((player) => player.hand.map((c) => c.id))).toEqual([
      ['priv-g1'],
      ['priv-g2'],
      ['priv-g3'],
    ]);
  });

  it('Panic! steals within distance 1 (hand random or in-play chosen) and respects Mustang/Scope', () => {
    const state = setup(4);
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('panic', 'A', 'hearts', 'pan1'), card('panic', 'Q', 'hearts', 'pan2')];
    p1!.hand = [card('beer', '6', 'hearts', 'hand1')];
    p1!.inPlay = [card('barrel', 'Q', 'spades', 'bar1')];
    p2!.hand = [];

    expect(() =>
      applyAction(state, p0!.userId, {
        type: 'play_card',
        cardId: 'pan1',
        targetId: p2!.userId,
        targetMode: 'hand',
      }),
    ).toThrow('OUT_OF_RANGE');

    state.players[1]!.inPlay.push(card('mustang', '8', 'hearts', 'mus1'));
    expect(() =>
      applyAction(state, p0!.userId, {
        type: 'play_card',
        cardId: 'pan1',
        targetId: p1!.userId,
        targetMode: 'hand',
      }),
    ).toThrow('OUT_OF_RANGE');

    // Scope on shooter brings distance back to 1
    state.players[0]!.inPlay.push(card('scope', 'A', 'spades', 'sco1'));
    const stolenHand = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'pan1',
      targetId: p1!.userId,
      targetMode: 'hand',
    }).state;
    expect(stolenHand.players[0]!.hand.map((c) => c.id)).toContain('hand1');
    expect(stolenHand.players[1]!.hand).toHaveLength(0);

    stolenHand.players[0]!.hand = [card('panic', 'J', 'hearts', 'pan3')];
    const stolenPlay = applyAction(stolenHand, p0!.userId, {
      type: 'play_card',
      cardId: 'pan3',
      targetId: p1!.userId,
      targetMode: 'inPlay',
      targetCardId: 'bar1',
    }).state;
    expect(stolenPlay.players[0]!.hand.map((c) => c.id)).toContain('bar1');
    expect(stolenPlay.players[1]!.inPlay.some((c) => c.id === 'bar1')).toBe(false);
  });

  it('Cat Balou discards any player card regardless of distance and can target self in-play', () => {
    const state = setup(4);
    const [p0, p1, p2] = state.players;
    p0!.hand = [
      card('cat_balou', '9', 'diamonds', 'cb1'),
      card('cat_balou', '10', 'diamonds', 'cb2'),
      card('cat_balou', 'J', 'diamonds', 'cb3'),
    ];
    p1!.hand = [card('beer', '6', 'hearts', 'ch1'), card('beer', '7', 'hearts', 'ch2')];
    p2!.inPlay = [card('barrel', 'K', 'spades', 'cbar')];
    p0!.inPlay = [card('jail', 'J', 'spades', 'cjail')];

    const handDiscard = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'cb1',
      targetId: p1!.userId,
      targetMode: 'hand',
    }).state;
    expect(handDiscard.players[1]!.hand).toHaveLength(1);
    expect(handDiscard.discard.filter((c) => c.id === 'ch1' || c.id === 'ch2')).toHaveLength(1);

    const inPlayDiscard = applyAction(handDiscard, p0!.userId, {
      type: 'play_card',
      cardId: 'cb2',
      targetId: p2!.userId,
      targetMode: 'inPlay',
      targetCardId: 'cbar',
    }).state;
    expect(inPlayDiscard.players[2]!.inPlay).toHaveLength(0);
    expect(inPlayDiscard.discard.some((c) => c.id === 'cbar')).toBe(true);

    const selfInPlay = applyAction(inPlayDiscard, p0!.userId, {
      type: 'play_card',
      cardId: 'cb3',
      targetId: p0!.userId,
      targetMode: 'inPlay',
      targetCardId: 'cjail',
    }).state;
    expect(selfInPlay.players[0]!.inPlay).toHaveLength(0);
    expect(selfInPlay.discard.some((c) => c.id === 'cjail')).toBe(true);
  });

  it('Saloon heals every alive player up to max', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('saloon', '5', 'hearts', 'sal')];
    p0!.hp = 3;
    p1!.hp = 2;
    p2!.hp = 5;
    state.players.forEach((p) => {
      p.maxHp = 5;
    });
    const played = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'sal' }).state;
    expect(played.players.map((p) => p.hp)).toEqual([4, 3, 5]);
  });

  it('Jail turn start: heart escapes and continues; non-heart skips the turn', () => {
    // Escape
    const state = setup();
    const [p0, p1] = state.players;
    p0!.hand = [];
    state.players[1]!.inPlay = [card('jail', 'J', 'spades', 'jail1')];
    state.deck = [
      card('missed', '2', 'hearts', 'jh'),
      card('beer', '6', 'hearts', 'jd1'),
      card('beer', '7', 'hearts', 'jd2'),
    ];
    state.players[1]!.hand = [];
    const escaped = applyAction(state, p0!.userId, { type: 'end_turn' }).state;
    expect(escaped.currentSeat).toBe(1);
    expect(escaped.turnStep).toBe('play');
    expect(escaped.players[1]!.hand.map((c) => c.id)).toEqual(['jd1', 'jd2']);
    expect(escaped.players[1]!.inPlay).toHaveLength(0);
    expect([...escaped.deck, ...escaped.discard].map((c) => c.id)).toContain('jail1');

    // Skip
    const state2 = setup();
    const [q0, q1, q2] = state2.players;
    q0!.hand = [];
    q1!.inPlay = [card('jail', 'J', 'spades', 'jail2')];
    q1!.hand = [];
    q2!.hand = [];
    state2.deck = [
      card('missed', '2', 'spades', 'js'),
      card('beer', '8', 'hearts', 'q2d1'),
      card('beer', '9', 'hearts', 'q2d2'),
    ];
    const skipped = applyAction(state2, q0!.userId, { type: 'end_turn' }).state;
    expect(skipped.currentSeat).toBe(2);
    expect(skipped.turnStep).toBe('play');
    expect(skipped.players[1]!.hand).toHaveLength(0);
    expect(skipped.players[2]!.hand.map((c) => c.id)).toEqual(['q2d1', 'q2d2']);
    expect(skipped.players[1]!.inPlay).toHaveLength(0);
    expect([...skipped.deck, ...skipped.discard].map((c) => c.id)).toContain('jail2');
    void q2;
  });

  it('Dynamite checks before Jail, explodes on spade 2-9 for 3 damage without a killer', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [];
    p1!.inPlay = [card('dynamite', '2', 'hearts', 'dyn1'), card('jail', '4', 'hearts', 'jl1')];
    p1!.hp = 5;
    p1!.maxHp = 5;
    p1!.hand = [];
    state.deck = [
      card('missed', '5', 'spades', 'boom'),
      card('beer', '6', 'hearts', 'escape'),
      card('beer', '7', 'hearts', 'draw1'),
      card('beer', '8', 'hearts', 'draw2'),
      card('beer', '9', 'hearts', 'nextdraw'),
    ];
    const res = applyAction(state, p0!.userId, { type: 'end_turn' });
    const after = res.state;
    expect(after.currentSeat).toBe(1);
    expect(after.players[1]!.hp).toBe(2);
    expect(after.players[1]!.inPlay.some((c) => c.key === 'dynamite')).toBe(false);
    expect(after.players[1]!.inPlay.some((c) => c.key === 'jail')).toBe(false);
    const types = res.events.map((e) => e.type);
    expect(types.indexOf('dynamite_exploded')).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('dynamite_exploded')).toBeLessThan(types.indexOf('jail_escape'));
    expect(res.events.find((e) => e.type === 'damage')).toMatchObject({
      targetId: p1!.userId,
      amount: 3,
      sourcePlayerId: null,
      reason: 'dynamite',
    });
    expect(after.players[1]!.hand).toHaveLength(2);
    void p2;
  });

  it('Dynamite non-explosion passes to the left and turn continues', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [];
    p1!.inPlay = [card('dynamite', '2', 'hearts', 'dyn2')];
    p1!.hand = [];
    state.deck = [
      card('missed', '5', 'hearts', 'safe'),
      card('beer', '6', 'hearts', 'd1'),
      card('beer', '7', 'hearts', 'd2'),
    ];
    const res = applyAction(state, p0!.userId, { type: 'end_turn' });
    const after = res.state;
    expect(after.currentSeat).toBe(1);
    expect(after.turnStep).toBe('play');
    expect(after.players[1]!.inPlay.some((c) => c.key === 'dynamite')).toBe(false);
    expect(after.players[2]!.inPlay.some((c) => c.id === 'dyn2')).toBe(true);
    expect(after.players[1]!.hand.map((c) => c.id)).toEqual(['d1', 'd2']);
    expect(res.events.some((e) => e.type === 'dynamite_passed')).toBe(true);
    void p2;
  });

  it('Dynamite death has no killer, no reward draw, and advances to next player', () => {
    const state = setup();
    const [p0, p1, p2] = state.players;
    p0!.hand = [];
    p1!.inPlay = [card('dynamite', '2', 'hearts', 'dyn3')];
    p1!.hp = 3;
    p1!.maxHp = 5;
    p1!.hand = [];
    p0!.hand = [];
    p2!.hand = [];
    state.deck = [
      card('missed', '5', 'spades', 'boom2'),
      card('beer', '6', 'hearts', 'nd1'),
      card('beer', '7', 'hearts', 'nd2'),
    ];
    const res = applyAction(state, p0!.userId, { type: 'end_turn' });
    const after = res.state;
    expect(after.players[1]!.alive).toBe(false);
    expect(after.phase).toBe('playing');
    expect(after.currentSeat).toBe(2);
    expect(after.players[0]!.hand).toHaveLength(0);
    expect(after.players[2]!.hand).toHaveLength(2);
    expect(res.events.find((e) => e.type === 'player_eliminated')).toMatchObject({
      playerId: p1!.userId,
      killerId: null,
    });
    void p2;
  });
});
