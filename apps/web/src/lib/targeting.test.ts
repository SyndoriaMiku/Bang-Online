import { describe, expect, it } from 'vitest';
import type { GameView, PublicPlayerView } from '@bang/game';
import { getBangRange, getPlayTargetCandidates, getSeatDistance, initialPlayTarget, requiresPlayerTarget } from './targeting';
import { card } from './testUtils';

function player(userId: string, seat: number, overrides: Partial<PublicPlayerView> = {}): PublicPlayerView {
  return {
    userId, username: userId, seat, alive: true, hp: 4, maxHp: 4, characterIds: [], role: null,
    handCount: 2, inPlay: [], bangUsedThisTurn: 0, copiedCharacterId: null, drawnCharacterIds: [], ghost: false, leftTable: false, hasDrafted: true, ...overrides,
  };
}

function view(mode: GameView['mode'], players: PublicPlayerView[], you: PublicPlayerView): GameView {
  return {
    mode, phase: 'playing', version: 1,
    you: { ...you, hand: [], flintWestwoodUsedThisTurn: false, blackFlowerUsedThisTurn: false, derSpotUsedThisTurn: false, joseDelgadoUsedThisTurn: 0, draftOptions: [], draftChosen: you.characterIds },
    players, deckCount: 20, discard: [], currentSeat: you.seat, turnStep: 'play', pending: null, winner: null,
  };
}

describe('play targeting', () => {
  it('returns Bang targets in weapon range and accounts for living seats', () => {
    const me = player('me', 0);
    const near = player('near', 1);
    const middle = player('middle', 2);
    const far = player('far', 3);
    const table = [me, near, middle, far];
    expect(requiresPlayerTarget(card('bang'), view('ffa', table, me))).toBe(true);
    expect(getPlayTargetCandidates(view('ffa', table, me), card('bang')).map((p) => p.userId)).toEqual(['near', 'far']);

    const rifle = { ...me, inPlay: [{ id: 'rifle', key: 'winchester', suit: 'spades' as const, rank: '8' as const }] };
    expect(getPlayTargetCandidates(view('ffa', [rifle, near, middle, far], rifle), card('bang')).map((p) => p.userId)).toEqual(['near', 'middle', 'far']);

    const dead = { ...near, alive: false };
    expect(getPlayTargetCandidates(view('ffa', [me, dead, middle, far], me), card('bang')).map((p) => p.userId)).toEqual(['middle', 'far']);
  });

  it('exposes effective distance around 4, 5 and 6 seats, compressing dead seats', () => {
    for (const count of [4, 5, 6]) {
      const players = Array.from({ length: count }, (_, seat) => player(`p${seat}`, seat));
      const game = view('ffa', players, players[0]!);
      expect(getSeatDistance(game, players[1]!)).toBe(1);
      expect(getSeatDistance(game, players[count - 1]!)).toBe(1);
      expect(getSeatDistance(game, players[Math.floor(count / 2)]!)).toBe(Math.floor(count / 2));
    }
    const me = player('me', 0);
    const dead = player('dead', 1, { alive: false });
    const next = player('next', 2);
    const far = player('far', 3);
    expect(getSeatDistance(view('ffa', [me, dead, next, far], me), next)).toBe(1);
  });

  it('includes character and equipment distance modifiers', () => {
    const me = player('me', 0, {
      characterIds: ['rose-doolan'],
      inPlay: [{ id: 'scope', key: 'scope', suit: 'spades', rank: 'A' }],
    });
    const target = player('target', 2, {
      characterIds: ['paul-regret'],
      inPlay: [{ id: 'horse', key: 'mustang', suit: 'hearts', rank: '8' }],
    });
    const game = view('ffa', [me, player('p1', 1), target, player('p3', 3)], me);
    expect(getSeatDistance(game, target)).toBe(2);
  });

  it('returns finite current Bang range regardless of Willy the Kid or Volcanic', () => {
    const me = player('me', 0);
    expect(getBangRange(view('ffa', [me, player('other', 1)], me))).toBe(1);
    const willy = { ...me, characterIds: ['willy-the-kid'] };
    expect(getBangRange(view('ffa', [willy, player('other', 1)], willy))).toBe(1);
    const volcanic = { ...me, inPlay: [{ id: 'v', key: 'volcanic', suit: 'clubs' as const, rank: '10' as const }] };
    expect(getBangRange(view('ffa', [volcanic, player('other', 1)], volcanic))).toBe(1);
    const schofield = { ...me, inPlay: [{ id: 's', key: 'schofield', suit: 'clubs' as const, rank: 'J' as const }] };
    expect(getBangRange(view('ffa', [schofield, player('other', 1)], schofield))).toBe(2);
  });

  it('applies Scope/Rose and Mustang/Paul distance modifiers from the correct side', () => {
    const me = player('me', 0, { characterIds: ['rose-doolan'] });
    const near = player('near', 1);
    const paul = player('paul', 2, { characterIds: ['paul-regret'] });
    const far = player('far', 3);
    const scoped = view('ffa', [me, near, paul, far], me);
    expect(getPlayTargetCandidates(scoped, card('bang')).map((p) => p.userId)).toEqual(['near', 'far']);

    const plainMe = player('me', 0, { inPlay: [{ id: 'schofield', key: 'schofield', suit: 'clubs', rank: 'J' }] });
    const middle = player('middle', 1);
    const mustang = player('mustang', 2, { inPlay: [{ id: 'horse', key: 'mustang', suit: 'hearts', rank: '8' }] });
    const farthest = player('farthest', 3);
    const table = [plainMe, middle, mustang, farthest];
    expect(getPlayTargetCandidates(view('ffa', table, plainMe), card('bang')).map((p) => p.userId)).toEqual(['middle', 'farthest']);
    const scopedMe = { ...plainMe, inPlay: [...plainMe.inPlay, { id: 'scope', key: 'scope', suit: 'spades' as const, rank: 'A' as const }] };
    expect(getPlayTargetCandidates(view('ffa', [scopedMe, middle, mustang, farthest], scopedMe), card('bang')).map((p) => p.userId)).toEqual(['middle', 'mustang', 'farthest']);
  });

  it('auto-selects a sole target and leaves multi-target choices open', () => {
    const me = player('me', 0);
    const near = player('near', 1);
    const middle = player('middle', 2);
    const far = player('far', 3);
    const four = [me, near, middle, far];
    expect(initialPlayTarget(view('ffa', [me, near], me), card('bang'))).toBe('near');
    expect(initialPlayTarget(view('ffa', four, me), card('bang'))).toBeUndefined();
    const deadMiddle = { ...middle, alive: false };
    const deadFar = { ...far, alive: false };
    expect(initialPlayTarget(view('ffa', [me, near, deadMiddle, deadFar], me), card('bang'))).toBe('near');
    expect(initialPlayTarget(view('ffa', four, me), card('duel'))).toBeUndefined();
    expect(initialPlayTarget(view('ffa', four, me), card('beer'))).toBeUndefined();
    const two = [me, near];
    expect(initialPlayTarget(view('ffa', two, me), card('duel'))).toBe('near');
  });

  it('returns the correct player choice set for Jail, Duel, Panic and Cat Balou', () => {
    const me = player('me', 0);
    const sheriff = player('sheriff', 1, { role: 'sheriff' });
    const other = player('other', 2, { inPlay: [{ id: 'barrel', key: 'barrel', suit: 'spades', rank: 'Q' }] });
    const otherNear = player('near', 3, { handCount: 1 });
    const game = view('bang-classic', [me, sheriff, other, otherNear], me);
    expect(getPlayTargetCandidates(game, card('jail')).map((p) => p.userId)).toEqual(['me', 'other', 'near']);
    expect(getPlayTargetCandidates(game, card('duel')).map((p) => p.userId)).toEqual(['sheriff', 'other', 'near']);
    expect(requiresPlayerTarget(card('jail'), game)).toBe(true);
    const panic = getPlayTargetCandidates(game, card('panic'));
    expect(panic.map((p) => p.userId)).toEqual(['sheriff', 'near']);
    expect(panic.find((p) => p.userId === 'sheriff')?.availableModes).toEqual(['hand']);
    const cat = getPlayTargetCandidates(game, card('cat_balou'));
    expect(cat.map((p) => p.userId)).toEqual(['me', 'sheriff', 'other', 'near']);
    expect(cat[0]?.availableModes).toEqual(['hand']);
    expect(cat[2]?.availableModes).toContain('inPlay');
  });
  it('does not target while placing target-capable green cards, but targets them from the table', () => {
    const me = player('me', 0, { inPlay: [{ id: 'placed-knife', key: 'knife', suit: 'hearts', rank: '8' }] });
    const near = player('near', 1);
    const game = view('ffa', [me, near], me);
    const handKnife = card('knife', 'hearts', '8', 'hand-knife');
    const inPlayKnife = me.inPlay[0]!;
    const self = { ...game, you: { ...game.you, hand: [handKnife] } };
    expect(requiresPlayerTarget(handKnife, self)).toBe(false);
    expect(requiresPlayerTarget(inPlayKnife, self)).toBe(true);
    expect(getPlayTargetCandidates(self, handKnife)).toEqual([near]);
  });

  it('locks Jail targeting in FFA until the GameView says the first round ended', () => {
    const me = player('me', 0);
    const near = player('near', 1);
    const locked = { ...view('ffa', [me, near], me), jailUnlocked: false };
    expect(getPlayTargetCandidates(locked, card('jail'))).toEqual([]);
    expect(getPlayTargetCandidates({ ...locked, jailUnlocked: true }, card('jail')).map((p) => p.userId)).toEqual(['me', 'near']);
    const noSelf: GameView = { ...locked, mode: 'bang-classic', players: [me, near] };
    expect(getPlayTargetCandidates({ ...noSelf, jailUnlocked: true }, card('jail')).map((p) => p.userId)).toEqual(['me', 'near']);
  });

});
