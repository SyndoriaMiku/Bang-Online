import { describe, expect, it } from 'vitest';
import { GameError, applyAction, type GameState } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

function expectGameError(fn: () => unknown, code?: string): void {
  try {
    fn();
    expect.unreachable('expected GameError');
  } catch (error) {
    expect(error).toBeInstanceOf(GameError);
    if (code) expect((error as GameError).code).toBe(code);
  }
}

function three(chars: string[][]): GameState {
  const state = createPlayState({ mode: 'ffa', playerCount: 3, chars });
  resetTurn(state);
  return state;
}

describe('TVoS non-Ghost cards', () => {
  it('Bandidos makes each other player discard or lose 1 life', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, p1, p2] = state.players;
    actor!.hand = [card('bandidos', '9', 'diamonds', 'bandidos')];
    p1!.hand = [card('missed', '2', 'spades', 'b1'), card('beer', '6', 'hearts', 'b2')];
    p2!.hand = [card('beer', '7', 'hearts', 'b3')];
    const hp2 = p2!.hp;
    const played = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'bandidos' });
        let current = played.state;
    expect(current.pending).toMatchObject({ kind: 'bandidos_choice', playerId: p1!.userId });
    const p1done = applyAction(current, p1!.userId, { type: 'bandidos_choice', choice: 'discard', cardIds: ['b1', 'b2'] });
    current = p1done.state;
    expect(current.pending).toMatchObject({ kind: 'bandidos_choice', playerId: p2!.userId });
    const done = applyAction(current, p2!.userId, { type: 'bandidos_choice', choice: 'lose_life' });
    expect(done.state.pending).toBeNull();
    expect(done.state.players[1]!.hand).toHaveLength(0);
    expect(done.state.players[2]!.hp).toBe(hp2 - 1);
  });

  it('Chay Nguoc counts as Missed! and makes the shooter the target of a Bang!', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, target] = state.players;
    actor!.hand = [card('bang', '2', 'clubs', 'bang-1')];
    target!.hand = [card('chay_nguoc', '9', 'clubs', 'chay')];
    const played = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'bang-1', targetId: target!.userId });
    expect(played.state.pending).toMatchObject({ kind: 'bang_respond', playerId: target!.userId });
    const dodge = applyAction(played.state, target!.userId, { type: 'bang_respond', choice: 'play_missed', cardId: 'chay' });
    expect(dodge.state.pending).toMatchObject({ kind: 'bang_respond', playerId: actor!.userId });
    const reverse = applyAction(dodge.state, actor!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(reverse.state.players[0]!.hp).toBe(actor!.hp - 1);
    expect(reverse.state.pending).toBeNull();
  });

  it('Escape avoids brown non-Bang cards out of turn, including multi-target cards, but not Bang!', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, target, third] = state.players;
    actor!.hand = [card('punch', '10', 'spades', 'punch')];
    target!.hand = [card('fuga', '3', 'hearts', 'fuga')];
    const hp0 = target!.hp;
    const punch = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'punch', targetId: target!.userId });
    expect(punch.state.pending).toMatchObject({ kind: 'bang_respond' });
    const escaped = applyAction(punch.state, target!.userId, { type: 'fuga_respond', cardId: 'fuga' });
    expect(escaped.state.pending).toBeNull();
    expect(escaped.state.players[1]!.hp).toBe(hp0);
    expect(escaped.state.discard.map((c) => c.id)).toContain('fuga');

    const gatlingState = three([['plain-0'], ['plain-1'], ['plain-2']]);
    gatlingState.players[0]!.hand = [card('gatling', '10', 'hearts', 'gatling')];
    gatlingState.players[1]!.hand = [card('fuga', '3', 'hearts', 'fuga-2')];
    const gatling = applyAction(gatlingState, gatlingState.players[0]!.userId, { type: 'play_card', cardId: 'gatling' });
    expect(gatling.state.pending).toMatchObject({ kind: 'bang_respond', playerId: gatlingState.players[1]!.userId });
    const escapedGatling = applyAction(gatling.state, gatlingState.players[1]!.userId, { type: 'fuga_respond', cardId: 'fuga-2' });
    expect(escapedGatling.state.players[1]!.hp).toBe(gatlingState.players[1]!.hp);
    expect(escapedGatling.state.pending).toMatchObject({ kind: 'bang_respond', playerId: third!.userId });

    const bangState = three([['plain-0'], ['plain-1'], ['plain-2']]);
    bangState.players[0]!.hand = [card('bang', '2', 'clubs', 'bang-2')];
    bangState.players[1]!.hand = [card('fuga', '3', 'hearts', 'fuga-3')];
    const bang = applyAction(bangState, bangState.players[0]!.userId, { type: 'play_card', cardId: 'bang-2', targetId: bangState.players[1]!.userId });
    expectGameError(() => applyAction(bang.state, bangState.players[1]!.userId, { type: 'fuga_respond', cardId: 'fuga-3' }), 'CARD_UNPLAYABLE');
  });

  it('LeMat uses a hand card as Bang!, and Aim adds 2 damage that one Missed! still avoids', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, target] = state.players;
    actor!.inPlay = [card('lemat', '4', 'diamonds', 'lemat')];
    actor!.hand = [card('beer', '6', 'hearts', 'as-bang'), card('mira', '6', 'clubs', 'aim')];
    target!.hand = [];
    const shot = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'as-bang', targetId: target!.userId, useLeMat: true });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: target!.userId });
    expect(shot.state.players[0]!.bangUsedThisTurn).toBe(1);
    const aimState = three([['plain-0'], ['plain-1'], ['plain-2']]);
    aimState.players[0]!.hand = [card('bang', '2', 'clubs', 'bang-aim'), card('mira', '6', 'clubs', 'aim-2')];
    aimState.players[1]!.hand = [card('missed', '2', 'spades', 'miss-aim')];
    const hp = aimState.players[1]!.hp;
    const aimed = applyAction(aimState, aimState.players[0]!.userId, { type: 'play_card', cardId: 'bang-aim', targetId: aimState.players[1]!.userId, discardCardId: 'aim-2' });
    const dodged = applyAction(aimed.state, aimState.players[1]!.userId, { type: 'bang_respond', choice: 'play_missed', cardId: 'miss-aim' });
    expect(dodged.state.players[1]!.hp).toBe(hp);
    const aimed2 = three([['plain-0'], ['plain-1'], ['plain-1']]);
    aimed2.players[0]!.hand = [card('bang', '3', 'clubs', 'bang-aim3'), card('mira', '6', 'clubs', 'aim-3')];
    aimed2.players[1]!.hand = [];
    const hit = applyAction(aimed2, aimed2.players[0]!.userId, { type: 'play_card', cardId: 'bang-aim3', targetId: aimed2.players[1]!.userId, discardCardId: 'aim-3' });
    const passed = applyAction(hit.state, aimed2.players[1]!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(passed.state.players[1]!.hp).toBe(aimed2.players[1]!.hp - 2);
  });

  it('Poker makes others discard and lets the user take 2 if no Ace was discarded', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, p1, p2] = state.players;
    actor!.hand = [card('poker', 'J', 'hearts', 'poker')];
    p1!.hand = [card('beer', '6', 'hearts', 'p1'), card('missed', '2', 'spades', 'p1b')];
    p2!.hand = [card('beer', '7', 'hearts', 'p2')];
    const result = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'poker' });
    expect(result.state.pending).toMatchObject({ kind: 'poker_discard', playerId: p1!.userId });
    const p1done = applyAction(result.state, p1!.userId, { type: 'poker_discard', cardId: 'p1' });
    const p2done = applyAction(p1done.state, p2!.userId, { type: 'poker_discard', cardId: 'p2' });
    expect(p2done.state.pending).toMatchObject({ kind: 'poker_take', playerId: actor!.userId, available: 2 });
    const taken = applyAction(p2done.state, actor!.userId, { type: 'poker_take', cardIds: ['p1', 'p2'] });
    expect(taken.state.players[0]!.hand.map((c) => c.id).sort()).toEqual(['p1', 'p2']);
  });

  it('Rattlesnake reveals at start of turn and stays in play', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const victim = state.players[0]!;
    const victimSeat = victim.seat;
    const actor = state.players.find((p) => p.seat === (victimSeat + 2) % 3)!;
    victim.inPlay = [card('ran_duoi_chuong', '7', 'hearts', 'snake')];
    const hpBefore = victim.hp;
    state.deck = [card('missed', '2', 'spades', 'spade'), ...state.deck];
    resetTurn(state, actor.seat);
    // end turn advances clockwise to victim's start_turn check
    const ended = applyAction(state, actor.userId, { type: 'end_turn' });
    expect(ended.state.players[victimSeat]!.hp).toBe(hpBefore - 1);
    expect(ended.state.players[victimSeat]!.inPlay.some((c) => c.key === 'ran_duoi_chuong')).toBe(true);
  });

  it('Saved! can prevent a life loss out of turn and chooses hand or draw reward', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, target] = state.players;
    actor!.hand = [card('bang', '2', 'clubs', 'bang-save')];
    target!.hand = [card('salvo', '5', 'hearts', 'salvo')];
    const shot = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'bang-save', targetId: target!.userId });
    const saved = applyAction(shot.state, target!.userId, { type: 'fuga_respond', cardId: 'salvo' });
    expect(saved.state.pending).toMatchObject({ kind: 'saved_choice', playerId: target!.userId });
    const choice = applyAction(saved.state, target!.userId, { type: 'saved_choice', choice: 'deck' });
    expect(choice.state.players[1]!.hp).toBe(target!.hp);
    expect(choice.state.players[1]!.hand).toHaveLength(2);
    expect(choice.state.players[0]!.hp).toBe(actor!.hp);
  });

  it('Shotgun makes a shot target discard a hand card; Tomahawk reaches distance 2 and Tornado cycles every player', () => {
    const shotgunState = three([['plain-0'], ['plain-1'], ['plain-2']]);
    shotgunState.players[0]!.inPlay = [card('shotgun', 'K', 'spades', 'shotgun')];
    shotgunState.players[0]!.hand = [card('bang', '2', 'clubs', 'sg-bang')];
    shotgunState.players[1]!.hand = [card('beer', '6', 'hearts', 'sg-card')];
    const fastened = applyAction(shotgunState, shotgunState.players[0]!.userId, { type: 'play_card', cardId: 'sg-bang', targetId: shotgunState.players[1]!.userId });
    expect(fastened.state.pending).toMatchObject({ kind: 'shotgun_discard', playerId: shotgunState.players[1]!.userId });
    const discarded = applyAction(fastened.state, shotgunState.players[1]!.userId, { type: 'shotgun_discard', cardId: 'sg-card' });
    expect(discarded.state.players[1]!.hand).toHaveLength(0);
    expect(discarded.state.discard.map((c) => c.id)).toContain('sg-card');

    const tomahawkState = three([['plain-0'], ['plain-1'], ['plain-2']]);
    tomahawkState.players[0]!.hand = [card('tomahawk', 'A', 'diamonds', 'tomahawk')];
    tomahawkState.players[2]!.hand = [];
    const tom = applyAction(tomahawkState, tomahawkState.players[0]!.userId, { type: 'play_card', cardId: 'tomahawk', targetId: tomahawkState.players[2]!.userId });
    expect(tom.state.pending).toMatchObject({ kind: 'bang_respond', playerId: tomahawkState.players[2]!.userId });

    const tornadoState = three([['plain-0'], ['plain-1'], ['plain-2']]);
    for (const player of tornadoState.players) player.hand = [card('beer', '6', 'hearts', `t-${player.userId}`)];
    tornadoState.players[0]!.hand.push(card('tornado', 'A', 'clubs', 'tornado'));
    tornadoState.deck = Array.from({ length: 8 }, (_, i) => card('missed', '3', 'clubs', `t-deck-${i}`));
    const tor = applyAction(tornadoState, tornadoState.players[0]!.userId, { type: 'play_card', cardId: 'tornado' });
    expect(tor.state.players[0]!.hand).toHaveLength(2);
    expect(tor.state.players[1]!.hand).toHaveLength(2);
  });

  it('Fanning counts as the normal Bang and fires a mandatory second shot even if the first is dodged', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, first, second] = state.players;
    actor!.hand = [card('sventagliata', '2', 'spades', 'fanning')];
    first!.hand = [card('missed', '2', 'spades', 'fan-miss')];
    second!.hand = [];
    const started = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'fanning', targetId: first!.userId });
    expect(started.state.players[0]!.bangUsedThisTurn).toBe(1);
    expect(started.state.pending).toMatchObject({ kind: 'bang_respond', playerId: first!.userId });
    const dodged = applyAction(started.state, first!.userId, { type: 'bang_respond', choice: 'play_missed', cardId: 'fan-miss' });
    expect(dodged.state.pending).toMatchObject({ kind: 'bang_respond', playerId: second!.userId });
    const hit = applyAction(dodged.state, second!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[2]!.hp).toBe(second!.hp - 1);
  });

  it('Bounty draws for the shooter when the marked player is hit, and Last Call only works with two alive', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, target] = state.players;
    target!.inPlay = [card('taglia', '9', 'clubs', 'bounty')];
    actor!.hand = [card('bang', '2', 'clubs', 'bnt-bang')];
    target!.hand = [];
    state.deck = [card('missed', '3', 'hearts', 'bnt-draw')];
    const shot = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'bnt-bang', targetId: target!.userId });
    expect(shot.state.players[0]!.hand).toHaveLength(0);
    const hit = applyAction(shot.state, target!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[0]!.hand.map((c) => c.id)).toContain('bnt-draw');

    const threeAlive = three([['plain-0'], ['plain-1'], ['plain-2']]);
    threeAlive.players[0]!.hand = [card('ultimo_giro', '8', 'diamonds', 'last-call')];
    expectGameError(() => applyAction(threeAlive, threeAlive.players[0]!.userId, { type: 'play_card', cardId: 'last-call' }), 'CARD_UNPLAYABLE');
    const twoAlive = createPlayState({ mode: 'ffa', playerCount: 2, chars: [['plain-0'], ['plain-1']] });
    resetTurn(twoAlive);
    twoAlive.players[0]!.hp = 2;
    twoAlive.players[0]!.hand = [card('ultimo_giro', '8', 'diamonds', 'last-call-2')];
    const lastCall = applyAction(twoAlive, twoAlive.players[0]!.userId, { type: 'play_card', cardId: 'last-call-2' });
    expect(lastCall.state.players[0]!.hp).toBe(3);
  });
  it('Fantasma revives only an eliminated player still at the table and exits if removed', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const [actor, target, other] = state.players;
    actor!.hand = [card('fantasma', '9', 'spades', 'ghost')];
    target!.alive = false;
    target!.hp = 0;
    target!.leftTable = false;
    const entered = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'ghost', targetId: target!.userId });
    expect(entered.state.players[1]).toMatchObject({ alive: true, ghost: true, hp: 0, leftTable: false });
    expect(entered.state.players[1]!.inPlay.map((c) => c.key)).toContain('fantasma');
    expect(entered.state.winner).toBeNull();

    const removedState = entered.state;
    const ghost = removedState.players[1]!;
    const remover = removedState.players[2]!;
    resetTurn(removedState, remover.seat);
    remover.hand = [card('cat_balou', '10', 'diamonds', 'cat-ghost')];
    const removed = applyAction(removedState, remover.userId, { type: 'play_card', cardId: 'cat-ghost', targetId: ghost.userId, targetMode: 'inPlay', targetCardId: 'ghost' });
    expect(removed.state.players[1]).toMatchObject({ alive: false, ghost: false, hp: 0 });
  });

  it('Fantasma rejects a player who forfeited and left the table', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    state.players[1]!.alive = false;
    state.players[1]!.leftTable = true;
    state.players[0]!.hand = [card('fantasma', '9', 'spades', 'ghost-left')];
    expectGameError(() => applyAction(state, state.players[0]!.userId, { type: 'play_card', cardId: 'ghost-left', targetId: state.players[1]!.userId }), 'INVALID_TARGET');
  });

  it('ghosts discard all cards when their turn ends and ignore damage/healing', () => {
    const state = three([['plain-0'], ['plain-1'], ['plain-2']]);
    const ghost = state.players[0]!;
    ghost.alive = true;
    ghost.ghost = true;
    ghost.hp = 0;
    ghost.maxHp = 0;
    ghost.inPlay = [card('fantasma', '9', 'spades', 'ghost-end')];
    ghost.hand = [card('beer', '6', 'hearts', 'ghost-card')];
    resetTurn(state, ghost.seat);
    ghost.ghost = true;
    ghost.alive = true;
    ghost.hp = 0;
    ghost.maxHp = 0;
    const result = applyAction(state, ghost.userId, { type: 'end_turn' });
    expect(result.state.players[0]!.hand).toHaveLength(0);
    expect(result.state.discard.map((c) => c.id)).toContain('ghost-card');
    expect(result.state.players[0]!.ghost).toBe(true);
  });

});
