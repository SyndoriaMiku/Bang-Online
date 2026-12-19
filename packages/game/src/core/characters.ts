import type { CharacterDefinition } from './types';

export const BASE_CHARACTERS: CharacterDefinition[] = [
  { id: 'bart-cassidy', name: 'Bart Cassidy', hp: 4 },
  { id: 'black-jack', name: 'Black Jack', hp: 4 },
  { id: 'calamity-janet', name: 'Calamity Janet', hp: 4 },
  { id: 'el-gringo', name: 'El Gringo', hp: 3 },
  { id: 'jesse-jones', name: 'Jesse Jones', hp: 4 },
  { id: 'jourdonnais', name: 'Jourdonnais', hp: 4 },
  { id: 'kit-carlson', name: 'Kit Carlson', hp: 4 },
  { id: 'lucky-duke', name: 'Lucky Duke', hp: 4 },
  { id: 'paul-regret', name: 'Paul Regret', hp: 3 },
  { id: 'pedro-ramirez', name: 'Pedro Ramirez', hp: 4 },
  { id: 'rose-doolan', name: 'Rose Doolan', hp: 4 },
  { id: 'sid-ketchum', name: 'Sid Ketchum', hp: 4 },
  { id: 'slab-the-killer', name: 'Slab the Killer', hp: 4 },
  { id: 'suzy-lafayette', name: 'Suzy Lafayette', hp: 4 },
  { id: 'vulture-sam', name: 'Vulture Sam', hp: 4 },
  { id: 'willy-the-kid', name: 'Willy the Kid', hp: 4 },
];

export const BASE_CHARACTERS_BY_ID: Record<string, CharacterDefinition> = Object.fromEntries(
  BASE_CHARACTERS.map((character) => [character.id, character]),
);
