import { describe, expect, it } from 'vitest';
import { applyAction, filterEventsForUser, getGameView } from '../index';
import { card, createPlayState, execute, resetTurn } from './testUtils';

describe('base character abilities', () => {
  it('Bart Cassidy draws a card each time he loses a life point', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['bart-cassidy'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'bart-shot')];
    p1!.hp = 2;
    p1!.maxHp = 4;
    p1!.hand = [];
    state.deck = [card('beer', '6', 'hearts', 'bart-draw'), card('beer', '7', 'hearts', 'x')];

    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'bart-shot',
      targetId: p1!.userId,
    });
    const hit = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(1);
    expect(hit.state.players[1]!.hand.map((c) => c.id)).toEqual(['bart-draw']);

    // lethal damage: Bart draws before lethal-save check, and can use drawn Beer
    hit.state.players[0]!.hand = [card('bang', '3', 'clubs', 'bart-shot2')];
    hit.state.players[0]!.bangUsedThisTurn = 0;
    hit.state.players[1]!.hp = 1;
    hit.state.players[1]!.hand = [];
    hit.state.deck = [card('beer', '8', 'hearts', 'bart-save')];
    const shot2 = applyAction(hit.state, p0!.userId, {
      type: 'play_card',
      cardId: 'bart-shot2',
      targetId: p1!.userId,
    });
    const lethal = applyAction(shot2.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(lethal.state.players[1]!.hand.map((c) => c.id)).toEqual(['bart-save']);
    expect(lethal.state.pending).toMatchObject({ kind: 'lethal_save', playerId: p1!.userId });
  });

  it('Black Jack reveals the second drawn card and draws an extra card on red', () => {
    const redSecond = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['black-jack'], ['plain-0']],
      topAfterDeal: [
        card('missed', '2', 'clubs', 'bj1'),
        card('missed', '3', 'hearts', 'bj2'),
        card('missed', '4', 'clubs', 'bj3'),
      ],
    });
    expect(redSecond.turnStep).toBe('play');
    expect(redSecond.players[0]!.hand.map((c) => c.id)).toEqual(
      expect.arrayContaining(['bj1', 'bj2', 'bj3']),
    );
    expect(redSecond.players[0]!.hand).toHaveLength(8);

    const blackSecond = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['black-jack'], ['plain-0']],
      topAfterDeal: [
        card('missed', '2', 'hearts', 'bb1'),
        card('missed', '3', 'clubs', 'bb2'),
        card('missed', '4', 'clubs', 'bb3'),
      ],
    });
    expect(blackSecond.players[0]!.hand).toHaveLength(7);
    expect(blackSecond.deck[0]!.id).toBe('bb3');
  });

  it('Black Jack reveals the second drawn card publicly to every player', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['black-jack']],
    });
    resetTurn(state, 0);
    const [p0, p1] = state.players;
    p0!.hand = [];
    p1!.hand = [];
    state.deck = [
      card('missed', '2', 'clubs', 'bj-first'),
      card('beer', '6', 'hearts', 'bj-second'),
      card('missed', '3', 'clubs', 'bj-extra'),
    ];
    const result = applyAction(state, p0!.userId, { type: 'end_turn' });
    const reveal = result.events.find((event) => event.type === 'card_revealed' && event.reason === 'black-jack');
    expect(reveal?.visibility).toBe('public');
    expect((reveal?.card as { id?: string } | undefined)?.id).toBe('bj-second');
    for (const player of result.state.players) {
      const visible = filterEventsForUser(result.events, player.userId)
        .filter((event) => event.type === 'card_revealed' && event.reason === 'black-jack');
      expect(visible).toHaveLength(1);
      expect((visible[0]?.card as { id?: string } | undefined)?.id).toBe('bj-second');
    }
    expect(result.state.players[1]!.hand.map((cardItem) => cardItem.id)).toEqual(['bj-first', 'bj-second', 'bj-extra']);
  });

  it('Calamity Janet can play Missed as Bang (counting toward limit) and Bang as Missed', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['calamity-janet'], ['plain-0']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('missed', '2', 'spades', 'cj-m1'), card('missed', '3', 'spades', 'cj-m2')];
    p1!.hp = 5;
    p1!.hand = [];
    const first = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'cj-m1',
      targetId: p1!.userId,
    });
    expect(first.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p1!.userId });
    const hit = applyAction(first.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(4);
    expect(() =>
      applyAction(hit.state, p0!.userId, {
        type: 'play_card',
        cardId: 'cj-m2',
        targetId: p1!.userId,
      }),
    ).toThrow('BANG_LIMIT');

    const reversed = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['calamity-janet']],
    });
    resetTurn(reversed);
    const [r0, r1] = reversed.players;
    r0!.hand = [card('bang', '2', 'clubs', 'cj-shot')];
    r1!.hand = [card('bang', '3', 'clubs', 'cj-bang-as-missed')];
    r1!.hp = 5;
    const shot = applyAction(reversed, r0!.userId, {
      type: 'play_card',
      cardId: 'cj-shot',
      targetId: r1!.userId,
    });
    const dodge = applyAction(shot.state, r1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'cj-bang-as-missed',
    });
    expect(dodge.state.pending).toBeNull();
    expect(dodge.state.players[1]!.hp).toBe(5);
  });

  it('El Gringo steals a random card from the damaging player per life lost', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['el-gringo'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'eg-shot'), card('beer', '6', 'hearts', 'eg-steal')];
    p1!.hp = 2;
    p1!.maxHp = 4;
    p1!.hand = [];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'eg-shot',
      targetId: p1!.userId,
    });
    const hit = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(1);
    expect(hit.state.players[0]!.hand).toHaveLength(0);
    expect(hit.state.players[1]!.hand.map((c) => c.id)).toEqual(['eg-steal']);
  });

  it('Jesse Jones may steal the first draw from another player then draws the second from deck', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['jesse-jones'], ['plain-0'], ['plain-2']],
      topAfterDeal: [card('beer', '6', 'hearts', 'jesse-top')],
    });
    expect(state.pending).toMatchObject({
      kind: 'jesse_source',
      playerId: state.players[0]!.userId,
    });
    const p0 = state.players[0]!;
    const p1 = state.players[1]!;
    const beforeP1 = p1.hand.length;
    const stolenFrom = execute(state, p0.userId, { type: 'jesse_source', source: p1.userId });
    expect(stolenFrom.players[1]!.hand).toHaveLength(beforeP1 - 1);
    expect(stolenFrom.players[0]!.hand).toHaveLength(7);
    expect(stolenFrom.players[0]!.hand.some((c) => c.id === 'jesse-top')).toBe(true);
    expect(stolenFrom.pending).toBeNull();
    expect(stolenFrom.turnStep).toBe('play');
  });

  it('Jourdonnais has an innate Barrel and can stack it with a real Barrel', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['jourdonnais']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'j-shot')];
    p1!.hand = [];
    state.deck = [card('missed', '2', 'hearts', 'j-heart')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'j-shot',
      targetId: p1!.userId,
    });
    const barrel = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
    });
    expect(barrel.state.pending).toBeNull();
    expect(barrel.state.players[1]!.hp).toBe(5);
    expect(barrel.events.some((e) => e.type === 'bang_canceled')).toBe(true);

    // two barrels: innate fails, real barrel succeeds
    const stacked = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['jourdonnais']],
    });
    resetTurn(stacked);
    const [s0, s1] = stacked.players;
    s0!.hand = [card('bang', '2', 'clubs', 'j-shot2')];
    s1!.hand = [card('missed', '3', 'spades', 'j-missed')];
    s1!.inPlay = [card('barrel', 'Q', 'spades', 'j-barrel')];
    stacked.deck = [
      card('missed', '4', 'clubs', 'j-fail'),
      card('missed', '5', 'hearts', 'j-success'),
    ];
    const shot2 = applyAction(stacked, s0!.userId, {
      type: 'play_card',
      cardId: 'j-shot2',
      targetId: s1!.userId,
    });
    const failed = applyAction(shot2.state, s1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'innate',
    });
    expect(failed.state.pending).toMatchObject({ kind: 'bang_respond', playerId: s1!.userId });
    expect((failed.state.pending as { barrelsUsed: string[] }).barrelsUsed).toEqual(['innate']);
    const success = applyAction(failed.state, s1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'j-barrel',
    });
    expect(success.state.pending).toBeNull();
    expect(success.state.players[1]!.hp).toBe(5);
  });

  it('Kit Carlson looks at top 3, picks 2, returns the leftover to top and keeps options hidden', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['kit-carlson'], ['plain-0']],
      topAfterDeal: [
        card('beer', '6', 'hearts', 'k1'),
        card('beer', '7', 'hearts', 'k2'),
        card('beer', '8', 'hearts', 'k3'),
      ],
    });
    expect(state.pending).toMatchObject({
      kind: 'kit_choose',
      playerId: state.players[0]!.userId,
      chooseCount: 2,
    });
    const p0 = state.players[0]!;
    const p1 = state.players[1]!;
    const otherView = getGameView(state, p1.userId);
    expect(otherView.pending).toEqual({ kind: 'kit_choose', playerId: p0.userId });
    expect(JSON.stringify(otherView)).not.toContain('k1');

    expect(() =>
      applyAction(state, p0.userId, { type: 'kit_choose', cardIds: ['k1'] }),
    ).toThrow('INVALID_CARDS');
    const chosen = applyAction(state, p0.userId, { type: 'kit_choose', cardIds: ['k1', 'k3'] });
    expect(chosen.state.pending).toBeNull();
    expect(chosen.state.turnStep).toBe('play');
    expect(chosen.state.players[0]!.hand.map((c) => c.id)).toEqual(
      expect.arrayContaining(['k1', 'k3']),
    );
    expect(chosen.state.deck[0]!.id).toBe('k2');
    expect(chosen.state.players[0]!.hand).toHaveLength(7);
  });

  it('Lucky Duke flips two draw! cards and chooses the preferred result; both discarded', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['plain-0'], ['lucky-duke']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'ld-shot')];
    p1!.hand = [];
    p1!.inPlay = [card('barrel', 'Q', 'spades', 'ld-barrel')];
    state.deck = [
      card('missed', '3', 'spades', 'ld-fail'),
      card('missed', '5', 'hearts', 'ld-win'),
    ];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'ld-shot',
      targetId: p1!.userId,
    });
    const attempt = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'ld-barrel',
    });
    expect(attempt.state.pending).toMatchObject({
      kind: 'bang_respond',
      playerId: p1!.userId,
      lucky: { outcomes: [false, true] },
    });
    const chosen = applyAction(attempt.state, p1!.userId, {
      type: 'lucky_duke_choice',
      cardId: 'ld-win',
    });
    expect(chosen.state.pending).toBeNull();
    expect(chosen.state.players[1]!.hp).toBe(5);
    const remainingCards = [...chosen.state.deck, ...chosen.state.discard].map((c) => c.id);
    expect(remainingCards).toEqual(expect.arrayContaining(['ld-fail', 'ld-win']));
  });

  it('Paul Regret adds 1 distance and Rose Doolan reduces distance by 1', () => {
    const withPaul = createPlayState({
      mode: 'ffa',
      playerCount: 4,
      chars: [['plain-0'], ['plain-1'], ['paul-regret'], ['plain-3']],
    });
    resetTurn(withPaul);
    const [p0, , p2] = withPaul.players;
    p0!.hand = [card('bang', '2', 'clubs', 'p-shot')];
    p0!.inPlay = [card('schofield', 'J', 'clubs', 'p-sch')];
    p2!.hand = [];
    expect(() =>
      applyAction(withPaul, p0!.userId, {
        type: 'play_card',
        cardId: 'p-shot',
        targetId: p2!.userId,
      }),
    ).toThrow('OUT_OF_RANGE');
    p0!.inPlay = [card('remington', 'K', 'clubs', 'p-rem')];
    const withRemington = withPaul;
    const reachable = applyAction(withRemington, p0!.userId, {
      type: 'play_card',
      cardId: 'p-shot',
      targetId: p2!.userId,
    });
    expect(reachable.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p2!.userId });

    const withRose = createPlayState({
      mode: 'ffa',
      playerCount: 4,
      chars: [['rose-doolan'], ['plain-1'], ['plain-2'], ['plain-3']],
    });
    resetTurn(withRose);
    const [r0, , r2] = withRose.players;
    r0!.hand = [card('bang', '2', 'clubs', 'r-shot')];
    r2!.hand = [];
    const roseShot = applyAction(withRose, r0!.userId, {
      type: 'play_card',
      cardId: 'r-shot',
      targetId: r2!.userId,
    });
    expect(roseShot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: r2!.userId });
  });

  it('Sid Ketchum discards 2 cards to heal, both in play phase and as lethal save', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['sid-ketchum'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hp = 3;
    p0!.maxHp = 5;
    p0!.hand = [
      card('beer', '6', 'hearts', 'sid-a'),
      card('beer', '7', 'hearts', 'sid-b'),
      card('missed', '2', 'spades', 'sid-c'),
    ];
    const healed = applyAction(state, p0!.userId, { type: 'sid_heal', cardIds: ['sid-a', 'sid-b'] }).state;
    expect(healed.players[0]!.hp).toBe(4);
    expect(healed.players[0]!.hand.map((c) => c.id)).toEqual(['sid-c']);
    expect(() =>
      applyAction(healed, p0!.userId, { type: 'sid_heal', cardIds: ['sid-c', 'nope'] }),
    ).toThrow();

    const lethal = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['sid-ketchum'], ['plain-1'], ['plain-2']],
    });
    resetTurn(lethal, 1);
    const [l0, l1] = lethal.players;
    l0!.hp = 1;
    l0!.maxHp = 5;
    l0!.hand = [card('beer', '8', 'hearts', 'sid-x'), card('missed', '3', 'spades', 'sid-y')];
    l1!.hand = [card('bang', '2', 'clubs', 'sid-shot')];
    const shot = applyAction(lethal, l1!.userId, {
      type: 'play_card',
      cardId: 'sid-shot',
      targetId: l0!.userId,
    });
    const down = applyAction(shot.state, l0!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(down.state.pending).toMatchObject({ kind: 'lethal_save', playerId: l0!.userId });
    const saved = applyAction(down.state, l0!.userId, {
      type: 'lethal_respond',
      choice: 'sid_heal',
      cardIds: ['sid-x', 'sid-y'],
    });
    expect(saved.state.players[0]!.alive).toBe(true);
    expect(saved.state.players[0]!.hp).toBe(1);
    expect(saved.state.pending).toBeNull();
  });

  it('Slab the Killer requires 2 Missed! (Barrel counts as one)', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['slab-the-killer'], ['plain-0']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'slab-shot')];
    p1!.hand = [card('missed', '2', 'spades', 'm1'), card('missed', '3', 'spades', 'm2')];
    p1!.hp = 5;
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'slab-shot',
      targetId: p1!.userId,
    });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2 });
    const one = applyAction(shot.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'm1',
    });
    expect(one.state.pending).toMatchObject({ kind: 'bang_respond', missesSoFar: 1 });
    const hit = applyAction(one.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(4);

    const cancelState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['slab-the-killer'], ['plain-0']],
    });
    resetTurn(cancelState);
    const [c0, c1] = cancelState.players;
    c0!.hand = [card('bang', '3', 'clubs', 'slab-shot2')];
    c1!.hand = [card('missed', '4', 'spades', 'n1'), card('missed', '5', 'spades', 'n2')];
    c1!.hp = 5;
    const shot2 = applyAction(cancelState, c0!.userId, {
      type: 'play_card',
      cardId: 'slab-shot2',
      targetId: c1!.userId,
    });
    const a = applyAction(shot2.state, c1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'n1',
    });
    const b = applyAction(a.state, c1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'n2',
    });
    expect(b.state.pending).toBeNull();
    expect(b.state.players[1]!.hp).toBe(5);

    // Barrel counts as one Missed; then one Missed cancels
    const barrelState = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['slab-the-killer'], ['plain-0']],
    });
    resetTurn(barrelState);
    const [b0, b1] = barrelState.players;
    b0!.hand = [card('bang', '4', 'clubs', 'slab-shot3')];
    b1!.hand = [card('missed', '6', 'spades', 'bm1')];
    b1!.inPlay = [card('barrel', 'Q', 'spades', 'bbarrel')];
    b1!.hp = 5;
    barrelState.deck = [card('missed', '7', 'hearts', 'bbarrel-heart')];
    const shot3 = applyAction(barrelState, b0!.userId, {
      type: 'play_card',
      cardId: 'slab-shot3',
      targetId: b1!.userId,
    });
    const barrelHit = applyAction(shot3.state, b1!.userId, {
      type: 'bang_respond',
      choice: 'use_barrel',
      cardId: 'bbarrel',
    });
    expect(barrelHit.state.pending).toMatchObject({ kind: 'bang_respond', missesSoFar: 1 });
    const finalMissed = applyAction(barrelHit.state, b1!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'bm1',
    });
    expect(finalMissed.state.pending).toBeNull();
    expect(finalMissed.state.players[1]!.hp).toBe(5);
  });

  it('Suzy Lafayette draws when her hand becomes empty (own play and opponent discard)', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['suzy-lafayette'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [p0] = state.players;
    p0!.hp = 3;
    p0!.maxHp = 5;
    p0!.hand = [card('beer', '6', 'hearts', 'suzy-beer')];
    state.deck = [card('missed', '2', 'spades', 'suzy-draw'), card('missed', '3', 'spades', 'x')];
    const played = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'suzy-beer' }).state;
    expect(played.players[0]!.hand.map((c) => c.id)).toEqual(['suzy-draw']);
    expect(played.players[0]!.hp).toBe(4);

    const stolen = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['suzy-lafayette'], ['plain-1'], ['plain-2']],
    });
    resetTurn(stolen, 1);
    const [s0, s1] = stolen.players;
    s0!.hand = [card('beer', '7', 'hearts', 'suzy-last')];
    s1!.hand = [card('cat_balou', '9', 'diamonds', 'suzy-cb')];
    stolen.deck = [card('missed', '4', 'spades', 'suzy-redraw')];
    const discard = applyAction(stolen, s1!.userId, {
      type: 'play_card',
      cardId: 'suzy-cb',
      targetId: s0!.userId,
      targetMode: 'hand',
    }).state;
    expect(discard.players[0]!.hand.map((c) => c.id)).toEqual(['suzy-redraw']);
  });

  it('Suzy Lafayette draws when she discards her last hand card at end of turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['suzy-lafayette'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const p0 = state.players[0]!;
    p0.hp = 1;
    p0.maxHp = 5;
    p0.hand = [card('beer', '6', 'hearts', 'suzy-last-limit')];
    state.deck = [card('missed', '2', 'spades', 'suzy-limit-draw'), card('missed', '3', 'spades', 'x')];
    state.pending = { kind: 'discard_excess', playerId: p0.userId, count: 1 };
    const after = applyAction(state, p0.userId, {
      type: 'discard_cards',
      cardIds: ['suzy-last-limit'],
    }).state;
    expect(after.players[0]!.hand.map((c) => c.id)).toEqual(['suzy-limit-draw']);
    expect(after.pending).toBeNull();
    expect(after.currentSeat).toBe(1);
  });

  it('Suzy Lafayette waits for Duel to finish before drawing after playing her last card', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['suzy-lafayette'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('duel', 'Q', 'diamonds', 'suzy-duel')];
    p1!.hand = [];
    p1!.hp = 4;
    p1!.maxHp = 5;
    state.deck = [card('missed', '2', 'spades', 'suzy-duel-draw'), card('missed', '3', 'spades', 'x')];
    const started = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'suzy-duel',
      targetId: p1!.userId,
    });
    expect(started.state.pending).toMatchObject({ kind: 'duel', playerId: p1!.userId });
    expect(started.state.players[0]!.hand).toHaveLength(0);
    const ended = applyAction(started.state, p1!.userId, {
      type: 'duel_choice',
      choice: 'take_damage',
    });
    expect(ended.state.pending).toBeNull();
    expect(ended.state.players[1]!.hp).toBe(3);
    expect(ended.state.players[0]!.hand.map((c) => c.id)).toEqual(['suzy-duel-draw']);
  });

  it('Suzy Lafayette does not draw mid-Duel when discarding her last Bang!', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['suzy-lafayette'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('duel', 'Q', 'diamonds', 'other-duel')];
    p1!.hand = [card('bang', '2', 'clubs', 'suzy-duel-bang')];
    p1!.hp = 4;
    p1!.maxHp = 5;
    state.deck = [card('missed', '2', 'spades', 'suzy-duel-answer'), card('missed', '3', 'spades', 'x')];
    const started = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'other-duel',
      targetId: p1!.userId,
    });
    const answered = applyAction(started.state, p1!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'suzy-duel-bang',
    });
    expect(answered.state.pending).toMatchObject({ kind: 'duel', playerId: p0!.userId });
    expect(answered.state.players[1]!.hand).toHaveLength(0);
    const ended = applyAction(answered.state, p0!.userId, {
      type: 'duel_choice',
      choice: 'take_damage',
    });
    expect(ended.state.pending).toBeNull();
    expect(ended.state.players[1]!.hand.map((c) => c.id)).toEqual(['suzy-duel-answer']);
  });

  it('Suzy Lafayette does not draw when Duel damage is lethal', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['suzy-lafayette'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('duel', 'Q', 'diamonds', 'lethal-duel'), card('bang', '3', 'clubs', 'lethal-bang')];
    p1!.hand = [card('bang', '2', 'clubs', 'lethal-suzy-bang')];
    p1!.hp = 1;
    p1!.maxHp = 5;
    state.deck = [card('missed', '2', 'spades', 'lethal-draw'), card('missed', '3', 'spades', 'x')];
    const started = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'lethal-duel',
      targetId: p1!.userId,
    });
    const answered = applyAction(started.state, p1!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'lethal-suzy-bang',
    });
    expect(answered.state.players[1]!.hand).toHaveLength(0);
    const next = applyAction(answered.state, p0!.userId, {
      type: 'duel_choice',
      choice: 'discard_bang',
      cardId: 'lethal-bang',
    });
    const eliminated = applyAction(next.state, p1!.userId, {
      type: 'duel_choice',
      choice: 'take_damage',
    });
    expect(eliminated.state.players[1]!.alive).toBe(false);
    expect(eliminated.state.players[1]!.hand).toHaveLength(0);
  });

  it('Vulture Sam takes eliminated player cards before they are discarded', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['vulture-sam'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'vs-shot')];
    p1!.hand = [];
    p2!.hp = 1;
    p2!.hand = [card('beer', '6', 'hearts', 'vs-a'), card('beer', '7', 'hearts', 'vs-b')];
    p2!.inPlay = [card('barrel', 'Q', 'spades', 'vs-c')];
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'vs-shot',
      targetId: p2!.userId,
    });
    const down = applyAction(shot.state, p2!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(down.state.pending).toMatchObject({ kind: 'lethal_save', playerId: p2!.userId });
    const res = applyAction(down.state, p2!.userId, {
      type: 'lethal_respond',
      choice: 'pass',
    });
    expect(res.state.players[2]!.alive).toBe(false);
    expect(res.state.players[2]!.hand).toHaveLength(0);
    expect(res.state.players[2]!.inPlay).toHaveLength(0);
    expect(res.state.players[0]!.hand.map((c) => c.id)).toEqual(
      expect.arrayContaining(['vs-a', 'vs-b', 'vs-c']),
    );
    // victim cards (3) + FFA elimination reward (3) = 6
    expect(res.state.players[0]!.hand).toHaveLength(6);
    void p1;
  });

  it('Willy the Kid can play any number of Bang! cards', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['willy-the-kid'], ['plain-0']],
    });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'w1'), card('bang', '3', 'clubs', 'w2')];
    p1!.hp = 5;
    p1!.hand = [];
    const first = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'w1',
      targetId: p1!.userId,
    });
    const hit1 = applyAction(first.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    const second = applyAction(hit1.state, p0!.userId, {
      type: 'play_card',
      cardId: 'w2',
      targetId: p1!.userId,
    });
    const hit2 = applyAction(second.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit2.state.players[1]!.hp).toBe(3);
  });

  it('FFA Turbo uses min HP + 1, both abilities, and asks which exclusive draw modifier to use', () => {
    const state = createPlayState({
      mode: 'ffa-turbo',
      playerCount: 2,
      chars: [['black-jack', 'kit-carlson'], ['plain-0']],
      topAfterDeal: [
        card('missed', '2', 'clubs', 't1'),
        card('missed', '3', 'hearts', 't2'),
        card('missed', '4', 'clubs', 't3'),
      ],
    });
    expect(state.players[0]!.maxHp).toBe(5);
    expect(state.pending).toMatchObject({
      kind: 'draw_modifier_choice',
      playerId: state.players[0]!.userId,
      modifiers: ['black-jack', 'kit-carlson'],
    });
    const p0 = state.players[0]!;
    expect(() =>
      applyAction(state, p0.userId, { type: 'choose_draw_modifier', modifier: 'pedro-ramirez' }),
    ).toThrow();
    const bj = applyAction(state, p0.userId, {
      type: 'choose_draw_modifier',
      modifier: 'black-jack',
    });
    expect(bj.state.pending).toBeNull();
    expect(bj.state.turnStep).toBe('play');
    expect(bj.state.players[0]!.hand).toHaveLength(8);

    const combo = createPlayState({
      mode: 'ffa-turbo',
      playerCount: 2,
      chars: [['slab-the-killer', 'calamity-janet'], ['plain-0']],
    });
    resetTurn(combo);
    const [c0, c1] = combo.players;
    c0!.hand = [card('missed', '2', 'spades', 'combo-missed')];
    c1!.hand = [];
    c1!.hp = 5;
    const shot = applyAction(combo, c0!.userId, {
      type: 'play_card',
      cardId: 'combo-missed',
      targetId: c1!.userId,
    });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 1 });
  });
});
