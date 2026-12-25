import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS_BY_ID, GameError, advance, applyAction, type GameEvent } from '../index';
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

describe('Valley of Shadows characters', () => {
  it('Black Flower discards a Spade once per turn for an extra Bang! outside the Bang! limit', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['black-flower'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [flower, target] = state.players;
    flower!.hand = [
      card('beer', '6', 'spades', 'bf-spade-1'),
      card('beer', '7', 'clubs', 'bf-club'),
      card('beer', '8', 'spades', 'bf-spade-2'),
    ];
    target!.hand = [];
    expectGameError(
      () =>
        applyAction(state, flower!.userId, {
          type: 'character_ability',
          ability: 'black-flower',
          cardId: 'bf-club',
          targetId: target!.userId,
        }),
      'CARD_UNPLAYABLE',
    );
    const result = applyAction(state, flower!.userId, {
      type: 'character_ability',
      ability: 'black-flower',
      cardId: 'bf-spade-1',
      targetId: target!.userId,
    });
    expect(result.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: target!.userId,
      sourcePlayerId: flower!.userId,
      requiresMisses: 1,
    });
    expect(result.state.players[0]!.blackFlowerUsedThisTurn).toBe(true);
    expect(result.state.players[0]!.bangUsedThisTurn).toBe(0);
    const hit = applyAction(result.state, target!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(target!.hp - 1);
    expectGameError(
      () =>
        applyAction(hit.state, flower!.userId, {
          type: 'character_ability',
          ability: 'black-flower',
          cardId: 'bf-spade-2',
          targetId: target!.userId,
        }),
      'INVALID_ACTION',
    );
  });

  it('Colorado Bill draws on Bang! and makes it unavoidable only on a Spade', () => {
    const spadeState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['colorado-bill'], ['plain-1']],
    });
    resetTurn(spadeState);
    const [bill, target] = spadeState.players;
    bill!.hand = [card('bang', '2', 'clubs', 'cb-bang')];
    target!.hp = 4;
    target!.hand = [card('missed', '2', 'spades', 'cb-missed')];
    spadeState.deck = [card('beer', '6', 'spades', 'cb-drawn-spade')];
    const spadeShot = applyAction(spadeState, bill!.userId, {
      type: 'play_card',
      cardId: 'cb-bang',
      targetId: target!.userId,
    });
    expect(spadeShot.state.pending).toBeNull();
    expect(spadeShot.state.players[1]!.hp).toBe(3);
    expect(spadeShot.state.players[0]!.hand.map((c) => c.id)).toEqual(['cb-drawn-spade']);
    expect(spadeShot.events).toContainEqual(
      expect.objectContaining({
        type: 'card_revealed',
        reason: 'colorado-bill',
        visibility: { to: bill!.userId },
      }),
    );

    const heartState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['colorado-bill'], ['plain-1']],
    });
    resetTurn(heartState);
    const [bill2, target2] = heartState.players;
    bill2!.hand = [card('bang', '2', 'clubs', 'cb-bang-2')];
    target2!.hand = [];
    heartState.deck = [card('beer', '6', 'hearts', 'cb-drawn-heart')];
    const heartShot = applyAction(heartState, bill2!.userId, {
      type: 'play_card',
      cardId: 'cb-bang-2',
      targetId: target2!.userId,
    });
    expect(heartShot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: target2!.userId });
    expect(heartShot.state.players[0]!.hand.map((c) => c.id)).toEqual(['cb-drawn-heart']);
    expect(heartShot.events).toContainEqual(
      expect.objectContaining({
        type: 'card_revealed',
        reason: 'colorado-bill',
        visibility: { to: bill2!.userId },
      }),
    );
  });

  it('Der Spot-Burst Ringer turns a Bang! into Gatling once per turn without using the Bang! limit', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['der-spot-burst-ringer'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [ringer, first, second] = state.players;
    ringer!.hand = [card('bang', '2', 'clubs', 'ds-bang')];
    first!.hand = [];
    second!.hand = [];
    const firstHp = first!.hp;
    const secondHp = second!.hp;
    const started = applyAction(state, ringer!.userId, {
      type: 'character_ability',
      ability: 'der-spot-burst-ringer',
      cardId: 'ds-bang',
    });
    expect(started.state.players[0]!.bangUsedThisTurn).toBe(0);
    expect(started.state.players[0]!.derSpotUsedThisTurn).toBe(true);
    expect(started.state.pending).toMatchObject({ kind: 'bang_respond', playerId: first!.userId });
    const firstPass = applyAction(started.state, first!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(firstPass.state.pending).toMatchObject({ kind: 'bang_respond', playerId: second!.userId });
    const secondPass = applyAction(firstPass.state, second!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(secondPass.state.pending).toBeNull();
    expect(secondPass.state.players[1]!.hp).toBe(firstHp - 1);
    expect(secondPass.state.players[2]!.hp).toBe(secondHp - 1);
    expectGameError(
      () =>
        applyAction(secondPass.state, ringer!.userId, {
          type: 'character_ability',
          ability: 'der-spot-burst-ringer',
          cardId: 'missing',
        }),
      'INVALID_ACTION',
    );
  });

  it('Evelyn Shebang can skip draws and shoot different targets in range', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['evelyn-shebang'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [evelyn, first, second] = state.players;
    evelyn!.hand = [];
    first!.hand = [];
    second!.hand = [];
    const firstHp = first!.hp;
    const secondHp = second!.hp;
    state.deck = Array.from({ length: 6 }, (_, i) => card('missed', '3', 'spades', `ev-${i}`));
    state.stack.push({ kind: 'start_turn', seat: 0 });
    advance(state, []);
    expect(state.pending).toMatchObject({ kind: 'evelyn_draw_choice', playerId: evelyn!.userId });
    const skipped = applyAction(state, evelyn!.userId, { type: 'evelyn_draw_choice', choice: 0 });
    expect(skipped.state.pending).toMatchObject({ kind: 'evelyn_target', remaining: 2 });
    expect((skipped.state.pending as { targets: string[] }).targets).toEqual([first!.userId, second!.userId]);
    const targetFirst = applyAction(skipped.state, evelyn!.userId, { type: 'evelyn_target', targetId: first!.userId });
    expect(targetFirst.state.pending).toMatchObject({ kind: 'bang_respond', playerId: first!.userId });
    const firstHit = applyAction(targetFirst.state, first!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(firstHit.state.pending).toMatchObject({ kind: 'evelyn_target', remaining: 1, targets: [second!.userId] });
    const targetSecond = applyAction(firstHit.state, evelyn!.userId, { type: 'evelyn_target', targetId: second!.userId });
    const secondHit = applyAction(targetSecond.state, second!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(secondHit.state.pending).toBeNull();
    expect(secondHit.state.players[1]!.hp).toBe(firstHp - 1);
    expect(secondHit.state.players[2]!.hp).toBe(secondHp - 1);
    expect(secondHit.state.turnStep).toBe('play');
  });

  it('Lemonade Jim may discard a card to heal when another player plays Beer', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['lemonade-jim'], ['plain-2']],
    });
    resetTurn(state);
    const [drinker, jim] = state.players;
    drinker!.hand = [card('beer', '6', 'hearts', 'lj-beer')];
    jim!.hp = 3;
    jim!.maxHp = 5;
    jim!.hand = [card('missed', '2', 'spades', 'lj-discard')];
    const beer = applyAction(state, drinker!.userId, { type: 'play_card', cardId: 'lj-beer' });
    expect(beer.state.pending).toMatchObject({ kind: 'lemonade_jim', playerId: jim!.userId });
    const healed = applyAction(beer.state, jim!.userId, { type: 'lemonade_jim_choice', cardId: 'lj-discard' });
    expect(healed.state.pending).toBeNull();
    expect(healed.state.players[1]!.hp).toBe(4);
    expect(healed.state.players[1]!.hand).toHaveLength(0);
    expect(healed.state.discard.map((c) => c.id)).toContain('lj-discard');
  });

  it('Mick Defender can use Missed! against Duel and can use Missed! against Indians!', () => {
    const duelState = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['mick-defender'], ['plain-2']],
    });
    resetTurn(duelState);
    const [duelist, mick] = duelState.players;
    duelist!.hand = [card('duel', 'Q', 'diamonds', 'md-duel')];
    mick!.hand = [card('missed', '2', 'spades', 'md-missed')];
    const duel = applyAction(duelState, duelist!.userId, {
      type: 'play_card',
      cardId: 'md-duel',
      targetId: mick!.userId,
    });
    expect(duel.state.pending).toMatchObject({ kind: 'mick_defender', playerId: mick!.userId });
    const avoided = applyAction(duel.state, mick!.userId, {
      type: 'mick_defender_choice',
      useMissed: true,
      cardId: 'md-missed',
    });
    expect(avoided.state.pending).toBeNull();
    expect(avoided.state.players[1]!.hand).toHaveLength(0);
    expect(avoided.state.players[0]!.hp).toBe(duelist!.hp);

    const indiansState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['mick-defender']],
    });
    resetTurn(indiansState);
    const [attacker, mick2] = indiansState.players;
    attacker!.hand = [card('indians', 'K', 'diamonds', 'md-indians')];
    mick2!.hand = [card('missed', '3', 'spades', 'md-missed-2')];
    const indians = applyAction(indiansState, attacker!.userId, { type: 'play_card', cardId: 'md-indians' });
    expect(indians.state.pending).toMatchObject({ kind: 'indians_response', playerId: mick2!.userId });
    const dodged = applyAction(indians.state, mick2!.userId, {
      type: 'indians_choice',
      choice: 'play_missed',
      cardId: 'md-missed-2',
    });
    expect(dodged.state.players[1]!.hp).toBe(mick2!.hp);
    expect(dodged.state.players[1]!.alive).toBe(true);
  });
});

describe('Wild West Show characters', () => {
  it('Big Spencer starts with 5 cards despite 9 life and cannot play Missed!', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['big-spencer']],
    });
    const spencer = state.players[1]!;
    expect(spencer.maxHp).toBe(10);
    expect(spencer.hand).toHaveLength(5);
    resetTurn(state, 0);
    const shooter = state.players[0]!;
    spencer.hp = 5;
    spencer.hand = [card('missed', '2', 'spades', 'bs-missed')];
    shooter.hand = [card('bang', '2', 'clubs', 'bs-bang')];
    const shot = applyAction(state, shooter.userId, {
      type: 'play_card',
      cardId: 'bs-bang',
      targetId: spencer.userId,
    });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: spencer.userId });
    expectGameError(
      () =>
        applyAction(shot.state, spencer.userId, {
          type: 'bang_respond',
          choice: 'play_missed',
          cardId: 'bs-missed',
        }),
      'CARD_UNPLAYABLE',
    );
  });

  it('Gary Looter takes excess cards discarded by another player at end of turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['gary-looter'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state, 1);
    const [gary, actor] = state.players;
    gary!.hand = [];
    actor!.hp = 1;
    actor!.hand = [
      card('missed', '2', 'spades', 'gl-1'),
      card('missed', '3', 'spades', 'gl-2'),
      card('missed', '4', 'spades', 'gl-3'),
    ];
    const ended = applyAction(state, actor!.userId, { type: 'end_turn' });
    expect(ended.state.pending).toMatchObject({ kind: 'discard_excess', playerId: actor!.userId, count: 2 });
    const discarded = applyAction(ended.state, actor!.userId, { type: 'discard_cards', cardIds: ['gl-1', 'gl-2'] });
    expect(discarded.state.players[0]!.hand.map((c) => c.id).sort()).toEqual(['gl-1', 'gl-2']);
    expect(discarded.state.discard.some((c) => c.id === 'gl-1' || c.id === 'gl-2')).toBe(false);
    expect(discarded.state.players[1]!.hand.map((c) => c.id)).toEqual(['gl-3']);
  });

  it('John Pain draws along with other players while below 6 cards in hand', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['john-pain'], ['plain-2']],
    });
    resetTurn(state);
    const [actor, john] = state.players;
    actor!.hand = [card('stagecoach', '9', 'spades', 'jp-stagecoach')];
    john!.hand = [card('missed', '2', 'spades', 'jp-a'), card('missed', '3', 'spades', 'jp-b')];
    state.deck = Array.from({ length: 6 }, (_, i) => card('missed', '4', 'spades', `jp-deck-${i}`));
    const result = applyAction(state, actor!.userId, { type: 'play_card', cardId: 'jp-stagecoach' });
    expect(result.state.players[0]!.hand).toHaveLength(2);
    expect(result.state.players[1]!.hand).toHaveLength(4);

    const capped = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['john-pain'], ['plain-2']],
    });
    resetTurn(capped);
    const [actor2, john2] = capped.players;
    actor2!.hand = [card('stagecoach', '9', 'spades', 'jp-sc-2')];
    john2!.hand = Array.from({ length: 5 }, (_, i) => card('missed', '5', 'spades', `jp-hand-${i}`));
    capped.deck = Array.from({ length: 6 }, (_, i) => card('missed', '6', 'spades', `jp-deck2-${i}`));
    const result2 = applyAction(capped, actor2!.userId, { type: 'play_card', cardId: 'jp-sc-2' });
    expect(result2.state.players[1]!.hand).toHaveLength(6);
  });

  it('Teren Kill survives elimination on a non-Spade draw and is eliminated on a Spade', () => {
    const safe = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['teren-kill'], ['plain-2']],
    });
    resetTurn(safe);
    const [killer, teren] = safe.players;
    killer!.hand = [card('bang', '2', 'clubs', 'tk-bang')];
    teren!.hp = 1;
    teren!.hand = [];
    safe.deck = [card('missed', '3', 'hearts', 'tk-safe')];
    const shot = applyAction(safe, killer!.userId, {
      type: 'play_card',
      cardId: 'tk-bang',
      targetId: teren!.userId,
    });
    const saved = applyAction(shot.state, teren!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(saved.state.players[1]!.alive).toBe(true);
    expect(saved.state.players[1]!.hp).toBe(1);
    expect(saved.state.players[1]!.hand.map((c) => c.id)).toEqual(['tk-safe']);

    const doomed = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['teren-kill'], ['plain-2']],
    });
    resetTurn(doomed);
    const [killer2, teren2] = doomed.players;
    killer2!.hand = [card('bang', '2', 'clubs', 'tk-bang-2')];
    teren2!.hp = 1;
    teren2!.hand = [];
    doomed.deck = [card('missed', '3', 'spades', 'tk-doom')];
    const shot2 = applyAction(doomed, killer2!.userId, {
      type: 'play_card',
      cardId: 'tk-bang-2',
      targetId: teren2!.userId,
    });
    const dead = applyAction(shot2.state, teren2!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(dead.state.players[1]!.alive).toBe(false);
  });

  it('Youl Grinner takes 1 chosen card from each player with more hand cards before drawing', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['youl-grinner'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [youl, rich, poor] = state.players;
    youl!.hand = [card('missed', '2', 'spades', 'yg-a'), card('missed', '3', 'spades', 'yg-b')];
    rich!.hand = [
      card('missed', '4', 'spades', 'rich-1'),
      card('missed', '5', 'spades', 'rich-2'),
      card('missed', '6', 'spades', 'rich-3'),
      card('missed', '7', 'spades', 'rich-4'),
    ];
    poor!.hand = [card('missed', '8', 'spades', 'poor-1'), card('missed', '9', 'spades', 'poor-2')];
    state.deck = Array.from({ length: 6 }, (_, i) => card('missed', '3', 'hearts', `yg-deck-${i}`));
    state.stack.push({ kind: 'start_turn', seat: 0 });
    advance(state, []);
    expect(state.pending).toMatchObject({ kind: 'youl_grinner_gift', playerId: rich!.userId, youlId: youl!.userId });
    const gifted = applyAction(state, rich!.userId, { type: 'youl_grinner_gift', cardId: 'rich-2' });
    expect(gifted.state.pending).toBeNull();
    expect(gifted.state.players[1]!.hand).toHaveLength(3);
    expect(gifted.state.players[1]!.hand.map((c) => c.id)).not.toContain('rich-2');
    expect(gifted.state.players[0]!.hand.map((c) => c.id)).toContain('rich-2');
    expect(gifted.state.players[0]!.hand).toHaveLength(5);
    expect(gifted.state.turnStep).toBe('play');
  });

  it('Lee Van Kliff discards a Bang! to repeat the brown card just played', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['lee-van-kliff'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const lee = state.players[0]!;
    lee.hp = 3;
    lee.maxHp = 5;
    lee.hand = [card('beer', '6', 'hearts', 'lk-beer'), card('bang', '2', 'clubs', 'lk-bang')];
    const beer = applyAction(state, lee.userId, { type: 'play_card', cardId: 'lk-beer' });
    expect(beer.state.players[0]!.hp).toBe(4);
    expect(beer.state.pending).toMatchObject({ kind: 'lee_van_kliff', playerId: lee.userId, cardKey: 'beer' });
    const repeated = applyAction(beer.state, lee.userId, { type: 'lee_van_kliff_choice', cardId: 'lk-bang' });
    expect(repeated.state.pending).toBeNull();
    expect(repeated.state.players[0]!.hp).toBe(5);
    expect(repeated.state.players[0]!.hand).toHaveLength(0);
    expect(repeated.state.discard.map((c) => c.id)).toEqual(expect.arrayContaining(['lk-beer', 'lk-bang']));
  });

  it('Henry Block shoots a player who tries to draw or discard his card before resolving the effect', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['henry-block'], ['plain-2']],
    });
    resetTurn(state);
    const [actor, henry] = state.players;
    actor!.hand = [card('panic', 'J', 'hearts', 'hb-panic')];
    henry!.hand = [card('beer', '6', 'hearts', 'hb-beer')];
    const played = applyAction(state, actor!.userId, {
      type: 'play_card',
      cardId: 'hb-panic',
      targetId: henry!.userId,
      targetMode: 'hand',
    });
    expect(played.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: actor!.userId,
      sourcePlayerId: henry!.userId,
    });
    expect(played.state.players[1]!.hand.map((c) => c.id)).toEqual(['hb-beer']);
    const hit = applyAction(played.state, actor!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[0]!.hp).toBe(actor!.hp - 1);
    expect(hit.state.players[0]!.hand.map((c) => c.id)).toEqual(['hb-beer']);
    expect(hit.state.players[1]!.hand).toHaveLength(0);
    expect(hit.state.pending).toBeNull();
  });
  it('Lee Van Kliff repeats Beer for FFA at two alive but not for classic', () => {
    for (const [mode, expectHeal] of [['ffa', true], ['ffa-turbo', true], ['bang-classic', false]] as const) {
      const state = createPlayState({
        mode,
        playerCount: mode === 'bang-classic' ? 4 : 3,
        chars: [['lee-van-kliff'], ['plain-1'], ['plain-2'], ...(mode === 'bang-classic' ? [['plain-3']] : [])],
      });
      if (mode === 'bang-classic') { state.players[1]!.alive = false; state.players[2]!.alive = false; }
      else state.players[2]!.alive = false;
      resetTurn(state);
      const lee = state.players[0]!;
      lee.hp = 2;
      lee.maxHp = 5;
      lee.hand = [card('beer', '6', 'hearts', 'lk2-beer'), card('bang', '2', 'clubs', 'lk2-bang')];
      const first = applyAction(state, lee.userId, { type: 'play_card', cardId: 'lk2-beer' });
      const repeated = applyAction(first.state, lee.userId, { type: 'lee_van_kliff_choice', cardId: 'lk2-bang' });
      // At two alive, the initial Beer heals only in FFA modes; classic remains at 2 before and after.
      expect(repeated.state.players[0]!.hp).toBe(expectHeal ? 4 : 2);
    }
  });

});
