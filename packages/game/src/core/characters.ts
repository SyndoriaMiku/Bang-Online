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

export const DODGE_CITY_CHARACTERS: CharacterDefinition[] = [
  { id: 'apache-kid', name: 'Apache Kid', hp: 3 },
  { id: 'belle-star', name: 'Belle Star', hp: 4 },
  { id: 'bill-noface', name: 'Bill Noface', hp: 4 },
  { id: 'chuck-wengam', name: 'Chuck Wengam', hp: 4 },
  { id: 'doc-holiday', name: 'Doc Holiday', hp: 4 },
  { id: 'elena-fuente', name: 'Elena Fuente', hp: 3 },
  { id: 'greg-digger', name: 'Greg Digger', hp: 4 },
  { id: 'herb-hunter', name: 'Herb Hunter', hp: 4 },
  { id: 'jose-delgado', name: 'Jose Delgado', hp: 4 },
  { id: 'molly-stark', name: 'Molly Stark', hp: 4 },
  { id: 'pat-brennan', name: 'Pat Brennan', hp: 4 },
  { id: 'pixie-pete', name: 'Pixie Pete', hp: 3 },
  { id: 'sean-mallory', name: 'Sean Mallory', hp: 3 },
  { id: 'tequila-joe', name: 'Tequila Joe', hp: 4 },
  { id: 'vera-custer', name: 'Vera Custer', hp: 3 },
];

// Later expansions: only the characters with implemented balance rules for now.
export const TVOS_CHARACTERS: CharacterDefinition[] = [
  { id: 'black-flower', name: 'Black Flower', hp: 4 },
  { id: 'colorado-bill', name: 'Colorado Bill', hp: 4 },
  { id: 'der-spot-burst-ringer', name: 'Der Spot-Burst Ringer', hp: 4 },
  { id: 'evelyn-shebang', name: 'Evelyn Shebang', hp: 4 },
  { id: 'henry-block', name: 'Henry Block', hp: 4 },
  { id: 'lemonade-jim', name: 'Lemonade Jim', hp: 4 },
  { id: 'mick-defender', name: 'Mick Defender', hp: 4 },
  { id: 'tuco-franziskaner', name: 'Tuco Franziskaner', hp: 4 },
];

export const WWS_CHARACTERS: CharacterDefinition[] = [
  { id: 'big-spencer', name: 'Big Spencer', hp: 9 },
  { id: 'flint-westwood', name: 'Flint Westwood', hp: 4 },
  { id: 'gary-looter', name: 'Gary Looter', hp: 5 },
  { id: 'greygory-deck', name: 'Greygory Deck', hp: 3 },
  { id: 'john-pain', name: 'John Pain', hp: 4 },
  { id: 'lee-van-kliff', name: 'Lee Van Kliff', hp: 4 },
  { id: 'teren-kill', name: 'Teren Kill', hp: 3 },
  { id: 'youl-grinner', name: 'Youl Grinner', hp: 4 },
];

export const LATER_CHARACTERS: CharacterDefinition[] = [
  ...TVOS_CHARACTERS,
  ...WWS_CHARACTERS,
];

export const ALL_CHARACTERS: CharacterDefinition[] = [
  ...BASE_CHARACTERS,
  ...DODGE_CITY_CHARACTERS,
  ...LATER_CHARACTERS,
];

export function characterPoolForPacks(selectedPacks: readonly string[]): CharacterDefinition[] {
  return [
    ...BASE_CHARACTERS,
    ...(selectedPacks.includes('dodge-city') ? DODGE_CITY_CHARACTERS : []),
    ...(selectedPacks.includes('tvos') ? TVOS_CHARACTERS : []),
    ...(selectedPacks.includes('wws') ? WWS_CHARACTERS : []),
  ];
}

export const BASE_CHARACTERS_BY_ID: Record<string, CharacterDefinition> = Object.fromEntries(
  BASE_CHARACTERS.map((character) => [character.id, character]),
);

export const ALL_CHARACTERS_BY_ID: Record<string, CharacterDefinition> = Object.fromEntries(
  ALL_CHARACTERS.map((character) => [character.id, character]),
);
