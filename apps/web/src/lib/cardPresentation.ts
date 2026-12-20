import {
  BASE_CHARACTERS,
  CARD_DEFINITIONS,
  MODE_CONFIGS,
  canStartMode,
  type ModeId,
} from '@bang/game';
import type { Language } from './i18n';

export const CARD_LABELS: Record<string, string> = {
  barrel: 'Thùng rượu', dynamite: 'Thuốc nổ', scope: 'Ống ngắm', mustang: 'Ngựa Mustang', jail: 'Nhà tù',
  remington: 'Remington', rev_carabine: 'Súng Carabine', schofield: 'Schofield', volcanic: 'Volcanic',
  winchester: 'Winchester', bang: 'Bắn!', beer: 'Bia', cat_balou: 'Cat Balou', stagecoach: 'Xe ngựa',
  duel: 'Đấu súng', general_store: 'Cửa hàng', gatling: 'Súng Gatling', indians: 'Người da đỏ',
  missed: 'Né!', panic: 'Hoảng loạn', saloon: 'Quán rượu', wells_fargo: 'Wells Fargo',
};

const CARD_EN: Record<string, string> = {
  barrel: 'Barrel', dynamite: 'Dynamite', scope: 'Scope', mustang: 'Mustang', jail: 'Jail',
  remington: 'Remington', rev_carabine: 'Rev. Carabine', schofield: 'Schofield', volcanic: 'Volcanic',
  winchester: 'Winchester', bang: 'Bang!', beer: 'Beer', cat_balou: 'Cat Balou', stagecoach: 'Stagecoach',
  duel: 'Duel', general_store: 'General Store', gatling: 'Gatling', indians: 'Indians!', missed: 'Missed!',
  panic: 'Panic!', saloon: 'Saloon', wells_fargo: 'Wells Fargo',
};

const CARD_DESCRIPTION: Record<string, [string, string]> = {
  barrel: ['Khi bị bắn, lật lá trên cùng: chất cơ hoặc rô giúp né.', 'When shot, reveal the top card: hearts or diamonds dodge the shot.'],
  dynamite: ['Đầu lượt, lật bài: bích từ 2 đến 9 gây 3 sát thương; nếu không, chuyển sang người kế tiếp.', 'At turn start, reveal a card: 2–9 of spades deals 3 damage; otherwise pass Dynamite clockwise.'],
  scope: ['Giảm khoảng cách đến các mục tiêu đi 1.', 'Reduce your distance to other players by 1.'],
  mustang: ['Tăng khoảng cách của người khác đến bạn đi 1.', 'Increase other players’ distance to you by 1.'],
  jail: ['Đặt lên người chơi khác; họ lật bài đầu lượt, nếu không phải cơ thì mất lượt.', 'Play on another player; at turn start they reveal a card and skip their turn unless it is hearts.'],
  remington: ['Vũ khí: tầm bắn 3.', 'Weapon: range 3.'], rev_carabine: ['Vũ khí: tầm bắn 4.', 'Weapon: range 4.'],
  schofield: ['Vũ khí: tầm bắn 2.', 'Weapon: range 2.'], volcanic: ['Vũ khí: tầm bắn 1; không giới hạn số Bang! mỗi lượt.', 'Weapon: range 1; you may play any number of Bang! cards each turn.'],
  winchester: ['Vũ khí: tầm bắn 5.', 'Weapon: range 5.'], bang: ['Bắn một người chơi trong tầm; họ có thể dùng Missed! để né.', 'Shoot a player in range; they may play Missed! to dodge.'],
  beer: ['Hồi 1 máu cho bạn (không có tác dụng khi chỉ còn 2 người).', 'Recover 1 health (has no effect when only 2 players remain).'],
  cat_balou: ['Bỏ một lá trên tay hoặc trên bàn của một người chơi.', 'Discard one card from a player’s hand or table.'],
  stagecoach: ['Rút 2 lá.', 'Draw 2 cards.'], duel: ['Thách đấu một người chơi; hai bên lần lượt bỏ Bang! hoặc chịu sát thương.', 'Challenge a player; take turns discarding Bang! or taking damage.'],
  general_store: ['Lật số lá bằng số người còn sống; mỗi người chọn một lá.', 'Reveal one card per living player; each player chooses one.'],
  gatling: ['Mọi người chơi khác phải né Bang! hoặc chịu 1 sát thương.', 'Every other player must dodge a Bang! or take 1 damage.'],
  indians: ['Mọi người chơi khác bỏ Bang! hoặc chịu 1 sát thương.', 'Every other player discards Bang! or takes 1 damage.'],
  missed: ['Dùng để né một phát Bang!; Calamity Janet cũng dùng lá này để bắn.', 'Dodge a Bang! shot; Calamity Janet can also use this as Bang!.'],
  panic: ['Lấy một lá trên tay hoặc trên bàn của người chơi ở khoảng cách 1.', 'Take a card from the hand or table of a player at distance 1.'],
  saloon: ['Mọi người chơi còn sống hồi 1 máu.', 'All living players recover 1 health.'], wells_fargo: ['Rút 3 lá.', 'Draw 3 cards.'],
};

const CHARACTER_NAMES: Record<string, string> = Object.fromEntries(BASE_CHARACTERS.map((character) => [character.id, character.name]));
const CHARACTER_DESCRIPTION: Record<string, [string, string]> = {
  'bart-cassidy': ['Mỗi khi mất 1 máu, rút 1 lá.', 'Draw 1 card whenever you lose 1 health.'],
  'black-jack': ['Ở lượt rút, rút thêm 1 lá; nếu lá thứ hai đỏ, rút thêm 1 lá nữa.', 'During your draw, reveal the second card; if it is red, draw one more card.'],
  'calamity-janet': ['Có thể dùng Bang! như Missed! và ngược lại.', 'You may use Bang! as Missed! and Missed! as Bang!.'],
  'el-gringo': ['Khi bị người khác gây mất máu, lấy ngẫu nhiên 1 lá trên tay họ.', 'When another player damages you, steal a random card from their hand.'],
  'jesse-jones': ['Lá rút đầu lượt có thể lấy ngẫu nhiên từ tay người chơi khác.', 'For your first draw, you may take a random card from another player’s hand.'],
  jourdonnais: ['Luôn có Barrel: lật bài khi bị bắn; cơ giúp né.', 'You always have a Barrel: reveal a card when shot; hearts dodge the shot.'],
  'kit-carlson': ['Rút 3 lá và chọn 2 lá; lá còn lại đặt xuống bộ bài.', 'Look at the top 3 cards, keep 2, and return the other to the deck.'],
  'lucky-duke': ['Khi lật bài kiểm tra, xem 2 lá và chọn kết quả.', 'Whenever a check reveals a card, reveal 2 and choose the outcome.'],
  'paul-regret': ['Khoảng cách của người khác đến bạn tăng 1.', 'Other players’ distance to you is increased by 1.'],
  'pedro-ramirez': ['Lá rút đầu lượt có thể lấy từ chồng bỏ.', 'For your first draw, you may take the top card of the discard pile.'],
  'rose-doolan': ['Khoảng cách của bạn đến mọi người giảm 1.', 'Your distance to every other player is reduced by 1.'],
  'sid-ketchum': ['Bỏ 2 lá trên tay để hồi 1 máu trong lượt của bạn hoặc khi cứu mạng.', 'Discard 2 cards to recover 1 health during your turn or to save yourself.'],
  'slab-the-killer': ['Bang! của bạn cần 2 lá Missed! để né.', 'Your Bang! shots require 2 Missed! cards to dodge.'],
  'suzy-lafayette': ['Khi không còn bài trên tay, rút 1 lá.', 'Draw 1 card whenever your hand becomes empty.'],
  'vulture-sam': ['Khi người chơi khác bị loại, lấy bài trên tay và trên bàn của họ.', 'When another player is eliminated, take their hand and table cards.'],
  'willy-the-kid': ['Không giới hạn số Bang! bạn có thể dùng mỗi lượt.', 'You may play any number of Bang! cards each turn.'],
};

export const SUIT_SYMBOLS = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' } as const;

export interface PlayerRange { min: number; max: number }

export function basicStartRange(mode: ModeId): PlayerRange {
  const config = MODE_CONFIGS[mode];
  const draftLimitedMax = Math.floor(BASE_CHARACTERS.length / config.draftOptions);
  return { min: config.minPlayers, max: Math.min(config.maxPlayers, draftLimitedMax) };
}

export function canStartWithBasicPool(mode: ModeId, playerCount: number): boolean {
  const range = basicStartRange(mode);
  return canStartMode(mode, playerCount) && playerCount >= range.min && playerCount <= range.max;
}

export function canJoinWithBasicPool(mode: ModeId, playerCount: number): boolean {
  return playerCount < basicStartRange(mode).max;
}

export function cardLabel(key: string, language: Language = 'vi'): string {
  return language === 'en' ? CARD_EN[key] ?? CARD_DEFINITIONS[key]?.name ?? key : CARD_LABELS[key] ?? CARD_DEFINITIONS[key]?.name ?? 'Lá bài';
}

export function cardDescription(key: string, language: Language = 'vi'): string {
  return CARD_DESCRIPTION[key]?.[language === 'en' ? 1 : 0] ?? '';
}

export function characterLabel(id: string, language: Language = 'vi'): string {
  return getCharacterName(id, language);
}

export function getCharacterName(id: string, language: Language = 'vi'): string {
  if (CHARACTER_NAMES[id]) return CHARACTER_NAMES[id]!;
  if (language === 'en') return id.split('-').map((part) => part[0]?.toUpperCase() + part.slice(1)).join(' ');
  return id;
}

export function getCharacterDescription(id: string, language: Language = 'vi'): string {
  return CHARACTER_DESCRIPTION[id]?.[language === 'en' ? 1 : 0] ?? '';
}

export function getModeLabel(mode: ModeId, language: Language = 'vi'): string {
  if (mode === 'bang-classic') return language === 'en' ? 'Bang! Classic' : 'Bang! gốc';
  return MODE_CONFIGS[mode].label;
}

export function getCardLabel(key: string): string {
  return cardLabel(key);
}
