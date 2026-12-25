import type { CardDefinition, CardInstance, Rank, Suit } from './types';
import { DODGE_CITY_NEW_DEFINITIONS, createDodgeCityDeck } from './dodgeCityCards';
import { TVOS_NEW_DEFINITIONS, createTvosDeck } from './tvosCards';

export type CardKey =
  | 'barrel'
  | 'dynamite'
  | 'scope'
  | 'mustang'
  | 'jail'
  | 'remington'
  | 'rev_carabine'
  | 'schofield'
  | 'volcanic'
  | 'winchester'
  | 'bang'
  | 'beer'
  | 'cat_balou'
  | 'stagecoach'
  | 'duel'
  | 'general_store'
  | 'gatling'
  | 'indians'
  | 'missed'
  | 'panic'
  | 'saloon'
  | 'wells_fargo'
  | 'silver'
  | 'hideout'
  | 'brawl'
  | 'dodge'
  | 'punch'
  | 'rag_time'
  | 'springfield'
  | 'tequila'
  | 'whisky'
  | 'bible'
  | 'buffalo_rifle'
  | 'can_can'
  | 'canteen'
  | 'conestoga'
  | 'derringer'
  | 'howitzer'
  | 'iron_plate'
  | 'knife'
  | 'pepperbox'
  | 'pony_express'
  | 'sombrero'
  | 'ten_gallon_hat'
  | 'bandidos'
  | 'chay_nguoc'
  | 'fantasma'
  | 'fuga'
  | 'lemat'
  | 'mira'
  | 'poker'
  | 'ran_duoi_chuong'
  | 'salvo'
  | 'shotgun'
  | 'sventagliata'
  | 'taglia'
  | 'tomahawk'
  | 'tornado'
  | 'ultimo_giro';

const DEFS: CardDefinition[] = [
  { key: 'barrel', name: 'Barrel', color: 'blue', equippable: true },
  { key: 'dynamite', name: 'Dynamite', color: 'blue', equippable: true },
  { key: 'scope', name: 'Scope', color: 'blue', equippable: true },
  { key: 'mustang', name: 'Mustang', color: 'blue', equippable: true },
  { key: 'jail', name: 'Jail', color: 'blue', equippable: true },
  { key: 'remington', name: 'Remington', color: 'blue', equippable: true, weaponRange: 3 },
  { key: 'rev_carabine', name: 'Rev. Carabine', color: 'blue', equippable: true, weaponRange: 4 },
  { key: 'schofield', name: 'Schofield', color: 'blue', equippable: true, weaponRange: 2 },
  { key: 'volcanic', name: 'Volcanic', color: 'blue', equippable: true, weaponRange: 1 },
  { key: 'winchester', name: 'Winchester', color: 'blue', equippable: true, weaponRange: 5 },
  { key: 'bang', name: 'Bang!', color: 'brown' },
  { key: 'beer', name: 'Beer', color: 'brown' },
  { key: 'cat_balou', name: 'Cat Balou', color: 'brown' },
  { key: 'stagecoach', name: 'Stagecoach', color: 'brown' },
  { key: 'duel', name: 'Duel', color: 'brown' },
  { key: 'general_store', name: 'General Store', color: 'brown' },
  { key: 'gatling', name: 'Gatling', color: 'brown' },
  { key: 'indians', name: 'Indians!', color: 'brown' },
  { key: 'missed', name: 'Missed!', color: 'brown' },
  { key: 'panic', name: 'Panic!', color: 'brown' },
  { key: 'saloon', name: 'Saloon', color: 'brown' },
  { key: 'wells_fargo', name: 'Wells Fargo', color: 'brown' },
];

export const CARD_DEFINITIONS: Record<string, CardDefinition> = Object.fromEntries(
  [...DEFS, ...DODGE_CITY_NEW_DEFINITIONS, ...TVOS_NEW_DEFINITIONS].map((def) => [def.key, def]),
);

export type BlueSlot = 'weapon' | 'distance_minus_1' | 'distance_plus_1' | 'barrel' | 'dynamite';

export function blueSlotForCard(key: string): BlueSlot | null {
  const def = CARD_DEFINITIONS[key];
  if (def?.weaponRange !== undefined) return 'weapon';
  if (key === 'scope' || key === 'silver') return 'distance_minus_1';
  if (key === 'mustang' || key === 'hideout') return 'distance_plus_1';
  if (key === 'barrel') return 'barrel';
  if (key === 'dynamite') return 'dynamite';
  return null;
}

export function createDeckForPacks(selectedPacks: readonly string[] = ['basic']): CardInstance[] {
  const deck = createBaseDeck();
  if (selectedPacks.includes('dodge-city')) deck.push(...createDodgeCityDeck());
  if (selectedPacks.includes('tvos')) deck.push(...createTvosDeck());
  return deck;
}

type Sign = [Rank, Suit];

const DECK_SIGNS: { key: CardKey; signs: Sign[] }[] = [
  {
    key: 'barrel',
    signs: [
      ['Q', 'spades'],
      ['K', 'spades'],
    ],
  },
  { key: 'dynamite', signs: [['2', 'hearts']] },
  { key: 'scope', signs: [['A', 'spades']] },
  {
    key: 'mustang',
    signs: [
      ['8', 'hearts'],
      ['9', 'hearts'],
    ],
  },
  {
    key: 'jail',
    signs: [
      ['J', 'spades'],
      ['4', 'hearts'],
      ['10', 'spades'],
    ],
  },
  { key: 'remington', signs: [['K', 'clubs']] },
  { key: 'rev_carabine', signs: [['A', 'clubs']] },
  {
    key: 'schofield',
    signs: [
      ['J', 'clubs'],
      ['Q', 'clubs'],
      ['K', 'spades'],
    ],
  },
  {
    key: 'volcanic',
    signs: [
      ['10', 'spades'],
      ['10', 'clubs'],
    ],
  },
  { key: 'winchester', signs: [['8', 'spades']] },
  {
    key: 'bang',
    signs: [
      ['2', 'clubs'],
      ['3', 'clubs'],
      ['4', 'clubs'],
      ['5', 'clubs'],
      ['6', 'clubs'],
      ['7', 'clubs'],
      ['8', 'clubs'],
      ['9', 'clubs'],
      ['A', 'diamonds'],
      ['2', 'diamonds'],
      ['3', 'diamonds'],
      ['4', 'diamonds'],
      ['5', 'diamonds'],
      ['6', 'diamonds'],
      ['7', 'diamonds'],
      ['8', 'diamonds'],
      ['9', 'diamonds'],
      ['10', 'diamonds'],
      ['J', 'diamonds'],
      ['Q', 'diamonds'],
      ['K', 'diamonds'],
      ['A', 'hearts'],
      ['Q', 'hearts'],
      ['K', 'hearts'],
      ['A', 'spades'],
    ],
  },
  {
    key: 'beer',
    signs: [
      ['6', 'hearts'],
      ['7', 'hearts'],
      ['8', 'hearts'],
      ['9', 'hearts'],
      ['10', 'hearts'],
      ['J', 'hearts'],
    ],
  },
  {
    key: 'cat_balou',
    signs: [
      ['K', 'hearts'],
      ['9', 'diamonds'],
      ['10', 'diamonds'],
      ['J', 'diamonds'],
    ],
  },
  {
    key: 'stagecoach',
    signs: [
      ['9', 'spades'],
      ['9', 'spades'],
    ],
  },
  {
    key: 'duel',
    signs: [
      ['Q', 'diamonds'],
      ['J', 'spades'],
      ['8', 'clubs'],
    ],
  },
  {
    key: 'general_store',
    signs: [
      ['9', 'clubs'],
      ['Q', 'spades'],
    ],
  },
  { key: 'gatling', signs: [['10', 'hearts']] },
  {
    key: 'indians',
    signs: [
      ['K', 'diamonds'],
      ['A', 'diamonds'],
    ],
  },
  {
    key: 'missed',
    signs: [
      ['2', 'spades'],
      ['3', 'spades'],
      ['4', 'spades'],
      ['5', 'spades'],
      ['6', 'spades'],
      ['7', 'spades'],
      ['8', 'spades'],
      ['10', 'clubs'],
      ['J', 'clubs'],
      ['Q', 'clubs'],
      ['K', 'clubs'],
      ['A', 'clubs'],
    ],
  },
  {
    key: 'panic',
    signs: [
      ['J', 'hearts'],
      ['Q', 'hearts'],
      ['A', 'hearts'],
      ['8', 'diamonds'],
    ],
  },
  { key: 'saloon', signs: [['5', 'hearts']] },
  { key: 'wells_fargo', signs: [['3', 'hearts']] },
];

export function createBaseDeck(): CardInstance[] {
  const cards: CardInstance[] = [];
  let index = 1;
  for (const group of DECK_SIGNS) {
    for (const [rank, suit] of group.signs) {
      cards.push({
        id: `card-${String(index).padStart(2, '0')}`,
        key: group.key,
        suit,
        rank,
      });
      index += 1;
    }
  }
  return cards;
}
