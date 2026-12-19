export type ModeId = 'bang-classic' | 'ffa';

export interface ModeConfig {
  id: ModeId;
  label: string;
  minPlayers: number;
  maxPlayers: number;
  hasRoles: boolean;
}

export const MODE_CONFIGS: Record<ModeId, ModeConfig> = {
  'bang-classic': {
    id: 'bang-classic',
    label: 'Bang! gốc',
    minPlayers: 4,
    maxPlayers: 7,
    hasRoles: true,
  },
  ffa: {
    id: 'ffa',
    label: 'FFA',
    minPlayers: 2,
    maxPlayers: 7,
    hasRoles: false,
  },
};

export function getModeConfig(id: ModeId): ModeConfig {
  return MODE_CONFIGS[id];
}

export function canStartMode(id: ModeId, playerCount: number): boolean {
  const config = MODE_CONFIGS[id];
  return playerCount >= config.minPlayers && playerCount <= config.maxPlayers;
}
