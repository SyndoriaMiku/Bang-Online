import { describe, expect, it } from 'vitest';
import { advance, applyAction, type GameEvent } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

describe('edge rules', () => {
  it('Pedro Ramirez takes any chosen card from discard or draws 2 from the deck, and auto-draws 2 if discard is empty', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.characterIds = ['pedro-ramirez'];
    p0.hand = [];
    state.players[1]!.hand = [];
    state.discard = [
      card('beer', '6', 'hearts', 'pedro-discard'),
      card('beer', '7', 'hearts', 'pedro-discard-2'),
    ];
    state.deck = [
      card('missed', '2', 'spades', 'pedro-deck1'),
      card('missed', '3', 'spades', 'pedro-deck2'),
      card('missed', '4', 'spades', 'pedro-deck3'),
    ];
    state.stack.push({ kind: 'start_turn', seat: 0 });
    const events: GameEvent[] = [];
    advance(state, events);
    expect(state.pending).toMatchObject({
      kind: 'pedro_source',
      playerId: p0.userId,
      canDiscard: true,
    });
    const res = applyAction(state, p0.userId, {
      type: 'pedro_source',
      source: 'discard',
      cardId: 'pedro-discard',
    });
    expect(res.state.players[0]!.hand.map((c) => c.id)).toEqual(['pedro-discard']);
    expect(res.state.discard.map((c) => c.id)).toEqual(['pedro-discard-2']);
    expect(res.state.turnStep).toBe('play');

    // choosing deck draws 2 from deck and leaves discard untouched
    const state2 = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state2);
    state2.players[0]!.characterIds = ['pedro-ramirez'];
    state2.players[0]!.hand = [];
    state2.players[1]!.hand = [];
    state2.discard = [card('beer', '7', 'hearts', 'pedro-keep-discard')];
    state2.deck = [
      card('missed', '5', 'spades', 'pd1'),
      card('missed', '6', 'spades', 'pd2'),
    ];
    state2.stack.push({ kind: 'start_turn', seat: 0 });
    advance(state2, []);
    const deckPick = applyAction(state2, state2.players[0]!.userId, {
      type: 'pedro_source',
      source: 'deck',
    });
    expect(deckPick.state.players[0]!.hand.map((c) => c.id)).toEqual(['pd1', 'pd2']);
    expect([...deckPick.state.deck, ...deckPick.state.discard].map((c) => c.id)).toContain(
      'pedro-keep-discard',
    );

    // empty discard auto-draws 2 with no pending choice
    const state3 = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state3);
    state3.players[0]!.characterIds = ['pedro-ramirez'];
    state3.players[0]!.hand = [];
    state3.players[1]!.hand = [];
    state3.discard = [];
    state3.deck = [
      card('missed', '7', 'spades', 'pd-empty-1'),
      card('missed', '8', 'spades', 'pd-empty-2'),
    ];
    state3.stack.push({ kind: 'start_turn', seat: 0 });
    advance(state3, []);
    expect(state3.pending).toBeNull();
    expect(state3.players[0]!.hand.map((c) => c.id)).toEqual(['pd-empty-1', 'pd-empty-2']);
    expect(state3.turnStep).toBe('play');
  });

  it('Lucky Duke resolves Dynamite and Jail draw! checks by choosing between two flipped cards', () => {
    // Dynamite: choose non-explosion card
    const dyn = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(dyn);
    const d0 = dyn.players[0]!;
    d0.characterIds = ['lucky-duke'];
    d0.inPlay = [card('dynamite', '2', 'hearts', 'ld-dyn')];
    d0.hp = 5;
    d0.maxHp = 5;
    d0.hand = [];
    dyn.players[1]!.hand = [];
    dyn.players[2]!.hand = [];
    dyn.deck = [
      card('missed', '5', 'spades', 'ld-boom'),
      card('missed', '5', 'hearts', 'ld-safe'),
      card('missed', '2', 'clubs', 'ld-draw1'),
      card('missed', '3', 'clubs', 'ld-draw2'),
    ];
    dyn.stack.push({ kind: 'start_turn', seat: 0 });
    advance(dyn, []);
    expect(dyn.pending).toMatchObject({
      kind: 'draw_check_choice',
      check: 'dynamite',
      outcomes: [true, false],
    });
    const safePick = applyAction(dyn, d0.userId, {
      type: 'lucky_duke_choice',
      cardId: 'ld-safe',
    });
    expect(safePick.state.players[0]!.hp).toBe(5);
    expect(safePick.state.players[1]!.inPlay.map((c) => c.id)).toEqual(['ld-dyn']);
    expect(safePick.state.players[0]!.hand.map((c) => c.id)).toEqual(['ld-draw1', 'ld-draw2']);
    expect(safePick.state.pending).toBeNull();

    // Jail: choose heart to escape
    const jail = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(jail);
    const j0 = jail.players[0]!;
    j0.characterIds = ['lucky-duke'];
    j0.inPlay = [card('jail', 'J', 'spades', 'ld-jail')];
    j0.hand = [];
    jail.players[1]!.hand = [];
    jail.players[2]!.hand = [];
    jail.deck = [
      card('missed', '5', 'spades', 'lj-fail'),
      card('missed', '6', 'hearts', 'lj-win'),
      card('missed', '2', 'clubs', 'lj-draw1'),
      card('missed', '3', 'clubs', 'lj-draw2'),
    ];
    jail.stack.push({ kind: 'start_turn', seat: 0 });
    advance(jail, []);
    expect(jail.pending).toMatchObject({
      kind: 'draw_check_choice',
      check: 'jail',
      outcomes: [false, true],
    });
    const escape = applyAction(jail, j0.userId, {
      type: 'lucky_duke_choice',
      cardId: 'lj-win',
    });
    expect(escape.state.players[0]!.hand.map((c) => c.id)).toEqual(['lj-draw1', 'lj-draw2']);
    expect(escape.state.players[0]!.inPlay).toHaveLength(0);
    expect(escape.state.currentSeat).toBe(0);
  });

  it('Suzy Lafayette triggers immediately when playing her last card even if it draws cards', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['suzy-lafayette'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hand = [card('stagecoach', '9', 'spades', 'suzy-sc')];
    p0.hp = 5;
    p0.maxHp = 5;
    state.deck = [
      card('missed', '2', 'spades', 'ss1'),
      card('missed', '3', 'spades', 'ss2'),
      card('missed', '4', 'spades', 'ss3'),
    ];
    const res = applyAction(state, p0.userId, { type: 'play_card', cardId: 'suzy-sc' });
    expect(res.state.players[0]!.hand.map((c) => c.id)).toEqual(['ss1', 'ss2', 'ss3']);
  });

  it('El Gringo does not steal on Dynamite damage', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['el-gringo'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('beer', '6', 'hearts', 'eg-keep')];
    p1!.hp = 5;
    p1!.maxHp = 5;
    p1!.inPlay = [card('dynamite', '2', 'hearts', 'eg-dyn')];
    p1!.hand = [];
    state.players[2]!.hand = [];
    state.deck = [
      card('missed', '5', 'spades', 'eg-boom'),
      card('missed', '2', 'clubs', 'eg-d1'),
      card('missed', '3', 'clubs', 'eg-d2'),
    ];
    const afterEnd = applyAction(state, p0!.userId, { type: 'end_turn' }).state;
    expect(afterEnd.players[1]!.hp).toBe(2);
    expect(afterEnd.players[0]!.hand.map((c) => c.id)).toEqual(['eg-keep']);
    expect(afterEnd.players[1]!.hand.map((c) => c.id)).toEqual(['eg-d1', 'eg-d2']);
  });
});
