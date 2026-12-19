export type ModeId = 'bang-classic' | 'ffa' | 'ffa-turbo';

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
    draftOptions: 3,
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
    draftOptions: 5,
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
    draftOptions: 5,
    draftPick: 2,
    hpRule: 'ffa-turbo',
    eliminationReward: 'ffa',
  },
};

export function getModeConfig(id: ModeId): ModeConfig {
  return MODE_CONFIGS[id];
}

export function canStartMode(id: ModeId, playerCount: number): boolean {
  const config = MODE_CONFIGS[id];
  return playerCount >= config.minPlayers && playerCount <= config.maxPlayers;
}
