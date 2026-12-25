export type ModeId = 'bang-classic' | 'ffa' | 'ffa-turbo';
export type PackId = 'basic' | 'dodge-city' | 'tvos' | 'wws' | 'high-noon' | 'fistful-of-cards';

export const READY_PACKS: PackId[] = ['basic', 'dodge-city', 'tvos', 'high-noon', 'fistful-of-cards', 'wws'];
export const EXPANSIONS_WITH_CHARACTERS: PackId[] = ['dodge-city', 'tvos'];

export function draftOptionsForPacks(selectedPacks?: readonly string[] | null): number {
  const selected = normalizeSelectedPacks(selectedPacks);
  const expansionsWithCharacters = selected.filter(
    (pack) => pack !== 'basic' && EXPANSIONS_WITH_CHARACTERS.includes(pack) && pack !== 'tvos',
  ).length;
  return 2 + expansionsWithCharacters;
}

/** Basic is always included; ready expansion packs are toggleable. */
export function normalizeSelectedPacks(packs?: readonly string[] | null): PackId[] {
  const selected: PackId[] = ['basic'];
  if (packs?.includes('dodge-city')) selected.push('dodge-city');
  if (packs?.includes('tvos')) selected.push('tvos');
  if (packs?.includes('high-noon')) selected.push('high-noon');
  if (packs?.includes('fistful-of-cards')) selected.push('fistful-of-cards');
  if (packs?.includes('wws')) selected.push('wws');
  return selected;
}

export function isReadyPackSelection(packs: unknown): packs is PackId[] {
  if (!Array.isArray(packs)) return false;
  return packs.every((pack) => typeof pack === 'string' && READY_PACKS.includes(pack as PackId));
}

export type HpRule = 'classic' | 'ffa-single' | 'ffa-turbo';
export type EliminationRewardRule = 'classic' | 'ffa';

export interface ModeConfig {
  id: ModeId;
  label: string;
  minPlayers: number;
  maxPlayers: number;
  hasRoles: boolean;
  draftOptions: number;
  draftPick: number;
  hpRule: HpRule;
  eliminationReward: EliminationRewardRule;
}

export const MODE_CONFIGS: Record<ModeId, ModeConfig> = {
  'bang-classic': {
    id: 'bang-classic',
    label: 'Bang! gốc',
    minPlayers: 4,
    maxPlayers: 7,
    hasRoles: true,
    draftOptions: 2,
    draftPick: 1,
    hpRule: 'classic',
    eliminationReward: 'classic',
  },
  ffa: {
    id: 'ffa',
    label: 'FFA',
    minPlayers: 2,
    maxPlayers: 7,
    hasRoles: false,
    draftOptions: 2,
    draftPick: 1,
    hpRule: 'ffa-single',
    eliminationReward: 'ffa',
  },
  'ffa-turbo': {
    id: 'ffa-turbo',
    label: 'FFA Turbo',
    minPlayers: 2,
    maxPlayers: 7,
    hasRoles: false,
    draftOptions: 2,
    draftPick: 2,
    hpRule: 'ffa-turbo',
    eliminationReward: 'ffa',
  },
};

export function getModeConfig(id: ModeId): ModeConfig {
  return MODE_CONFIGS[id];
}

export function maxPlayersForMode(id: ModeId, selectedPacks?: readonly string[] | null): number {
  const config = MODE_CONFIGS[id];
  if (!config) return 0;
  if (id === 'bang-classic' && normalizeSelectedPacks(selectedPacks).includes('dodge-city')) {
    return 8;
  }
  return config.maxPlayers;
}

export function canStartMode(id: ModeId, playerCount: number): boolean {
  const config = MODE_CONFIGS[id];
  return playerCount >= config.minPlayers && playerCount <= config.maxPlayers;
}
