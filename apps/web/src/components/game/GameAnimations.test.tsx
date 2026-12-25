import { describe, expect, it } from 'vitest';
import { filterEventsForUser, type CardInstance, type GameEvent, type GameView } from '@bang/game';
import { buildGameAnimations } from './GameAnimations';

function card(id: string, key = 'beer', suit: CardInstance['suit'] = 'hearts', rank: CardInstance['rank'] = '6'): CardInstance {
  return { id, key, suit, rank };
}

const view = {
  mode: 'ffa',
  phase: 'playing',
  version: 1,
  you: { userId: 'u1', username: 'Alice' },
  players: [
    { userId: 'u1', username: 'Alice' },
    { userId: 'u2', username: 'Bob' },
  ],
  discard: [],
  winner: null,
} as unknown as GameView;

function build(events: GameEvent[], checkCards = new Map<string, CardInstance[]>()) {
  return buildGameAnimations({
    events,
    view,
    language: 'vi',
    t: ((key: string) => key) as never,
    version: 1,
    checkCards,
  });
}

const event = (type: string, data: Record<string, unknown> = {}, visibility: GameEvent['visibility'] = 'public'): GameEvent => ({
  type,
  visibility,
  ...data,
});

describe('buildGameAnimations', () => {
  it('animates draw checks and ignores the raw reveal/outcome duplicates', () => {
    const cards = [card('c1', 'bible', 'hearts', '10')];
    const items = build([
      event('card_revealed', { playerId: 'u1', card: cards[0], reason: 'draw_check' }),
      event('draw_check', { playerId: 'u1', check: 'jail', cards, outcomes: [true] }),
      event('jail_escape', { playerId: 'u1' }),
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'check',
      check: 'jail',
      playerName: 'Alice',
      cards,
      outcomes: [true],
      title: 'anim.jailTitle',
      labels: ['anim.jailPass'],
    });
  });

  it('uses the cached check cards for Lucky Duke choices', () => {
    const cards = [card('c1', 'beer', 'clubs', '6'), card('c2', 'beer', 'hearts', '7')];
    const cache = new Map<string, CardInstance[]>();
    const first = build([event('draw_check', { playerId: 'u2', check: 'barrel', cards, outcomes: [false, true] })], cache);
    expect(first[0]).toMatchObject({ kind: 'check', cards, outcomes: [false, true] });
    const second = build([event('barrel_used_chosen', { playerId: 'u2', cardId: 'c2', success: true })], cache);
    expect(second[0]).toMatchObject({ kind: 'check', check: 'barrel', cards: [cards[1]], outcomes: [true], labels: ['anim.barrelPass'] });
  });

  it('maps ability events and related engine reasons without duplicating them', () => {
    const items = build([
      event('ability_used', { playerId: 'u1', ability: 'chuck-wengam' }),
      event('life_lost', { playerId: 'u1', reason: 'chuck-wengam' }),
      event('cards_drawn', { playerId: 'u1', reason: 'chuck-wengam' }),
      event('cards_drawn', { playerId: 'u2', reason: 'herb-hunter' }),
      event('heal', { playerId: 'u1', reason: 'greg-digger' }),
      event('vulture_sam', { playerId: 'u2' }),
    ]);
    expect(items.map((item) => item.kind === 'ability' ? item.abilityName : item.kind)).toEqual([
      'Chuck Wengam',
      'Herb Hunter',
      'Greg Digger',
      'Vulture Sam',
    ]);
  });

  it('animates Black Jack, Colorado Bill and Teren Kill card reveals as flip checks', () => {
    const red = card('r1', 'beer', 'hearts', '6');
    const spade = card('s1', 'missed', 'spades', '2');
    const club = card('c1', 'beer', 'clubs', '6');
    const items = build([
      event('card_revealed', { playerId: 'u1', card: red, reason: 'black-jack' }),
      event('card_revealed', { playerId: 'u1', card: spade, reason: 'colorado-bill' }, { to: 'u1' }),
      event('card_revealed', { playerId: 'u2', card: club, reason: 'colorado-bill' }, { to: 'u2' }),
      event('card_revealed', { playerId: 'u2', card: spade, reason: 'teren-kill' }),
      event('card_revealed', { playerId: 'u2', card: club, reason: 'teren-kill' }),
    ]);
    expect(items).toHaveLength(5);
    expect(items.map((item) => item.kind === 'check' ? [item.check, item.playerName, item.outcomes, item.labels] : item.kind)).toEqual([
      ['black-jack', 'Alice', [true], ['anim.blackJackRed']],
      ['colorado-bill', 'Alice', [true], ['anim.coloradoBillSpade']],
      ['colorado-bill', 'Bob', [false], ['anim.coloradoBillNormal']],
      ['teren-kill', 'Bob', [false], ['anim.terenKillDead']],
      ['teren-kill', 'Bob', [true], ['anim.terenKillSafe']],
    ]);
  });

  it('shows the Black Jack reveal card to every viewer with enough reading time', () => {
    const revealed = card('bj-reveal', 'beer', 'hearts', '6');
    const events: GameEvent[] = [
      event('card_drawn', { playerId: 'u1', card: card('bj-private', 'missed', 'clubs', '2'), reason: 'draw_phase' }, { to: 'u1' }),
      event('card_revealed', { playerId: 'u1', card: revealed, reason: 'black-jack' }),
    ];
    const items = build(filterEventsForUser(events, 'u2'));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'check', check: 'black-jack', playerName: 'Alice', cards: [revealed], outcomes: [true],
      labels: ['anim.blackJackRed'], duration: 2300,
    });
  });

  it('keeps public stage events and skips private or folded events', () => {
    const items = build([
      event('card_drawn', { playerId: 'u1', card: card('p1'), reason: 'draw_phase' }, { to: 'u1' }),
      event('card_played', { playerId: 'u1', card: card('p2', 'bang', 'spades', '8') }),
      event('heal', { playerId: 'u1', amount: 1, reason: 'beer' }),
      event('damage', { targetId: 'u2', amount: 3, reason: 'dynamite' }),
      event('damage', { targetId: 'u2', amount: 1, reason: 'bang' }),
      event('player_eliminated', { playerId: 'u2' }),
      event('game_finished', {}),
    ]);
    expect(items.map((item) => item.kind === 'stage' ? item.type : item.kind)).toEqual([
      'played', 'heal', 'damage', 'eliminated', 'finished',
    ]);
  });
});
