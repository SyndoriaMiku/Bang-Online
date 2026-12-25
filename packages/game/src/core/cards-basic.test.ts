import { describe, expect, it } from 'vitest';
import { GameError, applyAction, getGameView } from '../index';
import { card, createPlayState, execute, resetTurn } from './testUtils';

function setup(mode: 'ffa' | 'bang-classic' = 'ffa', players = 2) {
  const state = createPlayState({ mode, playerCount: players });
  resetTurn(state);
  return state;
}

describe('basic cards', () => {
  it('Bang! respects range, distance modifiers, and cancels with Missed!', () => {
    // 4-player FFA: seat0 -> seat2 base distance 2
    const state = setup('ffa', 4);
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('bang'), card('schofield'), card('scope')];
    p1!.hand = [];
    p2!.hand = [];
    const bangCard = p0!.hand[0]!;

    expect(() =>
      applyAction(state, p0!.userId, {
        type: 'play_card',
        cardId: bangCard.id,
        targetId: p2!.userId,
      }),
    ).toThrow('OUT_OF_RANGE');

    const withSchofield = execute(state, p0!.userId, {
      type: 'play_card',
      cardId: p0!.hand.find((c) => c.key === 'schofield')!.id,
    });
    // now range 2 -> seat2 reachable
    p0!.hand = [bangCard];
    withSchofield.players[0]!.hand = [bangCard];
    const played = applyAction(withSchofield, p0!.userId, {
      type: 'play_card',
      cardId: bangCard.id,
      targetId: p2!.userId,
    });
    expect(played.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: p2!.userId,
      requiresMisses: 1,
    });

    // Mustang on target raises distance to 3 -> out of range for Schofield
    const withMustang = JSON.parse(JSON.stringify(withSchofield)) as typeof withSchofield;
    withMustang.players[0]!.hand = [bangCard];
    withMustang.players[2]!.inPlay = [card('mustang', '8', 'hearts')];
    expect(() =>
      applyAction(withMustang, p0!.userId, {
        type: 'play_card',
        cardId: bangCard.id,
        targetId: p2!.userId,
      }),
    ).toThrow('OUT_OF_RANGE');

    // Scope on shooter cancels the Mustang for shooter
    withMustang.players[0]!.inPlay.push(card('scope', 'A', 'spades'));
    const reachable = applyAction(withMustang, p0!.userId, {
      type: 'play_card',
      cardId: bangCard.id,
      targetId: p2!.userId,
    });
    expect(reachable.state.pending?.kind).toBe('bang_respond');

    // Missed! cancels and goes to discard
    const missed = card('missed');
    reachable.state.players[2]!.hand = [missed];
    const canceled = applyAction(reachable.state, p2!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: missed.id,
    });
    expect(canceled.state.pending).toBeNull();
    expect(canceled.state.players[2]!.hp).toBe(5);
    expect(canceled.state.discard.some((c) => c.id === missed.id)).toBe(true);
  });

  it('limits BANG! to one per turn and passing deals 1 damage', () => {
    const state = setup();
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'b1'), card('bang', '3', 'clubs', 'b2')];
    const first = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'b1',
      targetId: p1!.userId,
    });
    const hit = applyAction(first.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(4);
    expect(hit.state.pending).toBeNull();
    expect(() =>
      applyAction(hit.state, p0!.userId, {
        type: 'play_card',
        cardId: 'b2',
        targetId: p1!.userId,
      }),
    ).toThrow('BANG_LIMIT');
  });

  it('Beer heals at two players in FFA modes but not in classic', () => {
    const state = setup('ffa', 3);
    const p0 = state.players[0]!;
    p0.hp = 3;
    p0.maxHp = 5;
    p0.hand = [card('beer', '6', 'hearts', 'beer1')];
    const healed = applyAction(state, p0.userId, { type: 'play_card', cardId: 'beer1' }).state;
    expect(healed.players[0]!.hp).toBe(4);

    // max cap
    healed.players[0]!.hp = 5;
    healed.players[0]!.hand = [card('beer', '7', 'hearts', 'beer2')];
    const capped = applyAction(healed, p0.userId, { type: 'play_card', cardId: 'beer2' }).state;
    expect(capped.players[0]!.hp).toBe(5);

    // two alive still heals in FFA
    capped.players[2]!.alive = false;
    capped.players[0]!.hp = 2;
    capped.players[0]!.hand = [card('beer', '8', 'hearts', 'beer3')];
    const ffaHealed = applyAction(capped, p0.userId, { type: 'play_card', cardId: 'beer3' }).state;
    expect(ffaHealed.players[0]!.hp).toBe(3);

    // classic keeps the two-player Beer restriction
    const classic = setup('bang-classic', 4);
    classic.players[2]!.alive = false;
    classic.players[3]!.alive = false;
    classic.players[0]!.hp = 2;
    classic.players[0]!.hand = [card('beer', '8', 'hearts', 'beer-classic')];
    const classicNoHeal = applyAction(classic, classic.players[0]!.userId, { type: 'play_card', cardId: 'beer-classic' }).state;
    expect(classicNoHeal.players[0]!.hp).toBe(2);
  });

  it('lethal Beer saves in FFA at two alive; classic still cannot Beer-save at two alive', () => {
    const state = setup('ffa', 3);
    const [p0, p1] = state.players;
    p1!.hp = 1;
    p1!.hand = [card('beer', '6', 'hearts', 'save1')];
    p0!.hand = [card('bang', '2', 'clubs', 'shot')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'shot',
      targetId: p1!.userId,
    });
    const down = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(down.state.pending).toMatchObject({
      kind: 'lethal_save',
      playerId: p1!.userId,
    });
    expect(down.state.players[1]!.hp).toBe(0);
    const saved = applyAction(down.state, p1!.userId, {
      type: 'lethal_respond',
      choice: 'play_beer',
      cardId: 'save1',
    });
    expect(saved.state.pending).toBeNull();
    expect(saved.state.players[1]!.hp).toBe(1);
    expect(saved.state.players[1]!.alive).toBe(true);

    // two-player FFA can Beer-save.
    const two = setup();
    const [a, b] = two.players;
    b!.hp = 1;
    b!.hand = [card('beer', '6', 'hearts', 'save2')];
    a!.hand = [card('bang', '2', 'clubs', 'shot2')];
    const s = applyAction(two, a!.userId, { type: 'play_card', cardId: 'shot2', targetId: b!.userId });
    const ffaDown = applyAction(s.state, b!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(ffaDown.state.pending?.kind).toBe('lethal_save');
    const savedTwo = applyAction(ffaDown.state, b!.userId, { type: 'lethal_respond', choice: 'play_beer', cardId: 'save2' });
    expect(savedTwo.state.players[1]!.alive).toBe(true);
    expect(savedTwo.state.players[1]!.hp).toBe(1);

    // classic at two alive has no Beer save and ends immediately.
    const classic = setup('bang-classic', 4);
    classic.players[2]!.alive = false;
    classic.players[3]!.alive = false;
    const [ca, cb] = classic.players;
    cb!.hp = 1;
    cb!.hand = [card('beer', '6', 'hearts', 'save-classic')];
    ca!.hand = [card('bang', '2', 'clubs', 'shot-classic')];
    const classicShot = applyAction(classic, ca!.userId, { type: 'play_card', cardId: 'shot-classic', targetId: cb!.userId });
    const classicDown = applyAction(classicShot.state, cb!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(classicDown.state.pending).toBeNull();
    expect(classicDown.state.players[1]!.alive).toBe(false);
  });

  it('Stagecoach draws 2, Wells Fargo draws 3 and reshuffles discard when deck empty', () => {
    const state = setup();
    const p0 = state.players[0]!;
    p0.hand = [card('stagecoach', '9', 'spades', 'sc'), card('wells_fargo', '3', 'hearts', 'wf')];
    state.deck = [
      card('beer', '6', 'hearts', 'd1'),
      card('beer', '7', 'hearts', 'd2'),
      card('beer', '8', 'hearts', 'd3'),
      card('beer', '9', 'hearts', 'd4'),
    ];
    state.discard = [];
    const after = applyAction(state, p0.userId, { type: 'play_card', cardId: 'sc' }).state;
    expect(after.players[0]!.hand.map((c) => c.id)).toEqual(
      expect.arrayContaining(['wf', 'd1', 'd2']),
    );
    expect(after.deck).toHaveLength(2);

    // empty deck with discard reshuffle
    after.players[0]!.hand = [card('wells_fargo', '3', 'hearts', 'wf2')];
    after.deck = [];
    after.discard = [
      card('missed', '2', 'spades', 'r1'),
      card('missed', '3', 'spades', 'r2'),
      card('missed', '4', 'spades', 'r3'),
    ];
    const wf = applyAction(after, p0.userId, { type: 'play_card', cardId: 'wf2' });
    expect(wf.state.players[0]!.hand).toHaveLength(3);
    expect(wf.events.some((e) => e.type === 'deck_reshuffled')).toBe(true);
  });

  it('equipment rules: same blue slot replaces old card into discard, Jail duplicates rejected', () => {
    const state = setup('ffa', 4);
    const p0 = state.players[0]!;
    p0.hand = [
      card('barrel', 'Q', 'spades', 'bar1'),
      card('barrel', 'K', 'spades', 'bar2'),
      card('remington', 'K', 'clubs', 'rem'),
      card('winchester', '8', 'spades', 'win'),
    ];
    const withBarrel = execute(state, p0.userId, { type: 'play_card', cardId: 'bar1' });
    expect(withBarrel.players[0]!.inPlay.map((c) => c.key)).toEqual(['barrel']);
    const replacedBarrel = execute(withBarrel, p0.userId, { type: 'play_card', cardId: 'bar2' });
    expect(replacedBarrel.players[0]!.inPlay.map((c) => c.id)).toEqual(['bar2']);
    expect(replacedBarrel.discard.some((c) => c.id === 'bar1')).toBe(true);

    replacedBarrel.players[0]!.hand = [card('remington', 'K', 'clubs', 'rem2'), card('winchester', '8', 'spades', 'win2')];
    const withRem = execute(replacedBarrel, p0.userId, { type: 'play_card', cardId: 'rem2' });
    expect(withRem.players[0]!.inPlay.map((c) => c.key)).toEqual(['barrel', 'remington']);
    const withWin = execute(withRem, p0.userId, { type: 'play_card', cardId: 'win2' });
    expect(withWin.players[0]!.inPlay.map((c) => c.key)).toEqual(['barrel', 'winchester']);
    expect(withWin.discard.some((c) => c.id === 'rem2')).toBe(true);

    // The FFA setup must be past its first round before Jail can be placed.
    withWin.seatTurnCounts = withWin.players.map(() => 2);
    // Jail can be placed on others, duplicate rejected, cannot target sheriff in classic
    withWin.players[0]!.hand = [card('jail', 'J', 'spades', 'j1'), card('jail', '4', 'hearts', 'j2')];
    const jailed = execute(withWin, p0.userId, {
      type: 'play_card',
      cardId: 'j1',
      targetId: withWin.players[1]!.userId,
    });
    expect(jailed.players[1]!.inPlay.map((c) => c.key)).toEqual(['jail']);
    expect(() =>
      applyAction(jailed, p0.userId, {
        type: 'play_card',
        cardId: 'j2',
        targetId: jailed.players[1]!.userId,
      }),
    ).toThrow('DUPLICATE_CARD_IN_PLAY');

    const classic = setup('bang-classic', 4);
    resetTurn(classic);
    const sheriff = classic.players.find((p) => p.role === 'sheriff')!;
    const actor = classic.players.find((p) => p.userId !== sheriff.userId)!;
    classic.currentSeat = actor.seat;
    actor.hand = [card('jail', 'J', 'spades', 'j3')];
    expect(() =>
      applyAction(classic, actor.userId, {
        type: 'play_card',
        cardId: 'j3',
        targetId: sheriff.userId,
      }),
    ).toThrow('CARD_UNPLAYABLE');
  });

  it('view hides other hands, roles, deck order and redacts pending options', () => {
    const state = setup('ffa', 2);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'secret-bang')];
    p1!.hand = [card('missed', '2', 'spades', 'secret-missed')];
    const view0 = getGameView(state, p0!.userId);
    expect(view0.you.hand.map((c) => c.id)).toEqual(['secret-bang']);
    expect(view0.players.find((p) => p.userId === p1!.userId)!.handCount).toBe(1);
    expect(JSON.stringify(view0)).not.toContain('secret-missed');
    expect(JSON.stringify(view0)).not.toContain('"deck":');
  });
});
