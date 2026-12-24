import { describe, expect, it } from 'vitest';
import { BASE_CHARACTERS, CARD_DEFINITIONS, createBaseDeck } from '../index';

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
    expect(Object.keys(CARD_DEFINITIONS)).toHaveLength(44);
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
