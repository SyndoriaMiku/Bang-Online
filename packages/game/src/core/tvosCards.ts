import type { CardDefinition, CardInstance, Rank, Suit } from './types';

type Sign = [Rank, Suit];

export const TVOS_NEW_DEFINITIONS: CardDefinition[] = [
  { key: 'bandidos', name: 'Bandidos', color: 'yellow' },
  { key: 'chay_nguoc', name: 'Chay Nguoc', color: 'yellow' },
  { key: 'fantasma', name: 'Fantasma', color: 'blue', equippable: false },
  { key: 'fuga', name: 'Escape', color: 'yellow' },
  { key: 'lemat', name: 'LeMat', color: 'blue', equippable: true, weaponRange: 1 },
  { key: 'mira', name: 'Aim', color: 'yellow' },
  { key: 'poker', name: 'Poker', color: 'yellow' },
  { key: 'ran_duoi_chuong', name: 'Rattlesnake', color: 'blue', equippable: false },
  { key: 'salvo', name: 'Saved!', color: 'yellow' },
  { key: 'shotgun', name: 'Shotgun', color: 'blue', equippable: true, weaponRange: 1 },
  { key: 'sventagliata', name: 'Fanning', color: 'yellow' },
  { key: 'taglia', name: 'Bounty', color: 'blue', equippable: false },
  { key: 'tomahawk', name: 'Tomahawk', color: 'yellow' },
  { key: 'tornado', name: 'Tornado', color: 'yellow' },
  { key: 'ultimo_giro', name: 'Last Call', color: 'yellow' },
];

export const TVOS_SIGNS: { key: string; signs: Sign[] }[] = [
  { key: 'bandidos', signs: [['9', 'diamonds']] },
  { key: 'chay_nguoc', signs: [['9', 'clubs']] },
  { key: 'fantasma', signs: [['9', 'spades'], ['10', 'spades']] },
  { key: 'fuga', signs: [['3', 'hearts']] },
  { key: 'lemat', signs: [['4', 'diamonds']] },
  { key: 'mira', signs: [['6', 'clubs']] },
  { key: 'poker', signs: [['J', 'hearts']] },
  { key: 'ran_duoi_chuong', signs: [['7', 'hearts']] },
  { key: 'salvo', signs: [['5', 'hearts']] },
  { key: 'shotgun', signs: [['K', 'spades']] },
  { key: 'sventagliata', signs: [['2', 'spades']] },
  { key: 'taglia', signs: [['9', 'clubs']] },
  { key: 'tomahawk', signs: [['A', 'diamonds']] },
  { key: 'tornado', signs: [['A', 'clubs']] },
  { key: 'ultimo_giro', signs: [['8', 'diamonds']] },
];

export function createTvosDeck(): CardInstance[] {
  const cards: CardInstance[] = [];
  let index = 1;
  for (const group of TVOS_SIGNS) {
    for (const [rank, suit] of group.signs) {
      cards.push({
        id: `tvos-card-${String(index).padStart(2, '0')}`,
        key: group.key,
        suit,
        rank,
      });
      index += 1;
    }
  }
  return cards;
}
