import { describe, expect, it } from 'vitest';
import { GameError, applyAction, advance, type GameEvent } from '../index';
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

function turbo2(chars0: [string, string], chars1: [string, string] = ['plain-1', 'plain-1b']) {
  const state = createPlayState({
    mode: 'ffa-turbo',
    playerCount: 2,
    chars: [chars0, chars1],
  });
  resetTurn(state);
  return state;
}

function turbo3(chars0: [string, string]) {
  const state = createPlayState({
    mode: 'ffa-turbo',
    playerCount: 3,
    chars: [chars0, ['plain-1', 'plain-1b'], ['plain-2', 'plain-2b']],
  });
  resetTurn(state);
  return state;
}

describe('FFA Turbo same-player character pairs', () => {
  it('Bart Cassidy + El Gringo: taking damage both draws and steals from the attacker', () => {
    const state = turbo2(['bart-cassidy', 'el-gringo']);
    resetTurn(state, 1);
    const [p0, p1] = state.players;
    p0!.hp = 4;
    p0!.hand = [];
    p1!.hand = [card('bang', '2', 'clubs', 'be-shot'), card('beer', '6', 'hearts', 'be-loot')];
    state.deck = [card('beer', '7', 'hearts', 'bart-draw')];
    const shot = applyAction(state, p1!.userId, {
      type: 'play_card',
      cardId: 'be-shot',
      targetId: p0!.userId,
    });
    const hit = applyAction(shot.state, p0!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[0]!.hp).toBe(3);
    expect(hit.state.players[0]!.hand.map((item) => item.id)).toEqual(['bart-draw', 'be-loot']);
    expect(hit.state.players[1]!.hand).toHaveLength(0);
  });

  it('Bart Cassidy + Chuck Wengam: losing 1 life to Chuck triggers Bart too', () => {
    const state = turbo2(['bart-cassidy', 'chuck-wengam']);
    const p0 = state.players[0]!;
    p0.hp = 4;
    p0.hand = [];
    state.deck = [
      card('missed', '2', 'spades', 'bc-1'),
      card('missed', '3', 'spades', 'bc-2'),
      card('missed', '4', 'spades', 'bc-3'),
    ];
    const result = applyAction(state, p0.userId, {
      type: 'character_ability',
      ability: 'chuck-wengam',
    });
    expect(result.state.players[0]!.hp).toBe(3);
    expect(result.state.players[0]!.hand.map((item) => item.id)).toEqual(['bc-1', 'bc-2', 'bc-3']);
  });

  it('Slab the Killer + Willy the Kid: each of multiple Bang! cards still needs 2 Missed!', () => {
    const state = turbo2(['slab-the-killer', 'willy-the-kid']);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'sw-1'), card('bang', '3', 'clubs', 'sw-2')];
    p1!.hand = [
      card('missed', '2', 'spades', 'sw-m1'),
      card('missed', '3', 'spades', 'sw-m2'),
      card('missed', '4', 'spades', 'sw-m3'),
      card('missed', '5', 'spades', 'sw-m4'),
    ];
    const first = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'sw-1',
      targetId: p1!.userId,
    });
    expect(first.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2 });
    const m1 = applyAction(first.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'sw-m1',
    });
    const m2 = applyAction(m1.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'sw-m2',
    });
    const second = applyAction(m2.state, p0!.userId, {
      type: 'play_card',
      cardId: 'sw-2',
      targetId: p1!.userId,
    });
    expect(second.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2 });
  });

  it('Slab the Killer + Doc Holiday: Doc Holiday effect is not a named Bang! card', () => {
    const state = turbo2(['slab-the-killer', 'doc-holiday']);
    const [p0, p1] = state.players;
    p0!.hand = [
      card('beer', '6', 'hearts', 'sd-1'),
      card('missed', '2', 'spades', 'sd-2'),
    ];
    p1!.hand = [];
    const result = applyAction(state, p0!.userId, {
      type: 'character_ability',
      ability: 'doc-holiday',
      cardIds: ['sd-1', 'sd-2'],
      targetId: p1!.userId,
    });
    expect(result.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 1 });
  });

  it('Greg Digger + Herb Hunter: another elimination heals 2, draws 2, and keeps FFA reward', () => {
    const state = turbo3(['greg-digger', 'herb-hunter']);
    const [p0, , p2] = state.players;
    p0!.hp = 2;
    p0!.maxHp = 5;
    p0!.hand = [card('bang', '2', 'clubs', 'gh-shot')];
    p2!.hp = 1;
    p2!.hand = [];
    state.deck = Array.from({ length: 8 }, (_, i) =>
      card('missed', '3', 'spades', `gh-draw-${i}`),
    );
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'gh-shot',
      targetId: p2!.userId,
    });
    const dead = applyAction(shot.state, p2!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(dead.state.players[2]!.alive).toBe(false);
    expect(dead.state.players[0]!.hp).toBe(4);
    expect(dead.state.players[0]!.hand).toHaveLength(5);
  });

  it('Vulture Sam + Herb Hunter: takes the victim cards, draws reward + 2, and clears placedTurnId', () => {
    const state = turbo3(['vulture-sam', 'herb-hunter']);
    const [p0, , p2] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'vh-shot')];
    p2!.hp = 1;
    p2!.hand = [card('missed', '2', 'spades', 'vh-hand')];
    p2!.inPlay = [
      { ...card('scope', 'A', 'spades', 'vh-gear'), placedTurnId: 2 },
    ];
    state.deck = Array.from({ length: 8 }, (_, i) =>
      card('missed', '3', 'spades', `vh-draw-${i}`),
    );
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'vh-shot',
      targetId: p2!.userId,
    });
    const dead = applyAction(shot.state, p2!.userId, { type: 'bang_respond', choice: 'pass' });
    const ids = dead.state.players[0]!.hand.map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(['vh-hand', 'vh-gear']));
    expect(dead.state.players[0]!.hand).toHaveLength(7);
    expect(dead.state.players[0]!.hand.find((item) => item.id === 'vh-gear')?.placedTurnId).toBeUndefined();
    expect(dead.state.players[2]!.inPlay).toHaveLength(0);
  });

  it('Suzy Lafayette + Molly Stark: out-of-turn Missed! triggers both draw abilities', () => {
    const state = turbo2(['suzy-lafayette', 'molly-stark']);
    resetTurn(state, 1);
    const [p0, p1] = state.players;
    p1!.hand = [card('bang', '2', 'clubs', 'sm-shot')];
    p0!.hand = [card('missed', '2', 'spades', 'sm-missed')];
    state.deck = [
      card('missed', '3', 'spades', 'sm-suzy'),
      card('missed', '4', 'spades', 'sm-molly'),
    ];
    const shot = applyAction(state, p1!.userId, {
      type: 'play_card',
      cardId: 'sm-shot',
      targetId: p0!.userId,
    });
    const responded = applyAction(shot.state, p0!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'sm-missed',
    });
    expect(responded.state.players[0]!.hand.map((item) => item.id)).toEqual([
      'sm-suzy',
      'sm-molly',
    ]);
    expect(responded.state.pending).toBeNull();
  });

  it('Suzy Lafayette + Molly Stark: both defer Duel draws until the Duel ends', () => {
    const state = turbo2(['suzy-lafayette', 'molly-stark']);
    resetTurn(state, 1);
    const [p0, p1] = state.players;
    p1!.hand = [card('duel', 'Q', 'diamonds', 'smd-duel'), card('bang', '2', 'clubs', 'smd-p1')];
    p0!.hand = [card('bang', '3', 'clubs', 'smd-b1'), card('bang', '4', 'clubs', 'smd-b2')];
    state.deck = [
      card('missed', '5', 'spades', 'smd-suzy'),
      card('missed', '6', 'spades', 'smd-molly-1'),
      card('missed', '7', 'spades', 'smd-molly-2'),
    ];
    const started = applyAction(state, p1!.userId, {
      type: 'play_card',
      cardId: 'smd-duel',
      targetId: p0!.userId,
    });
    const a1 = applyAction(started.state, p0!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'smd-b1',
    });
    const a2 = applyAction(a1.state, p1!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'smd-p1',
    });
    const a3 = applyAction(a2.state, p0!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'smd-b2',
    });
    expect(a3.state.players[0]!.hand).toHaveLength(0);
    const ended = applyAction(a3.state, p1!.userId, {
      type: 'duel_choice',
      choice: 'take_damage',
    });
    expect(ended.state.players[0]!.hand.map((item) => item.id)).toEqual([
      'smd-suzy',
      'smd-molly-1',
      'smd-molly-2',
    ]);
  });

  it('Molly Stark + Tequila Joe: out-of-turn lethal Beer draws 1 and heals 2', () => {
    const state = turbo3(['molly-stark', 'tequila-joe']);
    resetTurn(state, 1);
    const [p0, p1] = state.players;
    p0!.hp = 1;
    p0!.maxHp = 5;
    p0!.hand = [card('beer', '6', 'hearts', 'mt-beer')];
    p1!.hand = [card('bang', '2', 'clubs', 'mt-shot')];
    state.deck = [card('missed', '2', 'spades', 'mt-draw')];
    const shot = applyAction(state, p1!.userId, {
      type: 'play_card',
      cardId: 'mt-shot',
      targetId: p0!.userId,
    });
    const down = applyAction(shot.state, p0!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(down.state.pending).toMatchObject({ kind: 'lethal_save' });
    const saved = applyAction(down.state, p0!.userId, {
      type: 'lethal_respond',
      choice: 'play_beer',
      cardId: 'mt-beer',
    });
    expect(saved.state.players[0]!.alive).toBe(true);
    expect(saved.state.players[0]!.hp).toBe(2);
    expect(saved.state.players[0]!.hand.map((item) => item.id)).toEqual(['mt-draw']);
  });

  it('Molly Stark + Sid Ketchum: out-of-turn Sid discards trigger Molly draws', () => {
    const state = turbo3(['molly-stark', 'sid-ketchum']);
    resetTurn(state, 1);
    const [p0, p1] = state.players;
    p0!.hp = 1;
    p0!.maxHp = 5;
    p0!.hand = [
      card('missed', '2', 'spades', 'ms-c1'),
      card('missed', '3', 'spades', 'ms-c2'),
    ];
    p1!.hand = [card('bang', '2', 'clubs', 'ms-shot')];
    state.deck = [
      card('missed', '4', 'spades', 'ms-d1'),
      card('missed', '5', 'spades', 'ms-d2'),
    ];
    const shot = applyAction(state, p1!.userId, {
      type: 'play_card',
      cardId: 'ms-shot',
      targetId: p0!.userId,
    });
    const down = applyAction(shot.state, p0!.userId, { type: 'bang_respond', choice: 'pass' });
    const saved = applyAction(down.state, p0!.userId, {
      type: 'lethal_respond',
      choice: 'sid_heal',
      cardIds: ['ms-c1', 'ms-c2'],
    });
    expect(saved.state.players[0]!.alive).toBe(true);
    expect(saved.state.players[0]!.hp).toBe(1);
    expect(saved.state.players[0]!.hand.map((item) => item.id)).toEqual(['ms-d1', 'ms-d2']);
  });

  it('Elena Fuente + Suzy Lafayette: last hand card used as Missed! draws from Suzy', () => {
    const state = turbo2(['elena-fuente', 'suzy-lafayette']);
    resetTurn(state, 1);
    const [p0, p1] = state.players;
    p0!.hand = [card('beer', '6', 'hearts', 'es-card')];
    p1!.hand = [card('bang', '2', 'clubs', 'es-shot')];
    state.deck = [card('missed', '2', 'spades', 'es-draw')];
    const shot = applyAction(state, p1!.userId, {
      type: 'play_card',
      cardId: 'es-shot',
      targetId: p0!.userId,
    });
    const dodged = applyAction(shot.state, p0!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'es-card',
    });
    expect(dodged.state.pending).toBeNull();
    expect(dodged.state.players[0]!.hand.map((item) => item.id)).toEqual(['es-draw']);
  });

  it('Doc Holiday + Suzy Lafayette: discarding the last 2 cards draws from Suzy', () => {
    const state = turbo2(['doc-holiday', 'suzy-lafayette']);
    const [p0, p1] = state.players;
    p0!.hand = [card('beer', '6', 'hearts', 'ds-1'), card('missed', '2', 'spades', 'ds-2')];
    p1!.hand = [];
    state.deck = [card('missed', '3', 'spades', 'ds-draw')];
    const result = applyAction(state, p0!.userId, {
      type: 'character_ability',
      ability: 'doc-holiday',
      cardIds: ['ds-1', 'ds-2'],
      targetId: p1!.userId,
    });
    expect(result.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p1!.userId });
    expect(result.state.players[0]!.hand.map((item) => item.id)).toEqual(['ds-draw']);
  });

  it('Jose Delgado + Suzy Lafayette: discarding the last blue card draws 1 then draws 2', () => {
    const state = turbo2(['jose-delgado', 'suzy-lafayette']);
    const p0 = state.players[0]!;
    p0.hand = [card('barrel', 'Q', 'spades', 'js-blue')];
    state.deck = [
      card('missed', '2', 'spades', 'js-1'),
      card('missed', '3', 'spades', 'js-2'),
      card('missed', '4', 'spades', 'js-3'),
    ];
    const result = applyAction(state, p0.userId, {
      type: 'character_ability',
      ability: 'jose-delgado',
      cardId: 'js-blue',
    });
    expect(result.state.players[0]!.hand.map((item) => item.id)).toEqual(['js-1', 'js-2', 'js-3']);
  });

  it('Bill Noface + Pixie Pete in FFA Turbo asks which draw modifier to use', () => {
    const build = () =>
      createPlayState({
        mode: 'ffa-turbo',
        playerCount: 2,
        chars: [['bill-noface', 'pixie-pete'], ['plain-1', 'plain-1b']],
        topAfterDeal: [
          card('missed', '2', 'spades', 'bp-1'),
          card('missed', '3', 'spades', 'bp-2'),
          card('missed', '4', 'spades', 'bp-3'),
        ],
      });
    const state = build();
    expect(state.pending).toMatchObject({
      kind: 'draw_modifier_choice',
      modifiers: ['bill-noface', 'pixie-pete'],
    });
    state.players[0]!.hp = 3; // maxHp 4, missing 1 life
    const bill = applyAction(state, state.players[0]!.userId, {
      type: 'choose_draw_modifier',
      modifier: 'bill-noface',
    }).state;
    expect(bill.players[0]!.hand.slice(-2).map((item) => item.id)).toEqual(['bp-1', 'bp-2']);
    expect(bill.players[0]!.hand).toHaveLength(6);

    const pixieState = build();
    const pixie = applyAction(pixieState, pixieState.players[0]!.userId, {
      type: 'choose_draw_modifier',
      modifier: 'pixie-pete',
    }).state;
    expect(pixie.players[0]!.hand.slice(-3).map((item) => item.id)).toEqual(['bp-1', 'bp-2', 'bp-3']);
    expect(pixie.players[0]!.hand).toHaveLength(7);
  });

  it('Pat Brennan + Pixie Pete in FFA Turbo can choose Pat Brennan instead of drawing 3', () => {
    const state = createPlayState({
      mode: 'ffa-turbo',
      playerCount: 2,
      chars: [['pat-brennan', 'pixie-pete'], ['plain-1', 'plain-1b']],
      topAfterDeal: [
        card('missed', '2', 'spades', 'pp-1'),
        card('missed', '3', 'spades', 'pp-2'),
        card('missed', '4', 'spades', 'pp-3'),
      ],
    });
    expect(state.pending).toMatchObject({
      kind: 'draw_modifier_choice',
      modifiers: ['pixie-pete', 'pat-brennan'],
    });
    state.players[1]!.inPlay = [card('barrel', 'Q', 'spades', 'pp-barrel')];
    const pat = applyAction(state, state.players[0]!.userId, {
      type: 'choose_draw_modifier',
      modifier: 'pat-brennan',
    }).state;
    expect(pat.pending).toMatchObject({ kind: 'pat_brennan_choice' });
    const taken = applyAction(pat, state.players[0]!.userId, {
      type: 'pat_brennan_choice',
      choice: 'inPlay',
      playerId: state.players[1]!.userId,
      cardId: 'pp-barrel',
    }).state;
    expect(taken.players[0]!.hand.at(-1)?.id).toBe('pp-barrel');
    expect(taken.players[1]!.inPlay).toHaveLength(0);
    expect(taken.turnStep).toBe('play');
  });
});

describe('FFA Turbo cross-player character interactions', () => {
  it('Slab the Killer vs Elena Fuente: any two hand cards can pay the 2 Missed! requirement', () => {
    const state = turbo2(['slab-the-killer', 'plain-a'], ['elena-fuente', 'plain-b']);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'se-shot')];
    p1!.hand = [
      card('beer', '6', 'hearts', 'se-any-1'),
      card('cat_balou', '9', 'diamonds', 'se-any-2'),
    ];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'se-shot',
      targetId: p1!.userId,
    });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2 });
    const m1 = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'se-any-1',
    });
    expect(m1.state.pending).toMatchObject({ requiresMisses: 2, missesSoFar: 1 });
    const m2 = applyAction(m1.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'se-any-2',
    });
    expect(m2.state.pending).toBeNull();
    expect(m2.state.players[1]!.hp).toBe(p1!.hp);
  });

  it('Slab the Killer vs Calamity Janet: Bang! can be used as both required Missed!', () => {
    const state = turbo2(['slab-the-killer', 'plain-a'], ['calamity-janet', 'plain-b']);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'sc-shot')];
    p1!.hand = [card('bang', '3', 'clubs', 'sc-b1'), card('bang', '4', 'clubs', 'sc-b2')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'sc-shot',
      targetId: p1!.userId,
    });
    const m1 = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'sc-b1',
    });
    expect(m1.state.pending).toMatchObject({ requiresMisses: 2, missesSoFar: 1 });
    const m2 = applyAction(m1.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'sc-b2',
    });
    expect(m2.state.pending).toBeNull();
    expect(m2.state.players[1]!.hp).toBe(p1!.hp);
  });

  it('El Gringo vs Suzy Lafayette: stealing her last card makes Suzy draw again', () => {
    const state = turbo2(['suzy-lafayette', 'plain-a'], ['el-gringo', 'plain-b']);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'eg-shot')];
    p1!.hand = [];
    state.deck = [
      card('missed', '3', 'spades', 'eg-draw-1'),
      card('missed', '4', 'spades', 'eg-draw-2'),
    ];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'eg-shot',
      targetId: p1!.userId,
    });
    expect(shot.state.players[0]!.hand.map((item) => item.id)).toEqual(['eg-draw-1']);
    const hit = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[0]!.hand.map((item) => item.id)).toEqual(['eg-draw-2']);
    expect(hit.state.players[1]!.hand.map((item) => item.id)).toEqual(['eg-draw-1']);
    expect(hit.state.players[1]!.hp).toBe(p1!.hp - 1);
  });

  it('Molly Stark + Calamity Janet: out-of-turn Bang! used as Missed! triggers Molly', () => {
    const state = turbo2(['plain-a', 'plain-b'], ['molly-stark', 'calamity-janet']);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'mc-shot')];
    p1!.hand = [card('bang', '3', 'clubs', 'mc-bang')];
    state.deck = [card('missed', '2', 'spades', 'mc-draw')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'mc-shot',
      targetId: p1!.userId,
    });
    const dodged = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'mc-bang',
    });
    expect(dodged.state.pending).toBeNull();
    expect(dodged.state.players[1]!.hand.map((item) => item.id)).toEqual(['mc-draw']);
  });

  it('Apache Kid vs Calamity Janet: diamond Missed! used as Bang! is still ignored', () => {
    const state = turbo2(['calamity-janet', 'plain-a'], ['apache-kid', 'plain-b']);
    const [p0, p1] = state.players;
    p0!.hand = [card('missed', '8', 'diamonds', 'ac-diamond-missed')];
    p1!.hand = [card('beer', '6', 'hearts', 'ac-keep')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'ac-diamond-missed',
      targetId: p1!.userId,
    });
    expect(shot.state.pending).toBeNull();
    expect(shot.state.players[1]!.hp).toBe(p1!.hp);
    expect(shot.state.players[1]!.hand.map((item) => item.id)).toEqual(['ac-keep']);
  });

  it('Belle Star vs Jourdonnais: opponent has only the innate Barrel, not the real Barrel', () => {
    const state = turbo2(['belle-star', 'plain-a'], ['jourdonnais', 'plain-b']);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'bj-shot')];
    p1!.hand = [];
    p1!.inPlay = [card('barrel', 'Q', 'spades', 'bj-real-barrel')];
    state.deck = [card('missed', '2', 'hearts', 'bj-heart')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'bj-shot',
      targetId: p1!.userId,
    });
    expectGameError(
      () =>
        applyAction(shot.state, p1!.userId, {
          type: 'bang_respond',
          choice: 'use_barrel',
          cardId: 'bj-real-barrel',
        }),
      'NO_BARREL',
    );
    const innate = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
    });
    expect(innate.state.pending).toBeNull();
    expect(innate.state.players[1]!.hp).toBe(p1!.hp);
    expect(innate.state.players[1]!.inPlay.map((item) => item.id)).toEqual(['bj-real-barrel']);
  });

  it('Doc Holiday vs Apache Kid: one non-diamond card is enough to make the shot work', () => {
    const state = turbo2(['doc-holiday', 'plain-a'], ['apache-kid', 'plain-b']);
    const [p0, p1] = state.players;
    p0!.hand = [
      card('beer', '6', 'diamonds', 'da-diamond'),
      card('missed', '2', 'hearts', 'da-heart'),
    ];
    p1!.hand = [];
    const result = applyAction(state, p0!.userId, {
      type: 'character_ability',
      ability: 'doc-holiday',
      cardIds: ['da-diamond', 'da-heart'],
      targetId: p1!.userId,
    });
    expect(result.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: p1!.userId,
      sourcePlayerId: p0!.userId,
    });
    expect(result.state.players[0]!.hand).toHaveLength(0);
  });

  it('Vera Custer copies Lucky Duke while having Jourdonnais and a real Barrel', () => {
    const created = createPlayState({
      mode: 'ffa-turbo',
      playerCount: 2,
      chars: [['vera-custer', 'jourdonnais'], ['lucky-duke', 'plain-b']],
    });
    expect(created.pending).toMatchObject({ kind: 'vera_custer_copy' });
    const copied = applyAction(created, created.players[0]!.userId, {
      type: 'choose_vera_copy',
      characterId: 'lucky-duke',
    }).state;
    expect(copied.players[0]!.copiedCharacterId).toBe('lucky-duke');
    resetTurn(copied, 1);
    const [p0, p1] = copied.players;
    p0!.hand = [];
    p0!.inPlay = [card('barrel', 'Q', 'spades', 'vj-real')];
    p1!.hand = [card('bang', '2', 'clubs', 'vj-shot')];
    copied.deck = [
      card('missed', '4', 'spades', 'vj-f1'),
      card('missed', '5', 'clubs', 'vj-f2'),
      card('missed', '6', 'spades', 'vj-f3'),
      card('missed', '7', 'hearts', 'vj-win'),
    ];
    const shot = applyAction(copied, p1!.userId, {
      type: 'play_card',
      cardId: 'vj-shot',
      targetId: p0!.userId,
    });
    const first = applyAction(shot.state, p0!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'innate',
    });
    const second = applyAction(first.state, p0!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'vj-real',
    });
    expect(second.state.pending).toMatchObject({
      lucky: { outcomes: [false, true] },
    });
    const chosen = applyAction(second.state, p0!.userId, {
      type: 'lucky_duke_choice',
      cardId: 'vj-win',
    });
    expect(chosen.state.pending).toBeNull();
    expect(chosen.state.players[0]!.hp).toBe(p0!.hp);
    expect(chosen.state.players[0]!.copiedCharacterId).toBe('lucky-duke');
  });
});

describe('character and equipment interactions', () => {
  it('Rose Doolan stacks her -1 distance with Scope or Silver to reach a seat at distance 3', () => {
    for (const key of ['scope', 'silver']) {
      const state = createPlayState({
        mode: 'ffa',
        playerCount: 6,
        chars: [['rose-doolan']],
      });
      resetTurn(state);
      const [p0, , , p3] = state.players;
      p0!.inPlay = [card(key, 'A', 'spades', `rose-${key}`)];
      p0!.hand = [card('bang', '2', 'clubs', `rose-shot-${key}`)];
      const shot = applyAction(state, p0!.userId, {
        type: 'play_card',
        cardId: `rose-shot-${key}`,
        targetId: p3!.userId,
      });
      expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p3!.userId });
    }
    const noGear = createPlayState({
      mode: 'ffa',
      playerCount: 6,
      chars: [['rose-doolan']],
    });
    resetTurn(noGear);
    noGear.players[0]!.hand = [card('bang', '2', 'clubs', 'rose-no-gear')];
    expectGameError(
      () =>
        applyAction(noGear, noGear.players[0]!.userId, {
          type: 'play_card',
          cardId: 'rose-no-gear',
          targetId: noGear.players[3]!.userId,
        }),
      'OUT_OF_RANGE',
    );
  });

  it('Paul Regret stacks +1 distance with Mustang or Hideout', () => {
    for (const key of ['mustang', 'hideout']) {
      const state = createPlayState({
        mode: 'ffa',
        playerCount: 4,
        chars: [['plain-0'], ['paul-regret'], ['plain-2'], ['plain-3']],
      });
      resetTurn(state);
      const [p0, p1] = state.players;
      p0!.hand = [card('bang', '2', 'clubs', `paul-shot-${key}`)];
      p0!.inPlay = [card('schofield', 'J', 'clubs', `paul-sch-${key}`)];
      p1!.inPlay = [card(key, '8', 'hearts', `paul-${key}`)];
      expectGameError(
        () =>
          applyAction(state, p0!.userId, {
            type: 'play_card',
            cardId: `paul-shot-${key}`,
            targetId: p1!.userId,
          }),
        'OUT_OF_RANGE',
      );
      p0!.inPlay = [card('remington', 'K', 'clubs', `paul-rem-${key}`)];
      const shot = applyAction(state, p0!.userId, {
        type: 'play_card',
        cardId: `paul-shot-${key}`,
        targetId: p1!.userId,
      });
      expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p1!.userId });
    }
  });

  it('Willy the Kid uses Winchester to fire multiple Bang! cards at distance 2', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 4,
      chars: [['willy-the-kid'], ['plain-1'], ['plain-2'], ['plain-3']],
    });
    resetTurn(state);
    const [p0, , p2] = state.players;
    p0!.inPlay = [card('winchester', '8', 'spades', 'willy-win')];
    p0!.hand = [card('bang', '2', 'clubs', 'willy-1'), card('bang', '3', 'clubs', 'willy-2')];
    p2!.hand = [];
    const first = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'willy-1',
      targetId: p2!.userId,
    });
    expect(first.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p2!.userId });
    const hit1 = applyAction(first.state, p2!.userId, { type: 'bang_respond', choice: 'pass' });
    const second = applyAction(hit1.state, p0!.userId, {
      type: 'play_card',
      cardId: 'willy-2',
      targetId: p2!.userId,
    });
    expect(second.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p2!.userId });
    const hit2 = applyAction(second.state, p2!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit2.state.players[2]!.hp).toBe(p2!.hp - 2);
  });

  it('Doc Holiday needs a weapon or Scope to reach a target at distance 2', () => {
    const build = () =>
      createPlayState({
        mode: 'ffa',
        playerCount: 4,
        chars: [['doc-holiday'], ['plain-1'], ['plain-2'], ['plain-3']],
      });
    const far = build();
    resetTurn(far);
    far.players[0]!.hand = [card('beer', '6', 'hearts', 'dh-1'), card('beer', '7', 'hearts', 'dh-2')];
    expectGameError(
      () =>
        applyAction(far, far.players[0]!.userId, {
          type: 'character_ability',
          ability: 'doc-holiday',
          cardIds: ['dh-1', 'dh-2'],
          targetId: far.players[2]!.userId,
        }),
      'OUT_OF_RANGE',
    );
    const armed = build();
    resetTurn(armed);
    armed.players[0]!.inPlay = [card('schofield', 'J', 'clubs', 'dh-schofield')];
    armed.players[0]!.hand = [card('beer', '6', 'hearts', 'dh-3'), card('beer', '7', 'hearts', 'dh-4')];
    const result = applyAction(armed, armed.players[0]!.userId, {
      type: 'character_ability',
      ability: 'doc-holiday',
      cardIds: ['dh-3', 'dh-4'],
      targetId: armed.players[2]!.userId,
    });
    expect(result.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: armed.players[2]!.userId,
    });
  });

  it('Tequila Joe gets only 1 from Canteen/Tequila but keeps Whisky at 2', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['tequila-joe'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    state.turnId = 5;
    const p0 = state.players[0]!;
    p0.hp = 1;
    p0.maxHp = 5;
    p0.inPlay = [{ ...card('canteen', '7', 'hearts', 'tj-canteen'), placedTurnId: 4 }];
    p0.hand = [
      card('tequila', '9', 'clubs', 'tj-tequila'),
      card('beer', '6', 'hearts', 'tj-cost-1'),
      card('whisky', 'Q', 'hearts', 'tj-whisky'),
      card('beer', '7', 'hearts', 'tj-cost-2'),
    ];
    const canteen = applyAction(state, p0.userId, {
      type: 'play_card',
      cardId: 'tj-canteen',
    }).state;
    expect(canteen.players[0]!.hp).toBe(2);
    const tequila = applyAction(canteen, p0.userId, {
      type: 'play_card',
      cardId: 'tj-tequila',
      discardCardId: 'tj-cost-1',
      targetId: p0.userId,
    }).state;
    expect(tequila.players[0]!.hp).toBe(3);
    const whisky = applyAction(tequila, p0.userId, {
      type: 'play_card',
      cardId: 'tj-whisky',
      discardCardId: 'tj-cost-2',
      targetId: p0.userId,
    }).state;
    expect(whisky.players[0]!.hp).toBe(5);
  });

  it('Slab the Killer vs Jourdonnais with a real Barrel needs 2 successful Barrel draws', () => {
    const state = turbo2(['slab-the-killer', 'plain-a'], ['jourdonnais', 'plain-b']);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'sj-shot')];
    p1!.hand = [];
    p1!.inPlay = [card('barrel', 'Q', 'spades', 'sj-real')];
    state.deck = [
      card('missed', '2', 'hearts', 'sj-heart-1'),
      card('missed', '3', 'hearts', 'sj-heart-2'),
    ];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'sj-shot',
      targetId: p1!.userId,
    });
    const first = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'innate',
    });
    expect(first.state.pending).toMatchObject({ requiresMisses: 2, missesSoFar: 1 });
    const second = applyAction(first.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'sj-real',
    });
    expect(second.state.pending).toBeNull();
    expect(second.state.players[1]!.hp).toBe(p1!.hp);
    expect(second.state.players[1]!.inPlay.map((item) => item.id)).toEqual(['sj-real']);
  });

  it('Elena Fuente + Bible: Slab needs 2 Missed!, Bible is one and still draws a card', () => {
    const state = turbo2(['slab-the-killer', 'plain-a'], ['elena-fuente', 'plain-b']);
    resetTurn(state, 0);
    state.turnId = 10;
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'eb-shot')];
    p1!.hand = [card('beer', '6', 'hearts', 'eb-any')];
    p1!.inPlay = [{ ...card('bible', '10', 'hearts', 'eb-bible'), placedTurnId: 9 }];
    state.deck = [card('missed', '4', 'spades', 'eb-bible-draw')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'eb-shot',
      targetId: p1!.userId,
    });
    const bible = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'eb-bible',
    });
    expect(bible.state.pending).toMatchObject({ requiresMisses: 2, missesSoFar: 1 });
    expect(bible.state.players[1]!.hand.map((item) => item.id)).toEqual(['eb-any', 'eb-bible-draw']);
    const handCard = applyAction(bible.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'eb-any',
    });
    expect(handCard.state.pending).toBeNull();
    expect(handCard.state.players[1]!.hp).toBe(p1!.hp);
  });

  it('Apache Kid ignores the Bang! suit, not a diamond weapon held by the opponent', () => {
    const state = turbo2(['apache-kid', 'plain-a'], ['plain-b', 'plain-b2']);
    resetTurn(state, 1);
    const [p0, p1] = state.players;
    p1!.inPlay = [card('remington', '6', 'diamonds', 'ak-remington')];
    p1!.hand = [card('bang', '2', 'clubs', 'ak-club-bang')];
    p0!.hand = [card('beer', '6', 'hearts', 'ak-card')];
    const shot = applyAction(state, p1!.userId, {
      type: 'play_card',
      cardId: 'ak-club-bang',
      targetId: p0!.userId,
    });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p0!.userId });

    const diamondState = turbo2(['apache-kid', 'plain-a'], ['plain-b', 'plain-b2']);
    resetTurn(diamondState, 1);
    const [apache, shooter] = diamondState.players;
    shooter!.inPlay = [card('rev_carabine', '5', 'spades', 'ak-rev')];
    shooter!.hand = [card('bang', '2', 'diamonds', 'ak-diamond-bang')];
    apache!.hand = [card('beer', '7', 'hearts', 'ak-card-2')];
    const diamondShot = applyAction(diamondState, shooter!.userId, {
      type: 'play_card',
      cardId: 'ak-diamond-bang',
      targetId: apache!.userId,
    });
    expect(diamondShot.state.pending).toBeNull();
    expect(diamondShot.state.players[0]!.hp).toBe(apache!.hp);
  });

  it('Belle Star disables all four opponent reactive green equipments on her turn', () => {
    for (const key of ['bible', 'iron_plate', 'sombrero', 'ten_gallon_hat']) {
      const state = turbo2(['belle-star', 'plain-a'], ['plain-b', 'plain-b2']);
      resetTurn(state, 0);
      state.turnId = 5;
      const [belle, target] = state.players;
      belle!.hand = [card('bang', '2', 'clubs', `bg-shot-${key}`)];
      target!.inPlay = [{ ...card(key, '7', 'spades', `bg-${key}`), placedTurnId: 4 }];
      const shot = applyAction(state, belle!.userId, {
        type: 'play_card',
        cardId: `bg-shot-${key}`,
        targetId: target!.userId,
      });
      expectGameError(
        () =>
          applyAction(shot.state, target!.userId, {
            type: 'bang_respond',
            choice: 'play_missed',
            cardId: `bg-${key}`,
          }),
        'CARD_UNPLAYABLE',
      );
    }
  });

  it('Pat Brennan can take a weapon from an opponent and equip it immediately', () => {
    const state = turbo2(['pat-brennan', 'plain-a'], ['plain-b', 'plain-b2']);
    resetTurn(state, 0);
    const [pat, other] = state.players;
    pat!.hand = [];
    other!.inPlay = [card('remington', 'K', 'clubs', 'pb-remington')];
    state.deck = [card('missed', '2', 'spades', 'pb-1'), card('missed', '3', 'spades', 'pb-2')];
    const events: GameEvent[] = [];
    state.stack = [{ kind: 'draw_phase', playerId: pat.userId, turnId: state.turnId }];
    advance(state, events);
    expect(state.pending).toMatchObject({ kind: 'pat_brennan_choice' });
    const taken = applyAction(state, pat!.userId, {
      type: 'pat_brennan_choice',
      choice: 'inPlay',
      playerId: other!.userId,
      cardId: 'pb-remington',
    }).state;
    expect(taken.players[0]!.hand.map((item) => item.id)).toEqual(['pb-remington']);
    const equipped = applyAction(taken, pat!.userId, {
      type: 'play_card',
      cardId: 'pb-remington',
    }).state;
    expect(equipped.players[0]!.inPlay.map((item) => item.id)).toEqual(['pb-remington']);
    expect(equipped.players[0]!.inPlay[0]!.placedTurnId).toBeUndefined();
    expect(equipped.players[1]!.inPlay).toHaveLength(0);
  });
});
