import { describe, expect, it } from 'vitest';
import { GameError, advance, applyAction, createGame, forfeitPlayer, type GameEvent, type GameState } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

function three(): GameState {
  const state = createPlayState({ mode: 'ffa', playerCount: 3, chars: [['plain-0'], ['plain-1'], ['plain-2']] });
  state.players.forEach((player, seat) => { player.userId = `u${seat + 1}`; });
  resetTurn(state, 0);
  state.eventControllerSeat = 0;
  return state;
}

function expectError(fn: () => unknown, code: string): void {
  try {
    fn();
    expect.unreachable('expected GameError');
  } catch (error) {
    expect(error).toBeInstanceOf(GameError);
    expect((error as GameError).code).toBe(code);
  }
}

function pushTurn(state: GameState, seat = 0): GameEvent[] {
  const events: GameEvent[] = [];
  state.stack.push({ kind: 'start_turn', seat });
  advance(state, events);
  return events;
}

function forceDrawPhase(state: GameState, playerId = 'u1'): GameEvent[] {
  state.turnId += 1;
  state.turnStep = 'draw';
  state.pending = null;
  state.stack = [{ kind: 'draw_phase', playerId, turnId: state.turnId }];
  const events: GameEvent[] = [];
  advance(state, events);
  return events;
}

function wws(state: GameState, key: string): void {
  state.wwsActiveEvent = key;
  for (const player of state.players) player.eventShowdown = key === 'showdown';
}

function eventsByType(events: GameEvent[], type: string): GameEvent[] {
  return events.filter((event) => event.type === type);
}

describe('Event pack pile setup', () => {
  it('builds WWS as its own online pile with Wild West Show last and keeps High Noon/Fistful separate', () => {
    const players = Array.from({ length: 4 }, (_, i) => ({ userId: `u${i + 1}`, username: `p${i + 1}` }));
    const onlyWws = createGame({ mode: 'ffa', players, selectedPacks: ['basic', 'wws'], seed: 12 });
    expect(onlyWws.eventDeck).toEqual([]);
    expect(onlyWws.wwsDeck).toHaveLength(3);
    expect(onlyWws.wwsDeck[2]).toBe('wild-west-show');
    expect(new Set(onlyWws.wwsDeck)).toEqual(new Set(['darling-valentine', 'helena-zontero', 'wild-west-show']));

    const all = createGame({ mode: 'ffa', players, selectedPacks: ['basic', 'high-noon', 'fistful-of-cards', 'wws'], seed: 12 });
    expect(all.eventDeck).toHaveLength(14);
    expect(all.eventDeck[13]).toBe('high-noon');
    expect(all.eventDeck).not.toContain('showdown');
    expect(all.wwsDeck).toHaveLength(3);
    expect(all.wwsDeck).not.toContain('showdown');
    expect(all.wwsDeck).not.toContain('dorothy-rage');
    expect(all.wwsDeck[2]).toBe('wild-west-show');

    const none = createGame({ mode: 'ffa', players, selectedPacks: ['basic'], seed: 12 });
    expect(none.wwsDeck).toEqual([]);
    expect(none.eventDeck).toEqual([]);
  });
});

describe('Wild West Show pile rules', () => {
  it('reveals the WWS top card on Stagecoach/Wells Fargo and replaces the old event', () => {
    const state = three();
    state.wwsDeck = ['showdown', 'miss-susanna', 'wild-west-show'];
    state.players[0]!.hand = [card('stagecoach', '9', 'spades', 'sc1'), card('wells_fargo', '3', 'hearts', 'wf1')];
    state.players[0]!.inPlay = [card('scope', 'A', 'spades', 'scope-0')];
    state.players[1]!.inPlay = [card('scope', 'A', 'spades', 'scope-1')];

    const first = applyAction(state, 'u1', { type: 'play_card', cardId: 'sc1' });
    expect(first.state.wwsActiveEvent).toBe('showdown');
    expect(first.state.wwsDeck).toEqual(['miss-susanna', 'wild-west-show']);
    expect(first.state.players.every((player) => player.eventShowdown)).toBe(true);
    expect(eventsByType(first.events, 'wws_event_revealed')).toMatchObject([{ eventKey: 'showdown', playerId: 'u1' }]);

    const second = applyAction(first.state, 'u1', { type: 'play_card', cardId: 'wf1' });
    expect(second.state.wwsActiveEvent).toBe('miss-susanna');
    expect(second.state.players.every((player) => !player.eventShowdown)).toBe(true);
    expect(second.state.wwsDeck).toEqual(['wild-west-show']);
  });

  it('keeps Wild West Show once revealed and never replaces it', () => {
    const state = three();
    state.wwsDeck = ['wild-west-show'];
    state.activeEvent = null;
    state.players[0]!.hand = [card('stagecoach', '9', 'spades', 'sc-a'), card('wells_fargo', '3', 'hearts', 'wf-a')];

    const first = applyAction(state, 'u1', { type: 'play_card', cardId: 'sc-a' });
    expect(first.state.wwsActiveEvent).toBe('wild-west-show');
    expect(first.state.wwsDeck).toEqual([]);
    const second = applyAction(first.state, 'u1', { type: 'play_card', cardId: 'wf-a' });
    expect(second.state.wwsActiveEvent).toBe('wild-west-show');
    expect(eventsByType(second.events, 'wws_event_revealed')).toEqual([]);
  });

  it('does not reveal WWS cards for Conestoga or Lee Van Kliff copies, only real Stagecoach/Wells Fargo', () => {
    const state = three();
    state.wwsDeck = ['showdown', 'miss-susanna'];
    state.players[0]!.hand = [card('conestoga', '9', 'spades', 'c1')];
    state.players[0]!.inPlay = [card('conestoga', '9', 'spades', 'c0')];
    // A green Conestoga played from the table is not a Stagecoach copy; it must not touch the WWS pile.
    state.players[0]!.inPlay[0]!.placedTurnId = 0;
    state.turnId = 3;
    const res = applyAction(state, 'u1', { type: 'play_card', cardId: 'c0', targetId: 'u2', targetMode: 'hand' });
    expect(res.state.wwsDeck).toEqual(['showdown', 'miss-susanna']);
    expect(res.state.wwsActiveEvent).toBeNull();
  });
});

describe('Showdown (WWS)', () => {
  it('allows any hand card to be played as Bang! and every Bang! to be played as Missed!', () => {
    const state = three();
    wws(state, 'showdown');
    state.players[0]!.hand = [card('beer', '6', 'hearts', 'beer-bang'), card('stagecoach', '9', 'spades', 'sc-keep')];
    state.players[1]!.hand = [card('bang', '3', 'clubs', 'bang-dodge')];
    const hp = state.players[1]!.hp;

    const shot = applyAction(state, 'u1', { type: 'play_card', cardId: 'beer-bang', targetId: 'u2', asBang: true });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: 'u2', requiresMisses: 1 });
    expect(shot.state.players[0]!.hand.map((c) => c.id)).toEqual(['sc-keep']);
    expect(shot.state.players[0]!.bangUsedThisTurn).toBe(1);

    const dodged = applyAction(shot.state, 'u2', { type: 'bang_respond', choice: 'play_missed', cardId: 'bang-dodge' });
    expect(dodged.state.pending).toBeNull();
    expect(dodged.state.players[1]!.hp).toBe(hp);
    expect(dodged.state.discard.map((c) => c.id)).toContain('bang-dodge');
  });

  it('does not convert cards without Showdown and requires the asBang flag', () => {
    const state = three();
    state.players[0]!.hand = [card('beer', '6', 'hearts', 'beer-1')];
    state.players[0]!.hp = 3;
    expectError(() => applyAction(state, 'u1', { type: 'play_card', cardId: 'beer-1', targetId: 'u2', asBang: true }), 'CARD_UNPLAYABLE');
    const healed = applyAction(state, 'u1', { type: 'play_card', cardId: 'beer-1' });
    expect(healed.state.players[0]!.hp).toBe(4);
  });
});

describe('Sniper', () => {
  it('discards a second Bang! for a shot that needs 2 Missed! and counts as one Bang!', () => {
    const state = three();
    state.activeEvent = 'sniper';
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'b1'), card('bang', '3', 'clubs', 'b2'), card('beer', '6', 'hearts', 'beer-keep')];
    state.players[1]!.hand = [card('missed', '2', 'spades', 'm1'), card('missed', '3', 'spades', 'm2'), card('missed', '4', 'spades', 'm3')];
    const hp = state.players[1]!.hp;

    const shot = applyAction(state, 'u1', { type: 'play_card', cardId: 'b1', targetId: 'u2', sniper: true });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2, missesSoFar: 0 });
    expect(shot.state.players[0]!.hand.map((c) => c.id)).toEqual(['beer-keep']);
    expect(shot.state.players[0]!.bangUsedThisTurn).toBe(1);

    const firstDodge = applyAction(shot.state, 'u2', { type: 'bang_respond', choice: 'play_missed', cardId: 'm1' });
    expect(firstDodge.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2, missesSoFar: 1 });
    const secondDodge = applyAction(firstDodge.state, 'u2', { type: 'bang_respond', choice: 'play_missed', cardId: 'm2' });
    expect(secondDodge.state.pending).toBeNull();
    expect(secondDodge.state.players[1]!.hp).toBe(hp);

    const state2 = three();
    state2.activeEvent = 'sniper';
    state2.players[0]!.hand = [card('bang', '2', 'clubs', 'b1'), card('bang', '3', 'clubs', 'b2')];
    state2.players[1]!.hand = [card('missed', '2', 'spades', 'm1')];
    const shot2 = applyAction(state2, 'u1', { type: 'play_card', cardId: 'b1', targetId: 'u2', sniper: true });
    const dodge2 = applyAction(shot2.state, 'u2', { type: 'bang_respond', choice: 'play_missed', cardId: 'm1' });
    expect(dodge2.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2, missesSoFar: 1 });
    const pass = applyAction(dodge2.state, 'u2', { type: 'bang_respond', choice: 'pass' });
    expect(pass.state.players[1]!.hp).toBe(hp - 1);
  });

  it('makes Sniper optional and rejects it without a second Bang!', () => {
    const state = three();
    state.activeEvent = 'sniper';
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'b1'), card('bang', '3', 'clubs', 'b2')];
    const normal = applyAction(state, 'u1', { type: 'play_card', cardId: 'b1', targetId: 'u2' });
    expect(normal.state.pending).toMatchObject({ requiresMisses: 1 });
    expect(normal.state.players[0]!.hand.map((c) => c.id)).toEqual(['b2']);

    const lonely = three();
    lonely.activeEvent = 'sniper';
    lonely.players[0]!.hand = [card('bang', '2', 'clubs', 'only-bang')];
    expectError(() => applyAction(lonely, 'u1', { type: 'play_card', cardId: 'only-bang', targetId: 'u2', sniper: true }), 'CARD_UNPLAYABLE');
  });
});

describe('A Fistful of Cards (final)', () => {
  it('attacks the starting player once per card in hand and each Bang! is dodged normally', () => {
    const state = three();
    state.activeEvent = 'a-fistful-of-cards';
    state.activeEvent = 'a-fistful-of-cards';
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    state.players[0]!.hand = [card('missed', '2', 'spades', 'ff-m1'), card('missed', '3', 'spades', 'ff-m2')];
    const hp = state.players[0]!.hp;

    pushTurn(state, 0);
    expect(state.pending).toMatchObject({ kind: 'bang_respond', playerId: 'u1', fistfulRemaining: 2 });

    const dodge1 = applyAction(state, 'u1', { type: 'bang_respond', choice: 'play_missed', cardId: 'ff-m1' });
    expect(dodge1.state.pending).toMatchObject({ kind: 'bang_respond', playerId: 'u1', fistfulRemaining: 1 });
    const dodge2 = applyAction(dodge1.state, 'u1', { type: 'bang_respond', choice: 'play_missed', cardId: 'ff-m2' });
    expect(dodge2.state.pending).toBeNull();
    expect(dodge2.state.players[0]!.hp).toBe(hp);
  });

  it('deals 1 damage per un-dodged Bang! and stops when the target dies', () => {
    const state = three();
    state.activeEvent = 'a-fistful-of-cards';
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    state.players[0]!.hand = [card('beer', '6', 'hearts', 'hb1'), card('saloon', '7', 'hearts', 'hb2')];
    state.players[0]!.hp = 2;
    pushTurn(state, 0);
    const hit1 = applyAction(state, 'u1', { type: 'bang_respond', choice: 'pass' });
    expect(hit1.state.players[0]!.hp).toBe(1);
    expect(hit1.state.pending).toMatchObject({ kind: 'bang_respond', fistfulRemaining: 1 });
    const hit2 = applyAction(hit1.state, 'u1', { type: 'bang_respond', choice: 'pass' });
    // lethal save (Beer) must be resolved before the second shot continues
    expect(hit2.state.pending?.kind).toBe('lethal_save');
    const saved = applyAction(hit2.state, 'u1', { type: 'lethal_respond', choice: 'play_beer', cardId: 'hb1' });
    expect(saved.state.players[0]!.hp).toBe(1);
    expect(saved.state.pending).toBeNull();
  });
});

describe('Ranch, Hard Liquor and Peyote', () => {
  it('Ranch lets the player discard cards after phase 1 and draw the same number once', () => {
    const state = three();
    state.activeEvent = 'ranch';
    state.deck = [
      card('saloon', '5', 'hearts', 'deck-1'), card('beer', '6', 'hearts', 'deck-2'), card('missed', '7', 'spades', 'deck-3'),
      card('missed', '8', 'spades', 'deck-4'), card('missed', '9', 'spades', 'deck-5'), card('missed', '10', 'spades', 'deck-6'),
    ];
    state.players[0]!.hand = [];
    forceDrawPhase(state);
    expect(state.pending).toMatchObject({ kind: 'ranch_choice', playerId: 'u1' });
    expect(state.players[0]!.hand.map((c) => c.id)).toEqual(['deck-1', 'deck-2']);
    const chosen = state.players[0]!.hand[0]!.id;
    const after = applyAction(state, 'u1', { type: 'ranch_choice', cardIds: [chosen] });
    expect(after.state.players[0]!.hand.map((c) => c.id)).toEqual(['deck-2', 'deck-3']);
    expect(after.state.discard.map((c) => c.id)).toEqual([chosen]);
    expect(after.state.turnStep).toBe('play');
  });

  it('Hard Liquor can skip the draw phase to heal 1 or draw normally', () => {
    const heal = three();
    heal.activeEvent = 'hard-liquor';
    heal.players[0]!.hp = 2;
    heal.players[0]!.hand = [];
    forceDrawPhase(heal);
    expect(heal.pending).toMatchObject({ kind: 'hard_liquor' });
    const healed = applyAction(heal, 'u1', { type: 'hard_liquor_choice', choice: 'heal' });
    expect(healed.state.players[0]!.hp).toBe(3);
    expect(healed.state.players[0]!.hand).toEqual([]);
    expect(healed.state.turnStep).toBe('play');

    const draw = three();
    draw.activeEvent = 'hard-liquor';
    draw.players[0]!.hand = [];
    draw.deck = [card('saloon', '5', 'hearts', 'd-1'), card('beer', '6', 'hearts', 'd-2')];
    forceDrawPhase(draw);
    const drew = applyAction(draw, 'u1', { type: 'hard_liquor_choice', choice: 'draw' });
    expect(drew.state.players[0]!.hand.map((c) => c.id)).toEqual(['d-1', 'd-2']);
  });

  it('Peyote offers normal draw or repeated color guesses; a wrong guess ends phase 1 and discards the card', () => {
    const normal = three();
    normal.activeEvent = 'peyote';
    normal.players[0]!.hand = [];
    normal.deck = [card('saloon', '5', 'hearts', 'n-1'), card('beer', '6', 'hearts', 'n-2')];
    forceDrawPhase(normal);
    expect(normal.pending).toMatchObject({ kind: 'peyote_guess', allowDraw: true });
    const drew = applyAction(normal, 'u1', { type: 'peyote_guess', draw: true });
    expect(drew.state.players[0]!.hand.map((c) => c.id)).toEqual(['n-1', 'n-2']);
    expect(drew.state.pending).toBeNull();

    const state = three();
    state.activeEvent = 'peyote';
    state.players[0]!.hand = [];
    state.deck = [card('saloon', '5', 'hearts', 'p-heart'), card('beer', '6', 'spades', 'p-spade')];
    forceDrawPhase(state);
    const first = applyAction(state, 'u1', { type: 'peyote_guess', color: 'red' });
    expect(first.state.players[0]!.hand.map((c) => c.id)).toEqual(['p-heart']);
    expect(first.state.pending).toMatchObject({ kind: 'peyote_guess', playerId: 'u1' });
    expect(first.state.pending && 'allowDraw' in first.state.pending ? first.state.pending.allowDraw : false).toBe(false);
    const wrong = applyAction(first.state, 'u1', { type: 'peyote_guess', color: 'red' });
    expect(wrong.state.players[0]!.hand.map((c) => c.id)).toEqual(['p-heart']);
    expect([...wrong.state.discard, ...wrong.state.deck].map((c) => c.id)).toContain('p-spade');
    expect(wrong.state.turnStep).toBe('play');
  });
});

describe('Russian Roulette', () => {
  it('starts with the controller, forces a Missed!-equivalent from each player and stops at the first unable player for 2 damage', () => {
    const state = three();
    state.activeEvent = null;
    state.eventDeck = ['russian-roulette'];
    state.eventControllerTurns = 1;
    state.players[0]!.hand = [card('missed', '2', 'spades', 'r-m1')];
    state.players[1]!.hand = [card('beer', '6', 'hearts', 'r-beer')];
    state.players[2]!.hand = [card('missed', '3', 'spades', 'r-m2')];
    pushTurn(state, 0);
    expect(state.pending).toMatchObject({ kind: 'russian_roulette', playerId: 'u1' });
    expectError(() => applyAction(state, 'u1', { type: 'russian_roulette_choice', choice: 'take_damage' }), 'INVALID_ACTION');
    const p0 = applyAction(state, 'u1', { type: 'russian_roulette_choice', choice: 'play_missed', cardId: 'r-m1' });
    expect(p0.state.pending).toMatchObject({ kind: 'russian_roulette', playerId: 'u2' });
    const p1 = applyAction(p0.state, 'u2', { type: 'russian_roulette_choice', choice: 'take_damage' });
    expect(p1.state.pending).toBeNull();
    expect(p1.state.players[1]!.hp).toBe(state.players[1]!.hp - 2);
    expect(p1.state.players[2]!.hand.map((c) => c.id)).toEqual(['r-m2']);
  });

  it('accepts Dodge or similar Missed! cards and ends harmlessly if everyone discards', () => {
    const state = three();
    state.activeEvent = null;
    state.eventDeck = ['russian-roulette'];
    state.eventControllerTurns = 1;
    state.players[0]!.hand = [card('dodge', '2', 'spades', 'r-dodge')];
    state.players[1]!.hand = [card('missed', '2', 'spades', 'r-m')];
    state.players[2]!.hand = [card('chay_nguoc', '2', 'spades', 'r-cn')];
    const hps = state.players.map((p) => p.hp);
    pushTurn(state, 0);
    const a = applyAction(state, 'u1', { type: 'russian_roulette_choice', choice: 'play_missed', cardId: 'r-dodge' });
    const b = applyAction(a.state, 'u2', { type: 'russian_roulette_choice', choice: 'play_missed', cardId: 'r-m' });
    const c = applyAction(b.state, 'u3', { type: 'russian_roulette_choice', choice: 'play_missed', cardId: 'r-cn' });
    expect(c.state.pending).toBeNull();
    expect(c.state.players.map((p) => p.hp)).toEqual(hps);
  });
});

function sized(count: number, chars?: string[][], mode: 'ffa' | 'bang-classic' = 'ffa'): GameState {
  const state = createPlayState({
    mode,
    playerCount: count,
    chars: chars ?? Array.from({ length: count }, (_, seat) => [`plain-${seat}`]),
  });
  state.players.forEach((player, seat) => { player.userId = `u${seat + 1}`; });
  resetTurn(state, 0);
  state.eventControllerSeat = 0;
  for (const player of state.players) player.cardsPlayedThisTurn = 0;
  return state;
}

describe('Lasso, Ambush and Abandoned Mine', () => {
  it('Lasso disables weapons, scopes and green active cards in play', () => {
    const state = sized(4);
    state.activeEvent = 'lasso';
    state.players[0]!.inPlay = [card('winchester', '8', 'spades', 'winch'), card('scope', 'A', 'spades', 'scope-l')];
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'bang-l')];
    expectError(() => applyAction(state, 'u1', { type: 'play_card', cardId: 'bang-l', targetId: 'u3' }), 'OUT_OF_RANGE');

    const canteen = sized(3);
    canteen.activeEvent = 'lasso';
    canteen.turnId = 5;
    canteen.players[0]!.hp = 2;
    canteen.players[0]!.inPlay = [{ ...card('canteen', '2', 'hearts', 'canteen-l'), placedTurnId: 0 }];
    expectError(() => applyAction(canteen, 'u1', { type: 'play_card', cardId: 'canteen-l' }), 'CARD_UNPLAYABLE');

    const jail = sized(3);
    jail.activeEvent = 'lasso';
    jail.players[0]!.inPlay = [{ ...card('jail', 'J', 'spades', 'jail-l'), placedTurnId: 0 }];
    jail.deck = [card('missed', '2', 'hearts', 'heart-top'), ...Array.from({ length: 6 }, (_, i) => card('missed', '3', 'clubs', `rest-${i}`))];
    jail.eventDeck = [];
    jail.eventControllerTurns = 3;
    jail.stack = [{ kind: 'start_turn', seat: 0 }];
    advance(jail, []);
    // Without Lasso, the Heart would jail the player and skip their turn; with Lasso it does nothing.
    expect(jail.currentSeat).toBe(0);
    expect(jail.turnStep).toBe('play');
  });

  it('Lasso disables a Barrel reaction', () => {
    const state = sized(3);
    state.activeEvent = 'lasso';
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'bang-b')];
    state.players[1]!.inPlay = [card('barrel', 'Q', 'spades', 'barrel-l')];
    const shot = applyAction(state, 'u1', { type: 'play_card', cardId: 'bang-b', targetId: 'u2' });
    expectError(() => applyAction(shot.state, 'u2', { type: 'bang_respond', choice: 'use_barrel', cardId: 'barrel-l' }), 'NO_BARREL');
  });

  it('Ambush fixes distance at 1, ignores character distance abilities, but keeps in-play modifiers', () => {
    const state = sized(5, [['plain-0'], ['plain-1'], ['paul-regret'], ['plain-3'], ['plain-4']]);
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'bang-a')];
    expectError(() => applyAction(state, 'u1', { type: 'play_card', cardId: 'bang-a', targetId: 'u3' }), 'OUT_OF_RANGE');
    state.activeEvent = 'ambush';
    const shot = applyAction(state, 'u1', { type: 'play_card', cardId: 'bang-a', targetId: 'u3' });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: 'u3' });

    const cards = sized(5);
    cards.activeEvent = 'ambush';
    cards.players[0]!.inPlay = [card('scope', 'A', 'spades', 'scope-a')];
    cards.players[2]!.inPlay = [card('mustang', '8', 'hearts', 'mustang-a'), card('hideout', '7', 'hearts', 'hideout-a')];
    cards.players[0]!.hand = [card('bang', '2', 'clubs', 'bang-a2')];
    expectError(() => applyAction(cards, 'u1', { type: 'play_card', cardId: 'bang-a2', targetId: 'u3' }), 'OUT_OF_RANGE');
  });

  it('Abandoned Mine draws from the discard pile during phase 1 when the draw deck is empty', () => {
    const state = three();
    state.activeEvent = 'abandoned-mine';
    state.players[0]!.hand = [];
    state.deck = [];
    state.discard = [card('beer', '6', 'hearts', 'mine-d1'), card('saloon', '7', 'hearts', 'mine-d2')];
    forceDrawPhase(state);
    expect(state.players[0]!.hand.map((c) => c.id)).toEqual(['mine-d2', 'mine-d1']);
    expect(state.deck).toEqual([]);
    expect(state.discard).toEqual([]);

    const mixed = three();
    mixed.activeEvent = 'abandoned-mine';
    mixed.players[0]!.hand = [];
    mixed.deck = [card('saloon', '5', 'hearts', 'mine-deck-top')];
    mixed.discard = [card('beer', '6', 'hearts', 'mine-discard-top')];
    forceDrawPhase(mixed);
    expect(mixed.players[0]!.hand.map((c) => c.id)).toEqual(['mine-deck-top', 'mine-discard-top']);
  });

  it('Abandoned Mine puts the current player hand-limit discards face down on top of the draw deck', () => {
    const state = three();
    state.activeEvent = 'abandoned-mine';
    state.eventControllerTurns = 3;
    state.eventDeck = [];
    state.currentSeat = 0;
    state.turnStep = 'play';
    state.players[0]!.hp = 4;
    state.players[0]!.hand = [
      card('saloon', '2', 'hearts', 'x1'), card('saloon', '3', 'hearts', 'x2'), card('saloon', '4', 'hearts', 'x3'),
      card('saloon', '5', 'hearts', 'x4'), card('saloon', '6', 'hearts', 'x5'), card('saloon', '7', 'hearts', 'x6'),
    ];
    state.players[1]!.hand = [];
    state.players[2]!.hand = [];
    state.deck = Array.from({ length: 10 }, (_, i) => card('missed', '2', 'clubs', `deck-mine-${i}`));
    state.discard = [];
    const pending = applyAction(state, 'u1', { type: 'end_turn' });
    expect(pending.state.pending).toMatchObject({ kind: 'discard_excess', playerId: 'u1', count: 2 });
    const done = applyAction(pending.state, 'u1', { type: 'discard_cards', cardIds: ['x5', 'x6'] });
    // The two discarded cards sit on top of the draw deck, so the next player draws exactly them in phase 1.
    expect(done.state.players[1]!.hand.map((c) => c.id).sort()).toEqual(['x5', 'x6']);
    expect(done.state.discard.map((c) => c.id)).not.toContain('x5');
    expect(done.state.discard.map((c) => c.id)).not.toContain('x6');
  });
});

describe('Blood Brothers and Vendetta', () => {
  it('Blood Brothers is mandatory at turn start, can give life to any player including self, and skips a player on 1 life', () => {
    const state = three();
    state.activeEvent = 'blood-brothers';
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    state.players[0]!.hp = 4;
    state.players[1]!.hp = 2;
    state.players[2]!.hp = 4;
    pushTurn(state, 0);
    expect(state.pending).toMatchObject({ kind: 'blood_brothers', playerId: 'u1', targets: ['u1', 'u2', 'u3'] });
    const gave = applyAction(state, 'u1', { type: 'blood_brothers_choice', targetId: 'u2' });
    expect(gave.state.players[0]!.hp).toBe(3);
    expect(gave.state.players[1]!.hp).toBe(3);

    const self = three();
    self.activeEvent = 'blood-brothers';
    self.eventDeck = [];
    self.eventControllerTurns = 3;
    self.players[0]!.hp = 4;
    pushTurn(self, 0);
    const toSelf = applyAction(self, 'u1', { type: 'blood_brothers_choice', targetId: 'u1' });
    expect(toSelf.state.players[0]!.hp).toBe(4);

    const weak = three();
    weak.activeEvent = 'blood-brothers';
    weak.eventDeck = [];
    weak.eventControllerTurns = 3;
    weak.players[0]!.hp = 1;
    pushTurn(weak, 0);
    expect(weak.pending).toBeNull();
    expect(weak.players[0]!.hp).toBe(1);
  });

  it('Vendetta gives an extra turn on a Heart, skips the extra Draw!, and works after hand-limit discard', () => {
    const state = three();
    state.activeEvent = 'vendetta';
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    state.currentSeat = 0;
    state.turnStep = 'play';
    state.winner = null;
    state.players[0]!.hand = [card('saloon', '2', 'hearts', 'v1'), card('saloon', '3', 'hearts', 'v2'), card('saloon', '4', 'hearts', 'v3'), card('saloon', '5', 'hearts', 'v4'), card('saloon', '6', 'hearts', 'v5')];
    state.players[0]!.hp = 4;
    state.deck = [card('beer', '6', 'hearts', 'v-heart'), ...Array.from({ length: 12 }, (_, i) => card('missed', '2', 'clubs', `v-rest-${i}`))];
    // End turn -> discard excess first; Vendetta's Draw! must still happen after discarding.
    const pending = applyAction(state, 'u1', { type: 'end_turn' });
    expect(pending.state.pending).toMatchObject({ kind: 'discard_excess', count: 1 });
    const discarded = applyAction(pending.state, 'u1', { type: 'discard_cards', cardIds: ['v5'] });
    expect(discarded.state.currentSeat).toBe(0); // extra turn for the same player
    expect(discarded.state.players[0]!.hand.length).toBe(6); // 4 kept + normal draw 2 for the extra turn
    expect(discarded.state.deck.map((c) => c.id)).not.toContain('v-heart');
  });
});

describe('Darling Valentine, Sacagaway and Miss Susanna', () => {
  it('Darling Valentine discards the hand, redraws the same number, then draws normally', () => {
    const state = three();
    wws(state, 'darling-valentine');
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    state.players[0]!.hand = [card('beer', '2', 'hearts', 'old1'), card('saloon', '3', 'hearts', 'old2')];
    state.deck = [
      card('missed', '4', 'clubs', 'new1'), card('missed', '5', 'clubs', 'new2'), card('missed', '6', 'clubs', 'new3'),
      card('missed', '7', 'clubs', 'new4'), card('missed', '8', 'clubs', 'new5'), card('missed', '9', 'clubs', 'new6'),
      card('missed', '10', 'clubs', 'new7'), card('missed', 'J', 'clubs', 'new8'),
    ];
    pushTurn(state, 0);
    expect(state.players[0]!.hand.map((c) => c.id)).toEqual(['new1', 'new2', 'new3', 'new4']);
    expect(state.discard.map((c) => c.id)).toEqual(expect.arrayContaining(['old1', 'old2']));
  });

  it('Sacagaway reveals the remaining hand whenever a card is played, excluding the played card', () => {
    const state = three();
    wws(state, 'sacagaway');
    state.players[0]!.hand = [card('saloon', '5', 'hearts', 'sac-saloon'), card('beer', '6', 'hearts', 'sac-beer')];
    const res = applyAction(state, 'u1', { type: 'play_card', cardId: 'sac-saloon' });
    const reveals = eventsByType(res.events, 'hand_revealed');
    expect(reveals).toHaveLength(1);
    expect((reveals[0]!.cards as { id: string }[]).map((c) => c.id)).toEqual(['sac-beer']);
  });

  it('Miss Susanna charges 1 life at end of turn when fewer than 3 cards were played', () => {
    const two = three();
    wws(two, 'miss-susanna');
    two.players[0]!.hand = [card('beer', '2', 'hearts', 'ms1'), card('beer', '3', 'hearts', 'ms2'), card('beer', '4', 'hearts', 'ms3')];
    two.players[0]!.hp = two.players[0]!.maxHp;
    two.players[0]!.cardsPlayedThisTurn = 0;
    let current = applyAction(two, 'u1', { type: 'play_card', cardId: 'ms1' }).state;
    current = applyAction(current, 'u1', { type: 'play_card', cardId: 'ms2' }).state;
    expect(current.players[0]!.cardsPlayedThisTurn).toBe(2);
    const ended = applyAction(current, 'u1', { type: 'end_turn' });
    expect(ended.state.players[0]!.hp).toBe(two.players[0]!.maxHp - 1);

    const ok = three();
    wws(ok, 'miss-susanna');
    ok.players[0]!.hand = [card('beer', '2', 'hearts', 'ok1'), card('beer', '3', 'hearts', 'ok2'), card('beer', '4', 'hearts', 'ok3')];
    ok.players[0]!.hp = ok.players[0]!.maxHp;
    ok.players[0]!.cardsPlayedThisTurn = 0;
    let okCur = applyAction(ok, 'u1', { type: 'play_card', cardId: 'ok1' }).state;
    okCur = applyAction(okCur, 'u1', { type: 'play_card', cardId: 'ok2' }).state;
    okCur = applyAction(okCur, 'u1', { type: 'play_card', cardId: 'ok3' }).state;
    expect(okCur.players[0]!.cardsPlayedThisTurn).toBe(3);
    const okEnded = applyAction(okCur, 'u1', { type: 'end_turn' });
    expect(okEnded.state.players[0]!.hp).toBe(ok.players[0]!.maxHp);
  });

  it('Miss Susanna counts cards played before the event was revealed during the same turn', () => {
    const state = three();
    state.wwsActiveEvent = null;
    state.wwsDeck = ['miss-susanna'];
    state.players[0]!.hand = [card('stagecoach', '9', 'spades', 'ms-sc'), card('beer', '6', 'hearts', 'ms-beer')];
    state.players[0]!.hp = state.players[0]!.maxHp;
    state.players[0]!.cardsPlayedThisTurn = 0;
    state.deck = Array.from({ length: 12 }, (_, i) => card('missed', '2', 'clubs', `ms-deck-${i}`));
    const first = applyAction(state, 'u1', { type: 'play_card', cardId: 'ms-sc' });
    expect(first.state.wwsActiveEvent).toBe('miss-susanna');
    expect(first.state.players[0]!.cardsPlayedThisTurn).toBe(1);
    const second = applyAction(first.state, 'u1', { type: 'play_card', cardId: 'ms-beer' });
    expect(second.state.players[0]!.cardsPlayedThisTurn).toBe(2);
    const ended = applyAction(second.state, 'u1', { type: 'end_turn' });
    expect(ended.state.players[0]!.hp).toBe(state.players[0]!.maxHp - 1);
  });
});

describe('Camposanto (Bone Orchard)', () => {
  it('does not revive a forfeited player when Bone Orchard advances through their seat', () => {
    const state = three();
    wws(state, 'bone-orchard');
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    const forfeited = forfeitPlayer(state, 'u2').state;
    forfeited.currentSeat = 0;
    forfeited.stack = [{ kind: 'start_turn', fromSeat: 0 }];
    advance(forfeited, []);
    expect(forfeited.players[1]).toMatchObject({ alive: false, hp: 0, leftTable: true });
    expect(forfeited.currentSeat).toBe(2);
  });

  it('does not ghost a forfeited player when Ghost Town advances through their seat', () => {
    const state = three();
    wws(state, 'ghost-town');
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    const forfeited = forfeitPlayer(state, 'u2').state;
    forfeited.currentSeat = 0;
    forfeited.stack = [{ kind: 'start_turn', fromSeat: 0 }];
    const events: GameEvent[] = [];
    advance(forfeited, events);
    expect(forfeited.players[1]).toMatchObject({ alive: false, hp: 0, leftTable: true, ghost: false });
    expect(eventsByType(events, 'ghost_entered')).toHaveLength(0);
    expect(forfeited.currentSeat).toBe(2);
  });
  it('revives a dead player at the start of their turn and includes dead players in turn order while active', () => {
    const state = three();
    wws(state, 'bone-orchard');
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    const victim = state.players[1]!;
    victim.alive = false;
    victim.hp = 0;
    victim.maxHp = 4;
    victim.hand = [];
    state.players[2]!.alive = false;
    state.players[2]!.hp = 0;
    state.players[0]!.hp = 4;
    state.deck = Array.from({ length: 12 }, (_, i) => card('missed', '2', 'clubs', `bo-deck-${i}`));
    state.currentSeat = 0;
    state.turnStep = 'play';
    state.stack = [{ kind: 'start_turn', fromSeat: 0 }];
    advance(state, []);
    expect(victim.alive).toBe(true);
    expect(victim.hp).toBe(1);
    expect(victim.maxHp).toBe(4);
    expect(state.currentSeat).toBe(1);
    expect(state.players[2]!.alive).toBe(false);
    expect(state.turnStep).toBe('play');
    expect(victim.hand.length).toBe(2);
  });

  it('revives indefinitely while active; removed event skips dead players; revived players stay alive afterward', () => {
    const state = three();
    wws(state, 'bone-orchard');
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    const victim = state.players[1]!;
    victim.alive = false;
    victim.hp = 0;
    state.currentSeat = 0;
    state.turnStep = 'play';
    state.stack = [{ kind: 'start_turn', fromSeat: 0 }];
    advance(state, []);
    expect(victim.alive).toBe(true);
    state.wwsActiveEvent = null;
    victim.hp = 0;
    victim.alive = false;
    state.currentSeat = 0;
    state.turnStep = 'play';
    state.stack = [{ kind: 'start_turn', fromSeat: 0 }];
    advance(state, []);
    expect(victim.alive).toBe(false);
    expect(state.currentSeat).toBe(2);
  });

  it('randomly redistributes eliminated players roles among the returned players only', () => {
    const state = sized(5, undefined, 'bang-classic');
    wws(state, 'bone-orchard');
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    const sheriff = state.players.find((player) => player.role === 'sheriff')!;
    const others = state.players.filter((player) => player !== sheriff);
    const dead = [others[0]!, others[1]!];
    const aliveNonSheriff = others.slice(2);
    for (const player of dead) { player.alive = false; player.hp = 0; player.maxHp = 4; }
    for (const player of aliveNonSheriff) { player.alive = true; player.hp = 4; }
    sheriff.hp = 4;
    const originalAliveRoles = aliveNonSheriff.map((p) => p.role).sort();
    const originalDeadRoles = dead.map((p) => p.role).sort();
    const startSeat = dead[0]!.seat;
    const prevSeat = (startSeat - 1 + state.players.length) % state.players.length;
    const fromSeat = state.players[prevSeat]!.alive ? prevSeat : sheriff.seat;
    state.currentSeat = fromSeat;
    state.turnStep = 'play';
    state.stack = [{ kind: 'start_turn', fromSeat }];
    advance(state, []);
    // The first dead player reached in order returns, keeping the role multiset of dead/alive groups intact.
    const returned = dead.find((p) => p.alive);
    expect(returned).toBeTruthy();
    expect(sheriff.role).toBe('sheriff');
    expect(dead.map((p) => p.role).sort()).toEqual(originalDeadRoles);
    expect(aliveNonSheriff.map((p) => p.role).sort()).toEqual(originalAliveRoles);
  });
});

describe('Helena Zontero and Dorothy Rage', () => {
  it('Helena Zontero draws! on reveal; red suits reshuffle active roles except Sheriff, black suits do nothing', () => {
    const make = (topSuit: 'hearts' | 'spades') => {
      const state = sized(5, undefined, 'bang-classic');
      state.wwsDeck = ['helena-zontero'];
      const actor = state.players.find((player) => player.role !== 'sheriff')!;
      actor.hand = [card('stagecoach', '9', 'spades', 'hel-sc')];
      actor.alive = true;
      resetTurn(state, actor.seat);
      state.eventControllerTurns = 3;
      state.eventDeck = [];
      const dead = state.players.find((player) => player.role !== 'sheriff' && player !== actor)!;
      dead.alive = false; dead.hp = 0; dead.maxHp = 4;
      state.deck = [card('saloon', '5', topSuit, 'hel-draw'), ...Array.from({ length: 10 }, (_, i) => card('missed', '2', 'clubs', `hel-rest-${i}`))];
      const beforeAlive = state.players.filter((p) => p.alive && p.role !== 'sheriff').map((p) => p.role).sort();
      const beforeDead = state.players.filter((p) => !p.alive).map((p) => p.role).sort();
      return { state, actor, dead, beforeAlive, beforeDead };
    };

    const hearts = make('hearts');
    const result = applyAction(hearts.state, hearts.actor.userId, { type: 'play_card', cardId: 'hel-sc' });
    expect(result.state.wwsActiveEvent).toBe('helena-zontero');
    expect([...result.state.discard, ...result.state.deck].map((c) => c.id)).toContain('hel-draw');
    expect(result.state.players.filter((p) => p.alive && p.role !== 'sheriff').map((p) => p.role).sort()).toEqual(hearts.beforeAlive);
    expect(result.state.players.filter((p) => !p.alive).map((p) => p.role).sort()).toEqual(hearts.beforeDead);
    expect(eventsByType(result.events, 'ability_triggered').some((e) => e.ability === 'helena-zontero')).toBe(true);

    const spades = make('spades');
    const spadeResult = applyAction(spades.state, spades.actor.userId, { type: 'play_card', cardId: 'hel-sc' });
    expect(spadeResult.state.players.filter((p) => p.alive && p.role !== 'sheriff').map((p) => p.role).sort()).toEqual(spades.beforeAlive);
    expect(spadeResult.state.players.filter((p) => !p.alive).map((p) => p.role).sort()).toEqual(spades.beforeDead);
  });

  it('Dorothy Rage forces a called card to be played, reveals the hand when the called card is absent, and uses the forced players range', () => {
    const state = sized(4);
    wws(state, 'dorothy-rage');
    state.players[0]!.hp = 3;
    state.players[1]!.hp = 2;
    state.players[2]!.hp = 2;
    state.players[1]!.hand = [card('saloon', '5', 'hearts', 'd-saloon'), card('bang', '2', 'clubs', 'd-bang')];
    const played = applyAction(state, 'u1', { type: 'dorothy_rage', targetPlayerId: 'u2', cardKey: 'saloon' });
    expect(played.state.players[1]!.hand.map((c) => c.id)).toEqual(['d-bang']);
    expect(played.state.players[1]!.hp).toBe(3);
    expect(played.state.players[2]!.hp).toBe(3);
    expect(played.state.players[0]!.hp).toBe(4);
    expect(played.state.discard.map((c) => c.id)).toContain('d-saloon');
    expect(eventsByType(played.events, 'card_played').some((e) => e.playerId === 'u2' && (e.card as { id: string }).id === 'd-saloon')).toBe(true);

    const missing = applyAction(played.state, 'u1', { type: 'dorothy_rage', targetPlayerId: 'u2', cardKey: 'duel' });
    const reveal = eventsByType(missing.events, 'hand_revealed');
    expect(reveal).toHaveLength(1);
    expect((reveal[0]!.cards as { id: string }[]).map((c) => c.id)).toEqual(['d-bang']);
    expect(missing.state.players[1]!.hand.map((c) => c.id)).toEqual(['d-bang']);

    // The forced player's own range is used: u2 -> u4 is distance 2, so an out-of-range forced Bang! is rejected.
    expectError(() => applyAction(played.state, 'u1', { type: 'dorothy_rage', targetPlayerId: 'u2', cardKey: 'bang', targetId: 'u4' }), 'OUT_OF_RANGE');
    const near = applyAction(played.state, 'u1', { type: 'dorothy_rage', targetPlayerId: 'u2', cardKey: 'bang', targetId: 'u3' });
    expect(near.state.pending).toMatchObject({ kind: 'bang_respond', playerId: 'u3', sourcePlayerId: 'u2' });
    expect(near.state.players[1]!.hand).toEqual([]);
  });

  it('Dorothy Rage requires the event and a legal other-player target', () => {
    const state = three();
    state.players[1]!.hand = [card('saloon', '5', 'hearts', 'd-saloon')];
    expectError(() => applyAction(state, 'u1', { type: 'dorothy_rage', targetPlayerId: 'u2', cardKey: 'saloon' }), 'INVALID_ACTION');
    wws(state, 'dorothy-rage');
    expectError(() => applyAction(state, 'u1', { type: 'dorothy_rage', targetPlayerId: 'u1', cardKey: 'saloon' }), 'INVALID_TARGET');
  });
});

describe('Wild West Show victory condition', () => {
  it('still rewards the Sheriff with three cards for eliminating an Outlaw', () => {
    const state = sized(5, undefined, 'bang-classic');
    wws(state, 'wild-west-show');
    const sheriff = state.players.find((player) => player.role === 'sheriff')!;
    const outlaw = state.players.find((player) => player.role === 'outlaw')!;
    sheriff.hand = [];
    outlaw.hp = 1;
    state.deck = Array.from({ length: 5 }, (_, i) => card('missed', '2', 'clubs', `wws-kill-${i}`));
    state.stack = [{ kind: 'damage', targetId: outlaw.userId, amount: 1, sourcePlayerId: sheriff.userId, reason: 'bang' }];
    advance(state, []);
    expect(sheriff.hand).toHaveLength(3);
    expect(outlaw.alive).toBe(false);
  });
  it('continues while two players remain even if the Sheriff side would normally have won, and ends when one remains', () => {
    const state = sized(5, undefined, 'bang-classic');
    wws(state, 'wild-west-show');
    state.eventDeck = [];
    state.eventControllerTurns = 3;
    const byRole = (role: string) => state.players.find((player) => player.role === role)!;
    const sheriff = byRole('sheriff');
    const deputy = byRole('deputy');
    const renegade = byRole('renegade');
    const outlaws = state.players.filter((player) => player.role === 'outlaw');
    state.stack = [
      { kind: 'damage', targetId: outlaws[0]!.userId, amount: 99, sourcePlayerId: sheriff.userId, reason: 'test' },
      { kind: 'damage', targetId: outlaws[1]!.userId, amount: 99, sourcePlayerId: sheriff.userId, reason: 'test' },
      { kind: 'damage', targetId: renegade.userId, amount: 99, sourcePlayerId: sheriff.userId, reason: 'test' },
    ];
    advance(state, []);
    expect(state.phase).toBe('playing');
    expect(state.winner).toBeNull();
    expect(state.players.filter((p) => p.alive).map((p) => p.userId).sort()).toEqual([sheriff.userId, deputy.userId].sort());

    state.stack = [{ kind: 'damage', targetId: deputy.userId, amount: 99, sourcePlayerId: sheriff.userId, reason: 'test' }];
    advance(state, []);
    expect(state.phase).toBe('finished');
    expect(state.winner).toMatchObject({ winnerUserIds: [sheriff.userId], winningSide: 'ffa' });
  });
});

describe('Law of the West and Dead Man', () => {
  it('Law of the West reveals the second drawn card and forces it to be played if legal', () => {
    const state = three();
    state.activeEvent = 'law-of-the-west';
    state.players[0]!.hand = [];
    state.deck = [
      card('saloon', '5', 'hearts', 'lw-1'), card('beer', '6', 'hearts', 'lw-2'),
      card('missed', '7', 'spades', 'lw-x1'), card('missed', '8', 'spades', 'lw-x2'),
    ];
    const events = forceDrawPhase(state);
    expect(state.players[0]!.hand.map((c) => c.id)).toEqual(['lw-1', 'lw-2']);
    expect(state.lawOfTheWestCardId).toBe('lw-2');
    expect(state.turnStep).toBe('play');
    const revealed = eventsByType(events, 'card_revealed').filter((e) => e.reason === 'law-of-the-west');
    expect(revealed).toHaveLength(1);
    expect((revealed[0]!.card as { id: string }).id).toBe('lw-2');
    expectError(() => applyAction(state, 'u1', { type: 'end_turn' }), 'MUST_PLAY_CARD');
    const played = applyAction(state, 'u1', { type: 'play_card', cardId: 'lw-2' });
    expect(played.state.lawOfTheWestCardId).toBeNull();
    const ended = applyAction(played.state, 'u1', { type: 'end_turn' });
    expect(ended.state.currentSeat).not.toBe(0);
  });

  it('Law of the West lets the turn end when the revealed second card cannot be played', () => {
    const state = three();
    state.activeEvent = 'law-of-the-west';
    state.players[0]!.hand = [];
    state.deck = [
      card('saloon', '5', 'hearts', 'lw2-1'), card('missed', '6', 'clubs', 'lw2-2'),
      card('missed', '7', 'clubs', 'lw2-x1'), card('missed', '8', 'clubs', 'lw2-x2'),
    ];
    forceDrawPhase(state);
    expect(state.lawOfTheWestCardId).toBe('lw2-2');
    expect(() => applyAction(state, 'u1', { type: 'end_turn' })).not.toThrow();
  });

  it('Dead Man returns the first eliminated player with 2 life and 2 cards, only once', () => {
    const state = three();
    state.activeEvent = 'dead-man';
    state.deadManUsed = false;
    const victim = state.players[1]!;
    victim.hand = [];
    victim.hp = 1;
    state.deck = [
      card('saloon', '5', 'hearts', 'dm-1'), card('scope', '6', 'hearts', 'dm-2'),
      card('missed', '7', 'clubs', 'dm-x1'), card('missed', '8', 'clubs', 'dm-x2'),
      card('missed', '9', 'clubs', 'dm-x3'), card('missed', '10', 'clubs', 'dm-x4'),
    ];
    state.stack = [{ kind: 'damage', targetId: 'u2', amount: 99, sourcePlayerId: 'u1', reason: 'test' }];
    advance(state, []);
    expect(victim.alive).toBe(true);
    expect(victim.hp).toBe(2);
    expect(victim.hand.map((c) => c.id)).toEqual(['dm-1', 'dm-2']);
    expect(state.deadManUsed).toBe(true);

    victim.hp = 1;
    state.stack = [{ kind: 'damage', targetId: 'u2', amount: 99, sourcePlayerId: 'u1', reason: 'test' }];
    advance(state, []);
    expect(victim.alive).toBe(false);
    expect(victim.hp).toBe(0);
  });
});

describe('Ricochet', () => {
  it('discards a Bang! to attack an in-play card at any distance; the owner can save it with a Missed!', () => {
    const state = sized(4);
    state.activeEvent = 'ricochet';
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'ric-bang'), card('bang', '3', 'clubs', 'ric-normal')];
    state.players[1]!.inPlay = [card('scope', 'A', 'spades', 'ric-scope')];
    state.players[1]!.hand = [card('missed', '4', 'spades', 'ric-miss')];
    const attack = applyAction(state, 'u1', { type: 'ricochet_attack', cardId: 'ric-bang', targetPlayerId: 'u2', targetCardId: 'ric-scope' });
    expect(attack.state.players[0]!.bangUsedThisTurn).toBe(0);
    expect(attack.state.players[1]!.hp).toBe(state.players[1]!.hp);
    expect(attack.state.players[0]!.hand.map((c) => c.id)).toEqual(['ric-normal']);
    expect(attack.state.discard.map((c) => c.id)).toContain('ric-bang');
    expect(attack.state.pending).toMatchObject({ kind: 'bang_respond', playerId: 'u2', requiresMisses: 1, ricochetCardId: 'ric-scope', ricochetOwnerId: 'u2' });
    const saved = applyAction(attack.state, 'u2', { type: 'bang_respond', choice: 'play_missed', cardId: 'ric-miss' });
    expect(saved.state.players[1]!.inPlay.map((c) => c.id)).toEqual(['ric-scope']);
    expect(saved.state.pending).toBeNull();
    // Ricochet discards rather than plays the Bang!, so a normal Bang! is still allowed and unaffected by range limits.
    const normal = applyAction(saved.state, 'u1', { type: 'play_card', cardId: 'ric-normal', targetId: 'u2' });
    expect(normal.state.pending).toMatchObject({ kind: 'bang_respond', playerId: 'u2' });
    expect(normal.state.pending && 'ricochetCardId' in normal.state.pending ? normal.state.pending.ricochetCardId : undefined).toBeUndefined();
  });

  it('discards the targeted card when its owner cannot or does not play a Missed!', () => {
    const state = sized(4);
    state.activeEvent = 'ricochet';
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'ric-bang2')];
    state.players[2]!.inPlay = [card('winchester', '8', 'spades', 'ric-winch')];
    const attack = applyAction(state, 'u1', { type: 'ricochet_attack', cardId: 'ric-bang2', targetPlayerId: 'u3', targetCardId: 'ric-winch' });
    const passed = applyAction(attack.state, 'u3', { type: 'bang_respond', choice: 'pass' });
    expect(passed.state.players[2]!.inPlay).toEqual([]);
    expect(passed.state.players[2]!.hp).toBe(state.players[2]!.hp);
    expect(passed.state.discard.map((c) => c.id)).toContain('ric-winch');
    expect(passed.state.currentSeat).toBe(0);
    expect(passed.state.turnStep).toBe('play');
  });

  it('requires the event, a Bang! card and an in-play target and rejects non-Bang cards', () => {
    const state = three();
    state.players[0]!.hand = [card('bang', '2', 'clubs', 'ric-b'), card('beer', '6', 'hearts', 'ric-beer')];
    state.players[1]!.inPlay = [card('scope', 'A', 'spades', 'ric-s')];
    expectError(() => applyAction(state, 'u1', { type: 'ricochet_attack', cardId: 'ric-b', targetPlayerId: 'u2', targetCardId: 'ric-s' }), 'INVALID_ACTION');
    state.activeEvent = 'ricochet';
    expectError(() => applyAction(state, 'u1', { type: 'ricochet_attack', cardId: 'ric-beer', targetPlayerId: 'u2', targetCardId: 'ric-s' }), 'CARD_UNPLAYABLE');
    expectError(() => applyAction(state, 'u1', { type: 'ricochet_attack', cardId: 'ric-b', targetPlayerId: 'u2', targetCardId: 'missing' }), 'INVALID_TARGET');
  });
});
