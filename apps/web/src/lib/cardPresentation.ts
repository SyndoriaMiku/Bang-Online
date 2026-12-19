import {
  BASE_CHARACTERS,
  CARD_DEFINITIONS,
  MODE_CONFIGS,
  canStartMode,
  type ModeId,
} from '@bang/game';

export const CARD_LABELS: Record<string, string> = {
  barrel: 'Thùng rượu',
  dynamite: 'Thuốc nổ',
  scope: 'Ống ngắm',
  mustang: 'Ngựa Mustang',
  jail: 'Nhà tù',
  remington: 'Remington',
  rev_carabine: 'Súng Carabine',
  schofield: 'Schofield',
  volcanic: 'Volcanic',
  winchester: 'Winchester',
  bang: 'Bắn!',
  beer: 'Bia',
  cat_balou: 'Cat Balou',
  stagecoach: 'Xe ngựa',
  duel: 'Đấu súng',
  general_store: 'Cửa hàng',
  gatling: 'Súng Gatling',
  indians: 'Người da đỏ',
  missed: 'Né!',
  panic: 'Hoảng loạn',
  saloon: 'Quán rượu',
  wells_fargo: 'Wells Fargo',
};

export const SUIT_SYMBOLS = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
} as const;

export interface PlayerRange {
  min: number;
  max: number;
}

export function basicStartRange(mode: ModeId): PlayerRange {
  const config = MODE_CONFIGS[mode];
  const draftLimitedMax = Math.floor(BASE_CHARACTERS.length / config.draftOptions);
  return {
    min: config.minPlayers,
    max: Math.min(config.maxPlayers, draftLimitedMax),
  };
}

export function canStartWithBasicPool(mode: ModeId, playerCount: number): boolean {
  const range = basicStartRange(mode);
  return canStartMode(mode, playerCount) && playerCount >= range.min && playerCount <= range.max;
}

export function canJoinWithBasicPool(mode: ModeId, playerCount: number): boolean {
  return playerCount < basicStartRange(mode).max;
}

export function getCardLabel(key: string): string {
  return CARD_LABELS[key] ?? CARD_DEFINITIONS[key]?.name ?? 'Lá bài';
}
