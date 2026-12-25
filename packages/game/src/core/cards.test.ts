import { describe, expect, it } from 'vitest';
import { BASE_CHARACTERS, CARD_DEFINITIONS, createBaseDeck, createDeckForPacks } from '../index';

describe('base deck', () => {
  it('contains 80 unique cards with official counts', () => {
    const deck = createBaseDeck();
    expect(deck).toHaveLength(80);
    expect(new Set(deck.map((c) => c.id)).size).toBe(80);

    const counts: Record<string, number> = {};
    for (const card of deck) counts[card.key] = (counts[card.key] ?? 0) + 1;
    expect(counts).toMatchObject({
      bang: 25,
      missed: 12,
      beer: 6,
      cat_balou: 4,
      panic: 4,
      duel: 3,
      jail: 3,
      stagecoach: 2,
      general_store: 2,
      gatling: 1,
      indians: 2,
      saloon: 1,
      wells_fargo: 1,
      barrel: 2,
      dynamite: 1,
      scope: 1,
      mustang: 2,
      remington: 1,
      rev_carabine: 1,
      schofield: 3,
      volcanic: 2,
      winchester: 1,
    });
    for (const key of Object.keys(counts)) {
      expect(CARD_DEFINITIONS[key]).toBeDefined();
    }
    expect(Object.keys(CARD_DEFINITIONS)).toHaveLength(59);
  });

  it('keeps weapon ranges and exact suits/ranks', () => {
    expect(CARD_DEFINITIONS.winchester.weaponRange).toBe(5);
    expect(CARD_DEFINITIONS.remington.weaponRange).toBe(3);
    expect(CARD_DEFINITIONS.rev_carabine.weaponRange).toBe(4);
    expect(CARD_DEFINITIONS.schofield.weaponRange).toBe(2);
    expect(CARD_DEFINITIONS.volcanic.weaponRange).toBe(1);

    const deck = createBaseDeck();
    expect(deck.filter((c) => c.key === 'dynamite')).toEqual([
      { id: expect.any(String), key: 'dynamite', suit: 'hearts', rank: '2' },
    ]);
    expect(
      deck
        .filter((c) => c.key === 'barrel')
        .map((c) => `${c.rank} ${c.suit}`)
        .sort(),
    ).toEqual(['K spades', 'Q spades']);
    expect(deck.filter((c) => c.key === 'stagecoach').every((c) => c.rank === '9' && c.suit === 'spades')).toBe(true);
  });

  it('uses the 16 scanned TVoS cards only when the TVoS pack is selected', () => {
    const baseAndDc = createDeckForPacks(['basic', 'dodge-city']);
    const baseDcTvos = createDeckForPacks(['basic', 'dodge-city', 'tvos']);
    expect(baseAndDc).toHaveLength(120);
    expect(baseDcTvos).toHaveLength(136);
    expect(baseDcTvos.slice(0, 120)).toEqual(baseAndDc);
    const tvos = baseDcTvos.slice(120);
    expect(tvos.map((c) => `${c.key}-${c.rank}-${c.suit}`).sort()).toEqual([
      'bandidos-9-diamonds', 'chay_nguoc-9-clubs',
      'fantasma-10-spades', 'fantasma-9-spades',
      'fuga-3-hearts', 'lemat-4-diamonds', 'mira-6-clubs', 'poker-J-hearts',
      'ran_duoi_chuong-7-hearts', 'salvo-5-hearts', 'shotgun-K-spades',
      'sventagliata-2-spades', 'taglia-9-clubs', 'tomahawk-A-diamonds',
      'tornado-A-clubs', 'ultimo_giro-8-diamonds',
    ].sort());
    expect(createDeckForPacks(['basic'])).toHaveLength(80);
    expect(createDeckForPacks(['basic', 'tvos'])).toHaveLength(96);
    expect(createDeckForPacks(['basic', 'tvos']).some((c) => c.key === 'bible')).toBe(false);
  });

  it('defines 16 base characters with official hp', () => {
    expect(BASE_CHARACTERS).toHaveLength(16);
    const hpById = Object.fromEntries(BASE_CHARACTERS.map((c) => [c.id, c.hp]));
    expect(hpById).toMatchObject({
      'bart-cassidy': 4,
      'black-jack': 4,
      'calamity-janet': 4,
      'el-gringo': 3,
      'jesse-jones': 4,
      jourdonnais: 4,
      'kit-carlson': 4,
      'lucky-duke': 4,
      'paul-regret': 3,
      'pedro-ramirez': 4,
      'rose-doolan': 4,
      'sid-ketchum': 4,
      'slab-the-killer': 4,
      'suzy-lafayette': 4,
      'vulture-sam': 4,
      'willy-the-kid': 4,
    });
  });
});
