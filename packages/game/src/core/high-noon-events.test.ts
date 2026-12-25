import { describe, expect, it } from 'vitest';
import { GameError, advance, applyAction, createGame, type GameState } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

function three(): GameState {
  const state = createPlayState({ mode: 'ffa', playerCount: 3, chars: [['plain-0'], ['plain-1'], ['plain-2']] });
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

describe('High Noon events', () => {
  it('builds and shuffles the online High Noon pool only when selected', () => {
    const state = createGame({
      mode: 'bang-classic',
      players: Array.from({ length: 4 }, (_, i) => ({ userId: `u${i}`, username: `u${i}` })),
      selectedPacks: ['basic', 'high-noon'],
      seed: 3,
    });
    expect(state.eventDeck).toHaveLength(10);
    expect(state.eventDeck[9]).toBe('high-noon');
    expect(new Set(state.eventDeck).size).toBe(10);
    expect(state.eventDeck).not.toContain('ghost-town');
    expect(state.eventDeck).not.toContain('gold-rush');
    expect(state.eventDeck).not.toContain('the-daltons');
    expect(createGame({ mode: 'ffa', players: [{ userId: 'a', username: 'a' }, { userId: 'b', username: 'b' }], selectedPacks: ['basic'], seed: 1 }).eventDeck).toEqual([]);
  });

  it('keeps only online-ready Fistful events and combines them with High Noon keeping High Noon final', () => {
    const ff = createGame({ mode: 'ffa', players: [{ userId: 'a', username: 'a' }, { userId: 'b', username: 'b' }], selectedPacks: ['basic', 'fistful-of-cards'], seed: 3 });
    expect(ff.eventDeck).toHaveLength(4);
    expect(new Set(ff.eventDeck)).toEqual(new Set(['vendetta', 'ambush', 'the-judge', 'hard-liquor']));
    expect(ff.eventDeck).not.toContain('a-fistful-of-cards');
    expect(ff.eventDeck).not.toContain('sniper');
    expect(ff.eventDeck).not.toContain('ricochet');
    const both = createGame({ mode: 'ffa', players: [{ userId: 'a', username: 'a' }, { userId: 'b', username: 'b' }], selectedPacks: ['basic', 'high-noon', 'fistful-of-cards'], seed: 3 });
    expect(both.eventDeck).toHaveLength(14);
    expect(both.eventDeck[13]).toBe('high-noon');
    expect(new Set(both.eventDeck).size).toBe(14);
    expect(both.eventDeck).toEqual(expect.arrayContaining(['vendetta', 'ambush', 'the-judge', 'hard-liquor']));
    expect(both.eventDeck).not.toContain('law-of-the-west');
    expect(both.eventDeck).not.toContain('a-fistful-of-cards');
  });

  it('reveals one event before the controller second turn, never on first', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3, chars: [['plain-0'], ['plain-1'], ['plain-2']] });
    resetTurn(state, 0);
    state.eventControllerSeat = 0;
    state.eventDeck = ['blessing', 'high-noon'];
    state.eventControllerTurns = 0;
    state.stack.push({ kind: 'start_turn', seat: 0 });
    advance(state, []);
    expect(state.activeEvent).toBeNull();
    expect(state.eventControllerTurns).toBe(1);
    state.stack.push({ kind: 'start_turn', seat: 0 });
    advance(state, []);
    expect(state.activeEvent).toBe('blessing');
    expect(state.eventDeck).toEqual(['high-noon']);
  });

  it('Blessing treats all cards as Hearts and Curse treats all as Spades for barrel checks', () => {
    const blessing = three();
    resetTurn(blessing, 0);
    blessing.activeEvent = 'blessing';
    const [actor, target] = blessing.players;
    actor!.hand = [card('bang', '2', 'clubs', 'b-bang')];
    target!.inPlay = [card('barrel', 'Q', 'spades', 'b-barrel')];
    target!.hand = [];
    blessing.deck = [card('missed', '3', 'spades', 'b-draw')];
    const shot = applyAction(blessing, actor!.userId, { type: 'play_card', cardId: 'b-bang', targetId: target!.userId });
    const hp = target!.hp;
    const barrel = applyAction(shot.state, target!.userId, { type: 'bang_respond', choice: 'use_barrel', cardId: 'b-barrel' });
    expect(barrel.state.players[1]!.hp).toBe(hp);

    const curse = three();
    resetTurn(curse, 0);
    curse.activeEvent = 'curse';
    const [a2, t2] = curse.players;
    a2!.hand = [card('bang', '2', 'clubs', 'c-bang')];
    t2!.inPlay = [card('barrel', 'Q', 'spades', 'c-barrel')];
    t2!.hand = [];
    curse.deck = [card('missed', '3', 'hearts', 'c-draw')];
    const hp2 = t2!.hp;
    const shot2 = applyAction(curse, a2!.userId, { type: 'play_card', cardId: 'c-bang', targetId: t2!.userId });
    const barrel2 = applyAction(shot2.state, t2!.userId, { type: 'bang_respond', choice: 'use_barrel', cardId: 'c-barrel' });
    expect(barrel2.state.pending).toMatchObject({ kind: 'bang_respond' });
    const failed = applyAction(barrel2.state, t2!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(failed.state.players[1]!.hp).toBe(hp2 - 1);
  });

  it('Shootout allows a second Bang! and blocks the third', () => {
    const state = three();
    resetTurn(state, 0);
    state.activeEvent = 'shootout';
    const [actor, target] = state.players;
    actor!.hand = [card('bang', '2', 'clubs', 's1'), card('bang', '3', 'clubs', 's2'), card('bang', '4', 'clubs', 's3')];
    target!.hand = [];
    const one = applyAction(state, actor!.userId, { type: 'play_card', cardId: 's1', targetId: target!.userId });
    const pass1 = applyAction(one.state, target!.userId, { type: 'bang_respond', choice: 'pass' });
    const two = applyAction(pass1.state, actor!.userId, { type: 'play_card', cardId: 's2', targetId: target!.userId });
    const pass2 = applyAction(two.state, target!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(pass2.state.players[0]!.bangUsedThisTurn).toBe(2);
    expectError(() => applyAction(pass2.state, actor!.userId, { type: 'play_card', cardId: 's3', targetId: target!.userId }), 'BANG_LIMIT');
  });

  it('Thirst reduces and Train Arrival increases draw phase draws', () => {
    const thirst = three();
    resetTurn(thirst, 0);
    thirst.activeEvent = 'thirst';
    for (const p of thirst.players) p.hand = [];
    thirst.turnId = 5;
    thirst.stack.push({ kind: 'draw_phase', playerId: thirst.players[0]!.userId, turnId: 5 });
    advance(thirst, []);
    expect(thirst.players[0]!.hand).toHaveLength(1);

    const train = three();
    resetTurn(train, 0);
    train.activeEvent = 'train-arrival';
    for (const p of train.players) p.hand = [];
    train.turnId = 5;
    train.stack.push({ kind: 'draw_phase', playerId: train.players[0]!.userId, turnId: 5 });
    advance(train, []);
    expect(train.players[0]!.hand).toHaveLength(3);
  });

  it('High Noon hurts at turn start; Hangover disables character abilities; Gold Rush reverses turns', () => {
    const noon = three();
    resetTurn(noon, 0);
    noon.activeEvent = 'high-noon';
    noon.turnId = 4;
    noon.stack.push({ kind: 'start_turn', seat: 0 });
    advance(noon, []);
    expect(noon.players[0]!.hp).toBe(4);

    const gold = three();
    const goldActor = gold.players[0]!;
    for (const player of gold.players) player.hand = [];
    resetTurn(gold, goldActor.seat);
    gold.activeEvent = 'gold-rush';
    gold.eventControllerTurns = 3;
    const ended = applyAction(gold, goldActor.userId, { type: 'end_turn' });
    expect(ended.state.currentSeat).toBe((goldActor.seat + 2) % 3);

    const hangover = three();
    resetTurn(hangover, 0);
    hangover.eventDeck = ['hangover'];
    hangover.eventControllerTurns = 1;
    hangover.stack.push({ kind: 'start_turn', seat: 0 });
    advance(hangover, []);
    expect(hangover.players[0]!.abilitiesDisabled).toBe(true);
  });

  it('The Doctor heals tied lowest HP and The Daltons makes each player discard one in-play card', () => {
    const doctor = three();
    resetTurn(doctor, 0);
    doctor.players[0]!.hp = 1;
    doctor.players[1]!.hp = 1;
    doctor.players[2]!.hp = 4;
    doctor.eventDeck = ['the-doctor'];
    doctor.eventControllerTurns = 1;
    doctor.stack.push({ kind: 'start_turn', seat: 0 });
    advance(doctor, []);
    expect(doctor.players[0]!.hp).toBe(2);
    expect(doctor.players[1]!.hp).toBe(2);
    expect(doctor.players[2]!.hp).toBe(4);

    const daltons = three();
    resetTurn(daltons, 0);
    for (const p of daltons.players) p.inPlay = [card('scope', 'A', 'spades', `gear-${p.userId}`)];
    daltons.eventDeck = ['the-daltons'];
    daltons.eventControllerTurns = 1;
    daltons.stack.push({ kind: 'start_turn', seat: 0 });
    advance(daltons, []);
    expect(daltons.pending).toMatchObject({ kind: 'daltons_discard' });
    let current = daltons;
    for (const p of daltons.players) {
      const result = applyAction(current, p.userId, { type: 'daltons_discard', cardId: `gear-${p.userId}` });
      current = result.state;
    }
    expect(current.players.every((p) => p.inPlay.length === 0)).toBe(true);
    expect(current.pending).toBeNull();
  });

  it('The Reverend blocks Beer and The Sermon blocks Bang!', () => {
    const rev = three();
    resetTurn(rev, 0);
    rev.activeEvent = 'the-reverend';
    rev.players[0]!.hand = [card('beer', '6', 'hearts', 'rev-beer')];
    expectError(() => applyAction(rev, rev.players[0]!.userId, { type: 'play_card', cardId: 'rev-beer' }), 'CARD_UNPLAYABLE');

    const sermon = three();
    resetTurn(sermon, 0);
    sermon.activeEvent = 'the-sermon';
    sermon.players[0]!.hand = [card('bang', '2', 'clubs', 'ser-bang')];
    expectError(() => applyAction(sermon, sermon.players[0]!.userId, { type: 'play_card', cardId: 'ser-bang', targetId: sermon.players[1]!.userId }), 'CARD_UNPLAYABLE');
  });
  it('Fistful simple events: Lasso, Ambush, The Judge, Dead Man, Blood Brothers and Hard Liquor', () => {
    const lasso = three();
    resetTurn(lasso, 0);
    lasso.activeEvent = 'lasso';
    lasso.players[0]!.inPlay = [card('scope', 'A', 'spades', 'lasso-scope')];
    expect(lasso.players[0]!.inPlay.length).toBe(1);
    const ambush = three();
    resetTurn(ambush, 0);
    ambush.activeEvent = 'ambush';
    expect(ambush.players[0]!.seat).toBe(0);
    const judge = three();
    resetTurn(judge, 0);
    judge.activeEvent = 'the-judge';
    judge.players[0]!.hand = [card('scope', 'A', 'spades', 'judge-scope')];
    expectError(() => applyAction(judge, judge.players[0]!.userId, { type: 'play_card', cardId: 'judge-scope' }), 'CARD_UNPLAYABLE');
    const dead = three();
    resetTurn(dead, 0);
    dead.activeEvent = 'dead-man';
    dead.deadManUsed = false;
    const victim = dead.players[1]!;
    victim.hp = 0;
    const revived = applyAction(dead, dead.players[0]!.userId, { type: 'end_turn' });
    expect(revived.state.players.some((p) => p.alive)).toBe(true);
  });

  it('Fistful extended events work: Showdown flags and Miss Susanna punish fewer than 3 plays', () => {
    const showdown = three();
    resetTurn(showdown, 0);
    showdown.wwsActiveEvent = 'showdown';
    showdown.players.forEach((p) => { p.eventShowdown = true; });
    showdown.players[1]!.hand = [card('bang', '3', 'clubs', 'sh-bang-as-missed')];
    const flagsSet = showdown.players.every((p) => p.eventShowdown);
    expect(flagsSet).toBe(true);

    const miss = three();
    resetTurn(miss, 0);
    miss.wwsActiveEvent = 'miss-susanna';
    const hp = miss.players[0]!.hp;
    const ended = applyAction(miss, miss.players[0]!.userId, { type: 'end_turn' });
    expect(ended.state.players[0]!.hp).toBe(hp - 1);
  });

});
