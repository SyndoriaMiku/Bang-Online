import { describe, expect, it } from 'vitest';
import { createPlayState, resetTurn, card, execute } from './testUtils';
import { applyAction } from '../index';

describe('Dodge City cards', () => {
  it('adds a 40-card Dodge City deck and shuffles it into the shared deck when selected', async () => {
    const { createDodgeCityDeck, createDeckForPacks, createGame, BASE_CHARACTERS } = await import('../index');
    const dc = createDodgeCityDeck();
    expect(dc).toHaveLength(40);
    expect(new Set(dc.map((c) => c.id)).size).toBe(40);
    const counts: Record<string, number> = {};
    for (const c of dc) counts[c.key] = (counts[c.key] ?? 0) + 1;
    expect(counts).toMatchObject({ bang: 4, beer: 2, dodge: 2, iron_plate: 2, silver: 1, howitzer: 1 });
    expect(createDeckForPacks(['basic'])).toHaveLength(80);
    expect(createDeckForPacks(['basic', 'dodge-city'])).toHaveLength(120);

    const state = createGame({
      mode: 'ffa',
      players: [{ userId: 'a', username: 'a' }, { userId: 'b', username: 'b' }],
      seed: 1,
      selectedPacks: ['basic', 'dodge-city'],
      characterPool: BASE_CHARACTERS,
    });
    expect(state.selectedPacks).toEqual(['basic', 'dodge-city']);
    expect(state.deck).toHaveLength(120);
  });

  it('allows 8 players in Classic only with Dodge City and deals 8-player roles', async () => {
    const { createGame } = await import('../index');
    const players = Array.from({ length: 8 }, (_, i) => ({ userId: `p${i}`, username: `p${i}` }));
    const characterPool = Array.from({ length: 24 }, (_, i) => ({ id: `c${i}`, name: `c${i}`, hp: 4 }));
    expect(() => createGame({ mode: 'bang-classic', players, seed: 1, characterPool })).toThrow('INVALID_PLAYER_COUNT');
    const state = createGame({
      mode: 'bang-classic', players, seed: 1, characterPool, selectedPacks: ['basic', 'dodge-city'],
    });
    expect(state.players).toHaveLength(8);
    const roles = state.players.map((p) => p.role);
    expect(roles.filter((r) => r === 'sheriff')).toHaveLength(1);
    expect(roles.filter((r) => r === 'deputy')).toHaveLength(2);
    expect(roles.filter((r) => r === 'outlaw')).toHaveLength(3);
    expect(roles.filter((r) => r === 'renegade')).toHaveLength(2);
  });

  it('enforces the five blue slots and Silver/Hideout distance effects', () => {
    const fresh = createPlayState({ mode: 'ffa', playerCount: 4 });
    resetTurn(fresh);
    const q0 = fresh.players[0]!;
    q0.hand = [
      card('scope', 'A', 'spades', 'sc'),
      card('silver', '10', 'diamonds', 'sv'),
      card('mustang', '8', 'hearts', 'mu'),
      card('hideout', 'K', 'diamonds', 'hi'),
      card('remington', 'K', 'clubs', 'rm'),
      card('winchester', '8', 'spades', 'wn'),
    ];
    expect(() => applyAction(fresh, q0.userId, { type: 'play_card', cardId: 'sc' })).not.toThrow();
    let f = execute(fresh, q0.userId, { type: 'play_card', cardId: 'sc' });
    f = execute(f, q0.userId, { type: 'play_card', cardId: 'sv' });
    expect(f.players[0]!.inPlay.map((c) => c.key)).toEqual(['silver']);
    expect(f.discard.some((c) => c.id === 'sc')).toBe(true);
    f = execute(f, q0.userId, { type: 'play_card', cardId: 'mu' });
    f = execute(f, q0.userId, { type: 'play_card', cardId: 'hi' });
    expect(f.players[0]!.inPlay.map((c) => c.key)).toEqual(['silver', 'hideout']);
    expect(f.discard.some((c) => c.id === 'mu')).toBe(true);
    f = execute(f, q0.userId, { type: 'play_card', cardId: 'rm' });
    f = execute(f, q0.userId, { type: 'play_card', cardId: 'wn' });
    expect(f.players[0]!.inPlay.map((c) => c.key)).toEqual(['silver', 'hideout', 'winchester']);
    expect(f.discard.some((c) => c.id === 'rm')).toBe(true);

    // Silver lets seat 0 reach seat 2 at distance 1 with range 1.
    const silverState = createPlayState({ mode: 'ffa', playerCount: 4 });
    resetTurn(silverState);
    const s0 = silverState.players[0]!;
    s0.inPlay = [card('silver', '10', 'diamonds', 'sv0')];
    s0.hand = [card('bang', '2', 'clubs', 'b0')];
    const shot = applyAction(silverState, s0.userId, { type: 'play_card', cardId: 'b0', targetId: silverState.players[2]!.userId });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', playerId: silverState.players[2]!.userId });

    // Hideout protects its owner: seat 0 needs range 2 to reach seat 1.
    const hideState = createPlayState({ mode: 'ffa', playerCount: 4 });
    resetTurn(hideState);
    const h0 = hideState.players[0]!;
    hideState.players[1]!.inPlay = [card('hideout', 'K', 'diamonds', 'hi1')];
    h0.hand = [card('bang', '2', 'clubs', 'b1')];
    expect(() => applyAction(hideState, h0.userId, { type: 'play_card', cardId: 'b1', targetId: hideState.players[1]!.userId })).toThrow('OUT_OF_RANGE');
  });

  it('green cards are placed face up and active effects wait for owner next turn; can be used by playing from inPlay', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state);
    state.turnId = 10;
    const p0 = state.players[0]!;
    p0.hp = 2;
    p0.maxHp = 4;
    p0.hand = [card('canteen', '7', 'hearts', 'cant')];
    let s = execute(state, p0.userId, { type: 'play_card', cardId: 'cant' });
    expect(s.players[0]!.inPlay[0]).toMatchObject({ key: 'canteen', placedTurnId: 10 });
    expect(() => applyAction(s, p0.userId, { type: 'play_card', cardId: 'cant' })).toThrow('CARD_UNPLAYABLE');
    s.turnId = 11;
    s = execute(s, p0.userId, { type: 'play_card', cardId: 'cant' });
    expect(s.players[0]!.hp).toBe(3);
    expect(s.players[0]!.inPlay).toHaveLength(0);
    expect(s.discard.some((c) => c.id === 'cant')).toBe(true);
  });

  it('green reactive Missed cards can cancel BANG! out of turn after placement turn; Bible draws a card', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state);
    state.turnId = 5;
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'bg')];
    p1!.hand = [card('beer', '6', 'hearts', 'beer')];
    p1!.inPlay = [{ ...card('bible', '10', 'hearts', 'bible'), placedTurnId: 4 }];
    p1!.hp = 4; p1!.maxHp = 4;
    const shot = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'bg', targetId: p1!.userId });
    expect(shot.state.pending?.kind).toBe('bang_respond');
    const handBefore = shot.state.players[1]!.hand.length;
    const blocked = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'play_missed', cardId: 'bible' });
    expect(blocked.state.pending).toBeNull();
    expect(blocked.state.players[1]!.hp).toBe(4);
    expect(blocked.state.players[1]!.hand.length).toBe(handBefore + 1);
    expect(blocked.state.discard.some((c) => c.id === 'bible')).toBe(true);

    // Same-turn placement cannot be used reactively.
    const same = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(same);
    same.turnId = 5;
    const [a, b] = same.players;
    a!.hand = [card('bang', '3', 'clubs', 'bg2')];
    b!.inPlay = [{ ...card('sombrero', '7', 'clubs', 'som'), placedTurnId: 5 }];
    const shot2 = applyAction(same, a!.userId, { type: 'play_card', cardId: 'bg2', targetId: b!.userId });
    expect(() => applyAction(shot2.state, b!.userId, { type: 'bang_respond', choice: 'play_missed', cardId: 'som' })).toThrow('CARD_UNPLAYABLE');
  });

  it('Punch ignores the Bang! turn limit and Dodge cancels it and draws', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.bangUsedThisTurn = 1;
    p0!.hand = [card('punch', '10', 'spades', 'punch'), card('bang', '2', 'clubs', 'bg')];
    p1!.hand = [card('dodge', '7', 'diamonds', 'dodge')];
    const punched = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'punch', targetId: p1!.userId });
    expect(punched.state.pending?.kind).toBe('bang_respond');
    expect(() => applyAction(punched.state, p0!.userId, { type: 'play_card', cardId: 'bg', targetId: p1!.userId })).toThrow('NOT_YOUR_PENDING');
    const dodged = applyAction(punched.state, p1!.userId, { type: 'bang_respond', choice: 'play_missed', cardId: 'dodge' });
    expect(dodged.state.pending).toBeNull();
    expect(dodged.state.players[1]!.hand).toHaveLength(1);
    expect(dodged.state.players[1]!.hp).toBe(dodged.state.players[1]!.maxHp ?? 4);
    expect(() => applyAction(state, p0!.userId, { type: 'play_card', cardId: 'bg', targetId: p1!.userId })).toThrow('BANG_LIMIT');
  });

  it('Derringer deals a BANG! at distance 1 and draws a card; Howitzer hits all others', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state);
    state.turnId = 3;
    const [p0, p1, p2] = state.players;
    p0!.inPlay = [{ ...card('derringer', '7', 'spades', 'der'), placedTurnId: 2 }];
    p0!.hand = [];
    p1!.hp = 4; p1!.maxHp = 4; p2!.hp = 4; p2!.maxHp = 4;
    const used = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'der', targetId: p1!.userId });
    expect(used.state.players[0]!.hand).toHaveLength(1);
    expect(used.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p1!.userId });
    const hit = applyAction(used.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(hit.state.players[1]!.hp).toBe(3);

    const hstate = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(hstate);
    hstate.turnId = 3;
    const [h0, h1, h2] = hstate.players;
    h0!.inPlay = [{ ...card('howitzer', '9', 'spades', 'how'), placedTurnId: 2 }];
    h1!.hp = 4; h1!.maxHp = 4; h2!.hp = 4; h2!.maxHp = 4;
    let hs = applyAction(hstate, h0!.userId, { type: 'play_card', cardId: 'how' });
    expect(hs.state.pending).toMatchObject({ kind: 'bang_respond' });
    const first = hs.state.pending as any;
    hs = applyAction(hs.state, first.playerId, { type: 'bang_respond', choice: 'pass' });
    expect(hs.state.pending).toMatchObject({ kind: 'bang_respond' });
    const second = hs.state.pending as any;
    hs = applyAction(hs.state, second.playerId, { type: 'bang_respond', choice: 'pass' });
    expect(hs.state.players[1]!.hp + hs.state.players[2]!.hp).toBe(6);
  });

  it('cost cards require discarding another card and implement Tequila, Whisky, Rag Time, Springfield, Brawl', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state);
    state.turnId = 4;
    const [p0, p1, p2] = state.players;
    p0!.hp = 1; p0!.maxHp = 4;
    p0!.hand = [card('whisky', 'Q', 'hearts', 'whis'), card('beer', '6', 'hearts', 'cost')];
    expect(() => applyAction(state, p0!.userId, { type: 'play_card', cardId: 'whis' })).toThrow('INVALID_CARDS');
    const drunk = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'whis', discardCardId: 'cost' });
    expect(drunk.state.players[0]!.hp).toBe(3);
    expect(drunk.state.players[0]!.hand).toHaveLength(0);

    const tstate = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(tstate);
    const [t0, t1] = tstate.players;
    t0!.hp = 2; t0!.maxHp = 4;
    t0!.hand = [card('tequila', '9', 'clubs', 'teq'), card('beer', '6', 'hearts', 'tcost')];
    const healed = applyAction(tstate, t0!.userId, { type: 'play_card', cardId: 'teq', discardCardId: 'tcost', targetId: t1!.userId });
    expect(healed.state.players[1]!.hp).toBe(healed.state.players[1]!.maxHp ?? 4); // full HP target allowed, no heal
    expect(healed.state.players[0]!.hp).toBe(2);

    const rstate = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(rstate);
    rstate.turnId = 5;
    const [r0, r1] = rstate.players;
    r1!.inPlay = [{ ...card('iron_plate', 'A', 'diamonds', 'ip'), placedTurnId: 4 }];
    r0!.hand = [card('rag_time', '9', 'hearts', 'rag'), card('beer', '6', 'hearts', 'rcost')];
    const stolen = applyAction(rstate, r0!.userId, { type: 'play_card', cardId: 'rag', discardCardId: 'rcost', targetId: r1!.userId, targetMode: 'inPlay', targetCardId: 'ip' });
    expect(stolen.state.players[0]!.hand.some((c) => c.id === 'ip')).toBe(true);
    const stolenCard = stolen.state.players[0]!.hand.find((c) => c.id === 'ip')!;
    expect(stolenCard.placedTurnId).toBeUndefined();

    const sstate = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(sstate);
    const [s0, s1] = sstate.players;
    s1!.inPlay = [card('barrel', 'Q', 'spades', 'barrel')];
    s1!.hand = [card('missed', '2', 'spades', 'miss1')];
    s1!.hp = 4; s1!.maxHp = 4;
    s0!.hand = [card('springfield', 'K', 'spades', 'spring'), card('beer', '6', 'hearts', 'scost')];
    const spring = applyAction(sstate, s0!.userId, { type: 'play_card', cardId: 'spring', discardCardId: 'scost', targetId: s1!.userId });
    expect(spring.state.pending).toMatchObject({ kind: 'bang_respond', playerId: s1!.userId, requiresMisses: 1 });
    expect(spring.state.players[1]!.inPlay).toHaveLength(1);
    const springHit = applyAction(spring.state, s1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(springHit.state.players[1]!.hp).toBe(3);
  });

  it('Slab the Killer only requires 2 Missed for his named Bang! card, not other BANG!-symbol cards', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2, chars: [['slab-the-killer'], ['plain-1']] });
    resetTurn(state);
    const [p0, p1] = state.players;
    p1!.hp = 4; p1!.maxHp = 4;
    p0!.hand = [card('punch', '10', 'spades', 'slab-punch'), card('bang', '2', 'clubs', 'slab-bang')];
    const punched = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'slab-punch', targetId: p1!.userId });
    expect(punched.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 1 });
    const afterPunch = applyAction(punched.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(afterPunch.state.players[1]!.hp).toBe(3);
    const shot = applyAction(afterPunch.state, p0!.userId, { type: 'play_card', cardId: 'slab-bang', targetId: p1!.userId });
    expect(shot.state.pending).toMatchObject({ kind: 'bang_respond', requiresMisses: 2 });
  });

  it('Brawl makes the user choose hand or inPlay card discards target by target', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state);
    const [p0, p1, p2] = state.players;
    p1!.hand = [card('missed', '2', 'spades', 'm1')];
    p2!.hand = [card('beer', '6', 'hearts', 'b1')];
    p2!.inPlay = [card('barrel', 'Q', 'spades', 'bar2')];
    p0!.hand = [card('brawl', 'J', 'spades', 'brawl'), card('beer', '7', 'hearts', 'bcost')];
    let s = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'brawl', discardCardId: 'bcost' });
    // p1 has only hand -> auto-discard; p2 has inPlay -> pending choice for actor
    expect(s.state.pending).toMatchObject({ kind: 'brawl_choice', playerId: p0!.userId, targetId: p2!.userId });
    expect(s.state.players[1]!.hand).toHaveLength(0);
    s = applyAction(s.state, p0!.userId, { type: 'brawl_choice', targetMode: 'inPlay', targetCardId: 'bar2' });
    expect(s.state.pending).toBeNull();
    expect(s.state.players[2]!.inPlay).toHaveLength(0);
    expect(s.state.players[2]!.hand).toHaveLength(1);
  });

  it('Pony Express, Can Can, Conestoga and Canteen work from the table after placement turn', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state);
    state.turnId = 7;
    const [p0, p1] = state.players;
    p1!.inPlay = [card('barrel', 'Q', 'spades', 'bar')];
    p1!.hand = [card('missed', '2', 'spades', 'mh')];
    p0!.inPlay = [
      { ...card('pony_express', 'Q', 'diamonds', 'pony'), placedTurnId: 6 },
      { ...card('can_can', 'J', 'clubs', 'can'), placedTurnId: 6 },
      { ...card('can_can', 'J', 'clubs', 'can2'), placedTurnId: 6 },
      { ...card('conestoga', '9', 'diamonds', 'con'), placedTurnId: 6 },
    ];
    p0!.hand = [];
    let s = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'pony' });
    expect(s.state.players[0]!.hand).toHaveLength(3);
    s = applyAction(s.state, p0!.userId, { type: 'play_card', cardId: 'can', targetId: p1!.userId, targetMode: 'inPlay', targetCardId: 'bar' });
    expect(s.state.players[1]!.inPlay).toHaveLength(0);
    s = applyAction(s.state, p0!.userId, { type: 'play_card', cardId: 'can2', targetId: p1!.userId, targetMode: 'hand' });
    expect(s.state.players[1]!.hand).toHaveLength(0);
    expect(s.state.players[0]!.hand).toHaveLength(3);
    s.state.players[1]!.hand = [card('missed', '3', 'spades', 'mh2')];
    s = applyAction(s.state, p0!.userId, { type: 'play_card', cardId: 'con', targetId: p1!.userId, targetMode: 'hand' });
    expect(s.state.players[1]!.hand).toHaveLength(0);
    expect(s.state.players[0]!.hand).toHaveLength(4);
  });

  it('Knife, Pepperbox and Buffalo Rifle deal BANG! effects without counting the Bang! limit', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 4 });
    resetTurn(state);
    state.turnId = 6;
    const [p0, p1, p2, p3] = state.players;
    p0!.bangUsedThisTurn = 1;
    p0!.inPlay = [
      card('remington', 'K', 'clubs', 'remW'),
      { ...card('knife', '8', 'hearts', 'knife'), placedTurnId: 5 },
      { ...card('pepperbox', 'A', 'hearts', 'pepper'), placedTurnId: 5 },
      { ...card('buffalo_rifle', 'Q', 'clubs', 'buffalo'), placedTurnId: 5 },
    ];
    p1!.hp = 4; p1!.maxHp = 4; p2!.hp = 4; p2!.maxHp = 4; p3!.hp = 4; p3!.maxHp = 4;
    let s = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'knife', targetId: p1!.userId });
    s = applyAction(s.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(s.state.players[1]!.hp).toBe(3);
    s = applyAction(s.state, p0!.userId, { type: 'play_card', cardId: 'pepper', targetId: p2!.userId });
    s = applyAction(s.state, p2!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(s.state.players[2]!.hp).toBe(3);
    s = applyAction(s.state, p0!.userId, { type: 'play_card', cardId: 'buffalo', targetId: p3!.userId });
    s = applyAction(s.state, p3!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(s.state.players[3]!.hp).toBe(3);
    expect(s.state.players[0]!.bangUsedThisTurn).toBe(1);
  });

  it('Iron Plate, Sombrero and Ten Gallon Hat cancel a BANG! as Missed!', () => {
    for (const key of ['iron_plate', 'sombrero', 'ten_gallon_hat']) {
      const state = createPlayState({ mode: 'ffa', playerCount: 2 });
      resetTurn(state);
      state.turnId = 4;
      const [p0, p1] = state.players;
      p0!.hand = [card('bang', '2', 'clubs', `bg-${key}`)];
      p1!.inPlay = [{ ...card(key, '7', 'spades', `g-${key}`), placedTurnId: 3 }];
      const shot = applyAction(state, p0!.userId, { type: 'play_card', cardId: `bg-${key}`, targetId: p1!.userId });
      const blocked = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'play_missed', cardId: `g-${key}` });
      expect(blocked.state.pending).toBeNull();
      expect(blocked.state.players[1]!.hp).toBe(blocked.state.players[1]!.maxHp);
    }
  });

  it('Rag Time, Conestoga and Can Can may target the user themselves', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state);
    state.turnId = 8;
    const [p0, p1] = state.players;
    p0!.inPlay = [
      { ...card('can_can', 'J', 'clubs', 'selfCan'), placedTurnId: 7 },
      card('barrel', 'Q', 'spades', 'ownBarrel'),
    ];
    p0!.hand = [card('rag_time', '9', 'hearts', 'selfRag'), card('beer', '6', 'hearts', 'selfCost'), card('missed', '2', 'spades', 'selfThird')];
    let s = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'selfCan', targetId: p0!.userId, targetMode: 'inPlay', targetCardId: 'ownBarrel' });
    expect(s.state.players[0]!.inPlay).toHaveLength(0);
    expect(s.state.discard.some((c) => c.id === 'ownBarrel')).toBe(true);
    s = applyAction(s.state, p0!.userId, { type: 'play_card', cardId: 'selfRag', discardCardId: 'selfCost', targetId: p0!.userId, targetMode: 'hand' });
    expect(s.state.players[0]!.hand.some((c) => c.id === 'selfThird')).toBe(true);
    expect(p1).toBeDefined();
  });
});
