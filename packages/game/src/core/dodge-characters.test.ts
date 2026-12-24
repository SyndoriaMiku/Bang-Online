import { describe, expect, it } from 'vitest';
import {
  GameError,
  advance,
  applyAction,
  createGame,
  getGameView,
  type GameEvent,
} from '../index';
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

describe('Dodge City character draft and pool', () => {
  it('uses the 34-character Basic + Dodge City + later expansion pool and 3 draft options', () => {
    const players = Array.from({ length: 8 }, (_, i) => ({
      userId: `p${i}`,
      username: `player${i}`,
    }));
    const state = createGame({
      mode: 'bang-classic',
      players,
      selectedPacks: ['basic', 'dodge-city'],
      seed: 42,
    });
    expect(state.selectedPacks).toEqual(['basic', 'dodge-city']);
    expect(Object.keys(state.characters)).toHaveLength(34);
    expect(state.characters['tuco-franziskaner']?.hp).toBe(4);
    expect(state.characters['greygory-deck']?.hp).toBe(3);
    expect(state.characters['flint-westwood']?.hp).toBe(4);
    expect(state.characters['apache-kid']?.hp).toBe(3);
    expect(state.characters['belle-star']?.hp).toBe(4);
    expect(state.players.every((p) => p.draftOptions.length === 3)).toBe(true);
    expect(new Set(state.players.flatMap((p) => p.draftOptions)).size).toBe(24);
    expect(state.players.filter((p) => p.role === 'deputy')).toHaveLength(2);
    expect(state.players.filter((p) => p.role === 'renegade')).toHaveLength(2);
  });

  it('does not include Dodge City characters in Basic-only rooms', () => {
    const state = createGame({
      mode: 'ffa',
      players: [
        { userId: 'a', username: 'a' },
        { userId: 'b', username: 'b' },
      ],
      selectedPacks: ['basic'],
      seed: 7,
    });
    expect(Object.keys(state.characters)).toHaveLength(16);
    expect(state.characters['apache-kid']).toBeUndefined();
    expect(state.players.every((p) => p.draftOptions.length === 2)).toBe(true);
  });

  it('exposes copied-character state to the player view', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['vera-custer'], ['apache-kid']],
    });
    const view = getGameView(state, state.players[0]!.userId);
    expect(view.you.copiedCharacterId).toBeNull();
    expect(view.players[1]!.copiedCharacterId).toBeNull();
    expect(view.you.joseDelgadoUsedThisTurn).toBe(0);
    expect(view.you.flintWestwoodUsedThisTurn).toBe(false);
    expect(view.you.drawnCharacterIds).toEqual([]);
  });
});

describe('Dodge City character abilities', () => {
  it('Apache Kid ignores opponents’ diamond cards, except Duel, and is immune to diamond Indians!', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['apache-kid'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1, p2] = state.players;
    const diamondBang = card('bang', '2', 'diamonds', 'diamond-bang');
    p0!.hand = [diamondBang];
    p1!.hand = [card('beer', '6', 'hearts', 'apache-card')];
    const hpBefore = p1!.hp;
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'diamond-bang',
      targetId: p1!.userId,
    });
    expect(shot.state.pending).toBeNull();
    expect(shot.state.players[1]!.hp).toBe(hpBefore);
    expect(shot.state.players[0]!.bangUsedThisTurn).toBe(1);

    const clubState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['apache-kid'], ['plain-2']],
    });
    resetTurn(clubState);
    clubState.players[0]!.hand = [card('bang', '2', 'clubs', 'club-bang')];
    clubState.players[1]!.hand = [];
    const clubShot = applyAction(clubState, clubState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'club-bang',
      targetId: clubState.players[1]!.userId,
    });
    expect(clubShot.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: clubState.players[1]!.userId,
    });

    const duelState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['apache-kid'], ['plain-2']],
    });
    resetTurn(duelState);
    duelState.players[0]!.hand = [card('duel', 'Q', 'diamonds', 'diamond-duel')];
    duelState.players[1]!.hand = [];
    const duel = applyAction(duelState, duelState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'diamond-duel',
      targetId: duelState.players[1]!.userId,
    });
    expect(duel.state.pending).toMatchObject({
      kind: 'duel',
      playerId: duelState.players[1]!.userId,
    });

    const indiansState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['apache-kid'], ['plain-2']],
    });
    resetTurn(indiansState);
    indiansState.players[0]!.hand = [card('indians', '5', 'diamonds', 'dc-indians')];
    indiansState.players[1]!.hand = [];
    indiansState.players[2]!.hand = [];
    const indians = applyAction(indiansState, indiansState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'dc-indians',
    });
    expect(indians.state.pending).toBeNull();
    expect(indians.state.players[1]!.hp).toBe(hpBefore);
    expect(indians.state.players[2]!.hp).toBe(indiansState.players[2]!.hp - 1);

    const catState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['apache-kid'], ['plain-2']],
    });
    resetTurn(catState);
    catState.players[0]!.hand = [card('cat_balou', '10', 'diamonds', 'diamond-cat')];
    catState.players[1]!.hand = [card('beer', '7', 'hearts', 'safe-card')];
    const cat = applyAction(catState, catState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'diamond-cat',
      targetId: catState.players[1]!.userId,
      targetMode: 'hand',
    });
    expect(cat.state.players[1]!.hand.map((c) => c.id)).toEqual(['safe-card']);
    expect(cat.state.players[0]!.hand).toHaveLength(0);
  });

  it('Belle Star ignores opponents’ in-play distance, Barrel and reactive green cards during her turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['belle-star'], ['plain-1']],
    });
    resetTurn(state);
    const [belle, target] = state.players;
    target!.inPlay = [
      card('mustang', '8', 'hearts', 'mustang'),
      { ...card('barrel', 'Q', 'spades', 'barrel'), placedTurnId: 0 },
      { ...card('bible', '10', 'hearts', 'bible'), placedTurnId: 0 },
    ];
    target!.hand = [card('missed', '2', 'spades', 'target-missed')];
    belle!.hand = [card('bang', '2', 'clubs', 'belle-bang')];

    const shot = applyAction(state, belle!.userId, {
      type: 'play_card',
      cardId: 'belle-bang',
      targetId: target!.userId,
    });
    expect(shot.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: target!.userId,
    });
    expectGameError(
      () =>
        applyAction(shot.state, target!.userId, {
          type: 'bang_respond',
          choice: 'use_barrel',
          cardId: 'barrel',
        }),
      'NO_BARREL',
    );
    expectGameError(
      () =>
        applyAction(shot.state, target!.userId, {
          type: 'bang_respond',
          choice: 'play_missed',
          cardId: 'bible',
        }),
      'CARD_UNPLAYABLE',
    );
    const missed = applyAction(shot.state, target!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'target-missed',
    });
    expect(missed.state.pending).toBeNull();
    expect(missed.state.players[1]!.hp).toBe(target!.hp);
  });

  it('Bill Noface draws 1 + missing life in the draw phase', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['bill-noface'], ['plain-1']],
    });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hp = 2;
    p0.maxHp = 5;
    p0.hand = [];
    state.deck = [
      card('missed', '2', 'spades', 'bill-1'),
      card('missed', '3', 'spades', 'bill-2'),
      card('missed', '4', 'spades', 'bill-3'),
      card('missed', '5', 'spades', 'bill-4'),
      card('missed', '6', 'spades', 'bill-5'),
    ];
    const events: GameEvent[] = [];
    state.stack = [{ kind: 'draw_phase', playerId: p0.userId, turnId: state.turnId }];
    advance(state, events);
    expect(p0.hand.map((c) => c.id)).toEqual(['bill-1', 'bill-2', 'bill-3', 'bill-4']);
    expect(state.turnStep).toBe('play');
  });

  it('Chuck Wengam loses 1 life to draw 2 repeatedly but cannot lose his last life', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['chuck-wengam'], ['plain-1']],
    });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hp = 2;
    p0.maxHp = 5;
    p0.hand = [];
    state.deck = [
      card('missed', '2', 'spades', 'chuck-1'),
      card('missed', '3', 'spades', 'chuck-2'),
      card('missed', '4', 'spades', 'chuck-3'),
    ];
    const first = applyAction(state, p0.userId, {
      type: 'character_ability',
      ability: 'chuck-wengam',
    }).state;
    expect(first.players[0]!.hp).toBe(1);
    expect(first.players[0]!.hand.map((c) => c.id)).toEqual(['chuck-1', 'chuck-2']);
    expectGameError(
      () =>
        applyAction(first, p0.userId, {
          type: 'character_ability',
          ability: 'chuck-wengam',
        }),
      'INVALID_ACTION',
    );
  });

  it('Doc Holiday discards 2 cards for unlimited BANG! effects with no range limit, ignoring Apache Kid only if both are diamonds', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 4,
      chars: [['doc-holiday'], ['plain-1'], ['plain-2'], ['plain-3']],
    });
    resetTurn(state);
    const [doc, near, far] = state.players;
    doc!.hand = [
      card('beer', '6', 'hearts', 'doc-c1'),
      card('missed', '2', 'spades', 'doc-c2'),
      card('beer', '7', 'hearts', 'doc-c3'),
      card('beer', '8', 'hearts', 'doc-c4'),
    ];
    near!.hand = [];
    far!.hand = [];
    const shot = applyAction(state, doc!.userId, {
      type: 'character_ability',
      ability: 'doc-holiday',
      cardIds: ['doc-c1', 'doc-c2'],
      targetId: near!.userId,
    });
    expect(shot.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: near!.userId,
      sourcePlayerId: doc!.userId,
    });
    expect(shot.state.players[0]!.hand.map((c) => c.id)).toEqual(['doc-c3', 'doc-c4']);
    expect(shot.state.players[0]!.bangUsedThisTurn).toBe(0);
    const hit = applyAction(shot.state, near!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(near!.hp - 1);
    // No range limit and no per-turn cap: the same turn can shoot a farther player again.
    const second = applyAction(hit.state, doc!.userId, {
      type: 'character_ability',
      ability: 'doc-holiday',
      cardIds: ['doc-c3', 'doc-c4'],
      targetId: far!.userId,
    });
    expect(second.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: far!.userId,
      sourcePlayerId: doc!.userId,
    });
    expect(second.state.players[0]!.hand).toHaveLength(0);

    const apacheState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['doc-holiday'], ['apache-kid'], ['plain-2']],
    });
    resetTurn(apacheState);
    apacheState.players[0]!.hand = [
      card('missed', '8', 'diamonds', 'ap-d1'),
      card('missed', '9', 'diamonds', 'ap-d2'),
    ];
    expectGameError(
      () =>
        applyAction(apacheState, apacheState.players[0]!.userId, {
          type: 'character_ability',
          ability: 'doc-holiday',
          cardIds: ['ap-d1', 'ap-d2'],
          targetId: apacheState.players[1]!.userId,
        }),
      'INVALID_TARGET',
    );
  });

  it('Jourdonnais + Lucky Duke in FFA Turbo uses both Barrels, each with a two-card Lucky Duke draw!', () => {
    const state = createPlayState({
      mode: 'ffa-turbo',
      playerCount: 2,
      chars: [['plain-0'], ['jourdonnais', 'lucky-duke']],
    });
    resetTurn(state, 0);
    const [shooter, target] = state.players;
    shooter!.hand = [card('bang', '2', 'clubs', 'jl-shot')];
    target!.hand = [];
    target!.inPlay = [card('barrel', 'Q', 'spades', 'jl-real-barrel')];
    state.deck = [
      card('missed', '4', 'spades', 'jl-fail-1'),
      card('missed', '5', 'clubs', 'jl-fail-2'),
      card('missed', '6', 'spades', 'jl-mixed-fail'),
      card('missed', '7', 'hearts', 'jl-mixed-win'),
    ];
    const shot = applyAction(state, shooter!.userId, {
      type: 'play_card',
      cardId: 'jl-shot',
      targetId: target!.userId,
    });
    const firstAttempt = applyAction(shot.state, target!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'innate',
    });
    expect(firstAttempt.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: target!.userId,
      barrelsUsed: ['innate'],
    });
    expect(firstAttempt.state.players[1]!.hp).toBe(target!.hp);
    expect(firstAttempt.events.some((event) => event.type === 'bang_canceled')).toBe(false);

    const secondAttempt = applyAction(firstAttempt.state, target!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'jl-real-barrel',
    });
    expect(secondAttempt.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: target!.userId,
      barrelsUsed: ['innate', 'jl-real-barrel'],
      lucky: { outcomes: [false, true] },
    });
    const chosen = applyAction(secondAttempt.state, target!.userId, {
      type: 'lucky_duke_choice',
      cardId: 'jl-mixed-win',
    });
    expect(chosen.state.pending).toBeNull();
    expect(chosen.state.players[1]!.hp).toBe(target!.hp);
    expect(chosen.state.players[1]!.inPlay.map((c) => c.id)).toEqual(['jl-real-barrel']);
    expect([...chosen.state.deck, ...chosen.state.discard].map((c) => c.id)).toEqual(
      expect.arrayContaining(['jl-fail-1', 'jl-fail-2', 'jl-mixed-fail', 'jl-mixed-win']),
    );
  });

  it('Jourdonnais + Lucky Duke can lose after both Barrels fail their Lucky draws', () => {
    const state = createPlayState({
      mode: 'ffa-turbo',
      playerCount: 2,
      chars: [['plain-0'], ['jourdonnais', 'lucky-duke']],
    });
    resetTurn(state, 0);
    const [shooter, target] = state.players;
    shooter!.hand = [card('bang', '2', 'clubs', 'jl-fail-shot')];
    target!.hand = [];
    target!.inPlay = [card('barrel', 'Q', 'spades', 'jl-fail-barrel')];
    state.deck = [
      card('missed', '4', 'spades', 'jl2-f1'),
      card('missed', '5', 'clubs', 'jl2-f2'),
      card('missed', '6', 'spades', 'jl2-f3'),
      card('missed', '7', 'clubs', 'jl2-f4'),
    ];
    const shot = applyAction(state, shooter!.userId, {
      type: 'play_card',
      cardId: 'jl-fail-shot',
      targetId: target!.userId,
    });
    const first = applyAction(shot.state, target!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'innate',
    });
    const second = applyAction(first.state, target!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'jl-fail-barrel',
    });
    expect(second.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: target!.userId,
      barrelsUsed: ['innate', 'jl-fail-barrel'],
    });
    const passed = applyAction(second.state, target!.userId, {
      type: 'bang_respond',
      choice: 'pass',
    });
    expect(passed.state.pending).toBeNull();
    expect(passed.state.players[1]!.hp).toBe(target!.hp - 1);
  });

  it('Elena Fuente can use any card from hand as Missed!', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['elena-fuente']],
    });
    resetTurn(state);
    const [shooter, elena] = state.players;
    shooter!.hand = [card('bang', '2', 'clubs', 'elena-shot')];
    elena!.hand = [card('beer', '6', 'hearts', 'elena-any')];
    const shot = applyAction(state, shooter!.userId, {
      type: 'play_card',
      cardId: 'elena-shot',
      targetId: elena!.userId,
    });
    const dodged = applyAction(shot.state, elena!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'elena-any',
    });
    expect(dodged.state.pending).toBeNull();
    expect(dodged.state.players[1]!.hp).toBe(elena!.hp);
    expect(dodged.state.players[1]!.hand).toHaveLength(0);
  });

  it('Greg Digger heals 2 and gains +2 max HP, while Herb Hunter draws 1 when another player is eliminated', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['greg-digger'], ['plain-2']],
    });
    resetTurn(state);
    const [killer, greg, victim] = state.players;
    killer!.hand = [card('bang', '2', 'clubs', 'kill-shot')];
    victim!.hp = 1;
    victim!.hand = [];
    greg!.hp = 2;
    const maxBefore = greg!.maxHp;
    const shot = applyAction(state, killer!.userId, {
      type: 'play_card',
      cardId: 'kill-shot',
      targetId: victim!.userId,
    });
    const dead = applyAction(shot.state, victim!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(dead.state.players[2]!.alive).toBe(false);
    expect(dead.state.players[1]!.maxHp).toBe(maxBefore + 2);
    expect(dead.state.players[1]!.hp).toBe(Math.min(maxBefore + 2, 4));

    const herbState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['herb-hunter'], ['plain-2']],
    });
    resetTurn(herbState);
    const [herbKiller, herb, herbVictim] = herbState.players;
    herbKiller!.hand = [card('bang', '2', 'clubs', 'herb-shot')];
    herbVictim!.hp = 1;
    herbVictim!.hand = [];
    herb!.hand = [];
    herbState.deck = Array.from({ length: 8 }, (_, i) =>
      card('missed', '3', 'spades', `herb-draw-${i}`),
    );
    const herbShot = applyAction(herbState, herbKiller!.userId, {
      type: 'play_card',
      cardId: 'herb-shot',
      targetId: herbVictim!.userId,
    });
    const herbDead = applyAction(herbShot.state, herbVictim!.userId, {
      type: 'bang_respond',
      choice: 'pass',
    });
    expect(herbDead.state.players[2]!.alive).toBe(false);
    expect(herbDead.state.players[1]!.hand).toHaveLength(1);
  });

  it('Jose Delgado discards 2 blue cards to draw 2, once per turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['jose-delgado'], ['plain-1']],
    });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hand = [
      card('barrel', 'Q', 'spades', 'jose-blue-1'),
      card('scope', 'A', 'spades', 'jose-blue-2'),
      card('beer', '6', 'hearts', 'jose-brown'),
      card('mustang', '8', 'hearts', 'jose-blue-3'),
      card('hideout', 'K', 'diamonds', 'jose-blue-4'),
    ];
    state.deck = Array.from({ length: 6 }, (_, i) =>
      card('missed', '2', 'spades', `jose-draw-${i}`),
    );
    const used = applyAction(state, p0.userId, {
      type: 'character_ability',
      ability: 'jose-delgado',
      cardIds: ['jose-blue-1', 'jose-blue-2'],
    }).state;
    expect(used.players[0]!.joseDelgadoUsedThisTurn).toBe(1);
    expect(used.players[0]!.hand).toHaveLength(5);
    expect(used.players[0]!.hand.some((c) => c.id === 'jose-blue-1')).toBe(false);
    expect(used.players[0]!.hand.some((c) => c.id === 'jose-blue-2')).toBe(false);
    expectGameError(
      () =>
        applyAction(used, p0.userId, {
          type: 'character_ability',
          ability: 'jose-delgado',
          cardIds: ['jose-blue-3', 'jose-blue-4'],
        }),
      'INVALID_ACTION',
    );

    const invalid = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['jose-delgado'], ['plain-1']],
    });
    resetTurn(invalid);
    invalid.players[0]!.hand = [
      card('barrel', 'Q', 'spades', 'jose-only-blue'),
      card('beer', '6', 'hearts', 'jose-not-blue'),
    ];
    expectGameError(
      () =>
        applyAction(invalid, invalid.players[0]!.userId, {
          type: 'character_ability',
          ability: 'jose-delgado',
          cardIds: ['jose-only-blue', 'jose-not-blue'],
        }),
      'CARD_UNPLAYABLE',
    );
  });

  it('Molly Stark draws for out-of-turn Missed!, Beer and Indians! Bang!, but not forced discards', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['molly-stark'], ['plain-2']],
    });
    resetTurn(state);
    const [shooter, molly, other] = state.players;
    shooter!.hand = [card('bang', '2', 'clubs', 'molly-shot')];
    molly!.hand = [card('missed', '2', 'spades', 'molly-missed')];
    other!.hand = [];
    state.deck = [card('missed', '3', 'spades', 'molly-draw-1')];
    const shot = applyAction(state, shooter!.userId, {
      type: 'play_card',
      cardId: 'molly-shot',
      targetId: molly!.userId,
    });
    const responded = applyAction(shot.state, molly!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'molly-missed',
    });
    expect(responded.state.players[1]!.hand.map((c) => c.id)).toEqual(['molly-draw-1']);

    const indiansState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['molly-stark'], ['plain-2']],
    });
    resetTurn(indiansState);
    indiansState.players[0]!.hand = [card('indians', 'K', 'diamonds', 'molly-indians')];
    indiansState.players[1]!.hand = [card('bang', '2', 'clubs', 'molly-bang')];
    indiansState.players[2]!.hand = [card('bang', '3', 'clubs', 'other-bang')];
    indiansState.deck = [card('missed', '3', 'spades', 'molly-indians-draw')];
    const indians = applyAction(indiansState, indiansState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'molly-indians',
    });
    const indiansResponse = applyAction(indians.state, indiansState.players[1]!.userId, {
      type: 'indians_choice',
      choice: 'discard_bang',
      cardId: 'molly-bang',
    });
    expect(indiansResponse.state.players[1]!.hand.map((c) => c.id)).toEqual(['molly-indians-draw']);

    const forcedState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['molly-stark'], ['plain-2']],
    });
    resetTurn(forcedState);
    forcedState.players[0]!.hand = [card('cat_balou', '10', 'diamonds', 'molly-cat')];
    forcedState.players[1]!.hand = [card('beer', '6', 'hearts', 'molly-lost')];
    forcedState.deck = [card('missed', '3', 'spades', 'should-not-draw')];
    const forced = applyAction(forcedState, forcedState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'molly-cat',
      targetId: forcedState.players[1]!.userId,
      targetMode: 'hand',
    }).state;
    expect(forced.players[1]!.hand).toHaveLength(0);
    expect(forced.players[1]!.hand).not.toContainEqual(expect.objectContaining({ id: 'should-not-draw' }));
  });

  it('Molly Stark waits until Duel ends and draws one card per Bang! discarded', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['molly-stark'], ['plain-2']],
    });
    resetTurn(state);
    const [duelist, molly] = state.players;
    duelist!.hand = [
      card('duel', 'Q', 'diamonds', 'molly-duel'),
      card('bang', '2', 'clubs', 'duel-bang-1'),
    ];
    molly!.hand = [
      card('bang', '3', 'clubs', 'molly-duel-bang-1'),
      card('bang', '4', 'clubs', 'molly-duel-bang-2'),
    ];
    state.deck = [
      card('missed', '5', 'spades', 'molly-duel-draw-1'),
      card('missed', '6', 'spades', 'molly-duel-draw-2'),
    ];
    const started = applyAction(state, duelist!.userId, {
      type: 'play_card',
      cardId: 'molly-duel',
      targetId: molly!.userId,
    });
    const answer1 = applyAction(started.state, molly!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'molly-duel-bang-1',
    });
    expect(answer1.state.players[1]!.hand).toHaveLength(1);
    const answer2 = applyAction(answer1.state, duelist!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'duel-bang-1',
    });
    const answer3 = applyAction(answer2.state, molly!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'molly-duel-bang-2',
    });
    expect(answer3.state.players[1]!.hand).toHaveLength(0);
    const ended = applyAction(answer3.state, duelist!.userId, {
      type: 'duel_choice',
      choice: 'take_damage',
    });
    expect(ended.state.players[0]!.hp).toBe(duelist!.hp - 1);
    expect(ended.state.players[1]!.hand.map((c) => c.id)).toEqual([
      'molly-duel-draw-1',
      'molly-duel-draw-2',
    ]);
  });

  it('Pat Brennan either draws 2 or takes one in-play card during the draw phase', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['pat-brennan'], ['plain-1']],
    });
    resetTurn(state);
    const [pat, other] = state.players;
    pat.hand = [];
    other!.inPlay = [{ ...card('barrel', 'Q', 'spades', 'pat-barrel'), placedTurnId: 0 }];
    state.deck = [
      card('missed', '2', 'spades', 'pat-deck-1'),
      card('missed', '3', 'spades', 'pat-deck-2'),
    ];
    const events: GameEvent[] = [];
    state.stack = [{ kind: 'draw_phase', playerId: pat.userId, turnId: state.turnId }];
    advance(state, events);
    expect(state.pending).toMatchObject({ kind: 'pat_brennan_choice', playerId: pat.userId });
    const takeCard = applyAction(state, pat.userId, {
      type: 'pat_brennan_choice',
      choice: 'inPlay',
      playerId: other!.userId,
      cardId: 'pat-barrel',
    }).state;
    expect(takeCard.players[0]!.hand.map((c) => c.id)).toEqual(['pat-barrel']);
    expect(takeCard.players[1]!.inPlay).toHaveLength(0);
    expect(takeCard.deck.map((c) => c.id)).toEqual(['pat-deck-1', 'pat-deck-2']);

    const deckState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['pat-brennan'], ['plain-1']],
    });
    resetTurn(deckState);
    deckState.players[0]!.hand = [];
    deckState.players[1]!.inPlay = [];
    deckState.deck = [
      card('missed', '2', 'spades', 'pat-deck-a'),
      card('missed', '3', 'spades', 'pat-deck-b'),
    ];
    deckState.stack = [{ kind: 'draw_phase', playerId: deckState.players[0]!.userId, turnId: deckState.turnId }];
    advance(deckState, []);
    expect(deckState.pending).toBeNull();
    expect(deckState.players[0]!.hand.map((c) => c.id)).toEqual(['pat-deck-a', 'pat-deck-b']);
  });

  it('Pixie Pete draws 3 cards in the draw phase', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['pixie-pete'], ['plain-1']],
    });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hand = [];
    state.deck = [
      card('missed', '2', 'spades', 'pixie-1'),
      card('missed', '3', 'spades', 'pixie-2'),
      card('missed', '4', 'spades', 'pixie-3'),
      card('missed', '5', 'spades', 'pixie-4'),
    ];
    state.stack = [{ kind: 'draw_phase', playerId: p0.userId, turnId: state.turnId }];
    advance(state, []);
    expect(p0.hand.map((c) => c.id)).toEqual(['pixie-1', 'pixie-2', 'pixie-3']);
  });

  it('Sean Mallory can keep up to 10 cards at end of turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['sean-mallory'], ['plain-1']],
    });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hp = 3;
    p0.hand = Array.from({ length: 10 }, (_, i) =>
      card('missed', '2', 'spades', `sean-${i}`),
    );
    const afterTen = applyAction(state, p0.userId, { type: 'end_turn' }).state;
    expect(afterTen.players[0]!.hand).toHaveLength(10);
    expect(afterTen.pending).toBeNull();

    const overState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['sean-mallory'], ['plain-1']],
    });
    resetTurn(overState);
    const over = overState.players[0]!;
    over.hp = 3;
    over.hand = Array.from({ length: 11 }, (_, i) =>
      card('missed', '2', 'spades', `sean-over-${i}`),
    );
    const afterEleven = applyAction(overState, over.userId, { type: 'end_turn' }).state;
    expect(afterEleven.pending).toMatchObject({
      kind: 'discard_excess',
      playerId: over.userId,
      count: 1,
    });
  });

  it('Tequila Joe heals 2 from Beer and only 1 from Saloon, including lethal Beer saves', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['tequila-joe'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const joe = state.players[0]!;
    joe.hp = 1;
    joe.hand = [card('beer', '6', 'hearts', 'joe-beer')];
    const beer = applyAction(state, joe.userId, { type: 'play_card', cardId: 'joe-beer' }).state;
    expect(beer.players[0]!.hp).toBe(3);

    const saloonState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['tequila-joe'], ['plain-1'], ['plain-2']],
    });
    resetTurn(saloonState);
    saloonState.players[0]!.hp = 1;
    saloonState.players[0]!.hand = [card('saloon', '5', 'hearts', 'joe-saloon')];
    const saloon = applyAction(saloonState, saloonState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'joe-saloon',
    }).state;
    expect(saloon.players[0]!.hp).toBe(2);

    const lethalState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['tequila-joe'], ['plain-2']],
    });
    resetTurn(lethalState);
    lethalState.players[0]!.hand = [card('bang', '2', 'clubs', 'joe-shot')];
    lethalState.players[1]!.hp = 1;
    lethalState.players[1]!.hand = [card('beer', '7', 'hearts', 'joe-save')];
    const shot = applyAction(lethalState, lethalState.players[0]!.userId, {
      type: 'play_card',
      cardId: 'joe-shot',
      targetId: lethalState.players[1]!.userId,
    });
    const down = applyAction(shot.state, lethalState.players[1]!.userId, {
      type: 'bang_respond',
      choice: 'pass',
    });
    expect(down.state.pending).toMatchObject({ kind: 'lethal_save', playerId: lethalState.players[1]!.userId });
    const saved = applyAction(down.state, lethalState.players[1]!.userId, {
      type: 'lethal_respond',
      choice: 'play_beer',
      cardId: 'joe-save',
    });
    expect(saved.state.players[1]!.alive).toBe(true);
    expect(saved.state.players[1]!.hp).toBe(2);
  });

  it('Vera Custer copies another living character after drawing, retains it through Jail, and can skip', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['vera-custer'], ['pixie-pete']],
    });
    resetTurn(state);
    const vera = state.players[0]!;
    vera.hand = [];
    state.deck = [
      card('missed', '2', 'spades', 'vera-1'),
      card('missed', '3', 'spades', 'vera-2'),
      card('missed', '4', 'spades', 'vera-3'),
    ];
    state.stack = [{ kind: 'draw_phase', playerId: vera.userId, turnId: state.turnId }];
    advance(state, []);
    expect(state.pending).toMatchObject({ kind: 'vera_custer_copy', playerId: vera.userId });
    expect(state.players[0]!.hand.map((c) => c.id)).toEqual(['vera-1', 'vera-2']);
    const copied = applyAction(state, vera.userId, {
      type: 'choose_vera_copy',
      characterId: 'pixie-pete',
    }).state;
    expect(copied.players[0]!.copiedCharacterId).toBe('pixie-pete');
    expect(copied.turnStep).toBe('play');
    expect(copied.players[0]!.hand).toHaveLength(2);

    const activeState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['vera-custer'], ['chuck-wengam']],
    });
    resetTurn(activeState);
    activeState.players[0]!.hand = [];
    activeState.deck = [
      card('missed', '2', 'spades', 'vera-a'),
      card('missed', '3', 'spades', 'vera-b'),
    ];
    activeState.stack = [{ kind: 'draw_phase', playerId: activeState.players[0]!.userId, turnId: activeState.turnId }];
    advance(activeState, []);
    const chosen = applyAction(activeState, activeState.players[0]!.userId, {
      type: 'choose_vera_copy',
      characterId: 'chuck-wengam',
    }).state;
    expect(chosen.pending).toBeNull();
    const hpBefore = chosen.players[0]!.hp;
    const used = applyAction(chosen, chosen.players[0]!.userId, {
      type: 'character_ability',
      ability: 'chuck-wengam',
    }).state;
    expect(used.players[0]!.hp).toBe(hpBefore - 1);

    const skipState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['vera-custer'], ['chuck-wengam']],
    });
    resetTurn(skipState);
    skipState.pending = null;
    skipState.players[0]!.hand = [];
    skipState.deck = [card('missed', '2', 'spades', 'vera-s1'), card('missed', '3', 'spades', 'vera-s2')];
    skipState.stack = [{ kind: 'draw_phase', playerId: skipState.players[0]!.userId, turnId: skipState.turnId }];
    advance(skipState, []);
    const skipped = applyAction(skipState, skipState.players[0]!.userId, {
      type: 'choose_vera_copy',
      characterId: '',
    }).state;
    expect(skipped.players[0]!.copiedCharacterId).toBeNull();
    expect(skipped.turnStep).toBe('play');

    // Jail skip keeps the previously copied ability and does not offer a new copy.
    const jailed = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['vera-custer'], ['plain-1'], ['plain-2']],
    });
    resetTurn(jailed);
    jailed.pending = null;
    jailed.stack = [];
    jailed.players[0]!.copiedCharacterId = 'chuck-wengam';
    jailed.players[0]!.inPlay = [card('jail', 'J', 'spades', 'vera-jail')];
    jailed.players[0]!.hand = [];
    jailed.deck = [
      card('missed', '2', 'clubs', 'jail-fail'),
      card('missed', '3', 'spades', 'next-1'),
      card('missed', '4', 'spades', 'next-2'),
      card('missed', '5', 'spades', 'next-3'),
    ];
    jailed.stack.push({ kind: 'start_turn', seat: 0 });
    advance(jailed, []);
    expect(jailed.players[0]!.copiedCharacterId).toBe('chuck-wengam');
  });
});
