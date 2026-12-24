import type { CardDefinition, CardInstance, Rank, Suit } from './types';
import type { CardKey } from './cards';

type Sign = [Rank, Suit];

// Dodge City expansion: definitions for new card keys only; reprints reuse basic definitions.
export const DODGE_CITY_NEW_DEFINITIONS: CardDefinition[] = [
  { key: 'silver', name: "Silver", color: 'blue', equippable: true },
  { key: 'hideout', name: "Hideout", color: 'blue', equippable: true },
  { key: 'brawl', name: "Brawl", color: 'brown' },
  { key: 'dodge', name: "Dodge", color: 'brown' },
  { key: 'punch', name: "Punch", color: 'brown' },
  { key: 'rag_time', name: "Rag Time", color: 'brown' },
  { key: 'springfield', name: "Springfield", color: 'brown' },
  { key: 'tequila', name: "Tequila", color: 'brown' },
  { key: 'whisky', name: "Whisky", color: 'brown' },
  { key: 'bible', name: "Bible", color: 'green', equippable: true },
  { key: 'buffalo_rifle', name: "Buffalo Rifle", color: 'green', equippable: true },
  { key: 'can_can', name: "Can Can", color: 'green', equippable: true },
  { key: 'canteen', name: "Canteen", color: 'green', equippable: true },
  { key: 'conestoga', name: "Conestoga", color: 'green', equippable: true },
  { key: 'derringer', name: "Derringer", color: 'green', equippable: true },
  { key: 'howitzer', name: "Howitzer", color: 'green', equippable: true },
  { key: 'iron_plate', name: "Iron Plate", color: 'green', equippable: true },
  { key: 'knife', name: "Knife", color: 'green', equippable: true },
  { key: 'pepperbox', name: "Pepperbox", color: 'green', equippable: true },
  { key: 'pony_express', name: "Pony Express", color: 'green', equippable: true },
  { key: 'sombrero', name: "Sombrero", color: 'green', equippable: true },
  { key: 'ten_gallon_hat', name: "Ten Gallon Hat", color: 'green', equippable: true },
];

export const DODGE_CITY_SIGNS: { key: CardKey; signs: Sign[] }[] = [
  { key: 'barrel', signs: [['A', 'clubs']] },
  { key: 'silver', signs: [['10', 'diamonds']] },
  { key: 'dynamite', signs: [['10', 'clubs']] },
  { key: 'hideout', signs: [['K', 'diamonds']] },
  { key: 'mustang', signs: [['5', 'hearts']] },
  { key: 'remington', signs: [['6', 'diamonds']] },
  { key: 'rev_carabine', signs: [['5', 'spades']] },
  { key: 'bang', signs: [['8', 'spades'], ['5', 'clubs'], ['6', 'clubs'], ['K', 'clubs']] },
  { key: 'beer', signs: [['6', 'hearts'], ['6', 'spades']] },
  { key: 'brawl', signs: [['J', 'spades']] },
  { key: 'cat_balou', signs: [['8', 'clubs']] },
  { key: 'dodge', signs: [['7', 'diamonds'], ['K', 'hearts']] },
  { key: 'general_store', signs: [['A', 'spades']] },
  { key: 'indians', signs: [['5', 'diamonds']] },
  { key: 'missed', signs: [['8', 'diamonds']] },
  { key: 'panic', signs: [['J', 'hearts']] },
  { key: 'punch', signs: [['10', 'spades']] },
  { key: 'rag_time', signs: [['9', 'hearts']] },
  { key: 'springfield', signs: [['K', 'spades']] },
  { key: 'tequila', signs: [['9', 'clubs']] },
  { key: 'whisky', signs: [['Q', 'hearts']] },
  { key: 'bible', signs: [['10', 'hearts']] },
  { key: 'buffalo_rifle', signs: [['Q', 'clubs']] },
  { key: 'can_can', signs: [['J', 'clubs']] },
  { key: 'canteen', signs: [['7', 'hearts']] },
  { key: 'conestoga', signs: [['9', 'diamonds']] },
  { key: 'derringer', signs: [['7', 'spades']] },
  { key: 'howitzer', signs: [['9', 'spades']] },
  { key: 'iron_plate', signs: [['A', 'diamonds'], ['Q', 'spades']] },
  { key: 'knife', signs: [['8', 'hearts']] },
  { key: 'pepperbox', signs: [['A', 'hearts']] },
  { key: 'pony_express', signs: [['Q', 'diamonds']] },
  { key: 'sombrero', signs: [['7', 'clubs']] },
  { key: 'ten_gallon_hat', signs: [['J', 'diamonds']] },
];

export function createDodgeCityDeck(): CardInstance[] {
  const cards: CardInstance[] = [];
  let index = 1;
  for (const group of DODGE_CITY_SIGNS) {
    for (const [rank, suit] of group.signs) {
      cards.push({
        id: `dc-card-${String(index).padStart(2, '0')}`,
        key: group.key,
        suit,
        rank,
      });
      index += 1;
    }
  }
  return cards;
}
