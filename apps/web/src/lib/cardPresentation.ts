import {
  BASE_CHARACTERS,
  CARD_DEFINITIONS,
  MODE_CONFIGS,
  canStartMode,
  draftOptionsForPacks,
  type ModeId,
  type PackId,
} from '@bang/game';
import type { Language } from './i18n';

export const CARD_LABELS: Record<string, string> = {
  barrel: 'Thùng rượu', dynamite: 'Thuốc nổ', scope: 'Ống ngắm', mustang: 'Ngựa Mustang', jail: 'Nhà tù',
  remington: 'Remington', rev_carabine: 'Súng Carabine', schofield: 'Schofield', volcanic: 'Volcanic',
  winchester: 'Winchester', bang: 'Bắn!', beer: 'Bia', cat_balou: 'Cat Balou', stagecoach: 'Xe ngựa',
  duel: 'Đấu súng', general_store: 'Cửa hàng', gatling: 'Súng Gatling', indians: 'Người da đỏ',
  missed: 'Né!', panic: 'Hoảng loạn', saloon: 'Quán rượu', wells_fargo: 'Wells Fargo',  silver: "Silver",
  hideout: "Nơi ẩn náu",
  brawl: "Ẩu đả",
  dodge: "Né đòn",
  punch: "Cú đấm",
  rag_time: "Rag Time",
  springfield: "Springfield",
  tequila: "Tequila",
  whisky: "Whisky",
  bible: "Kinh Thánh",
  buffalo_rifle: "Súng trường Buffalo",
  can_can: "Can Can",
  canteen: "Bình nước",
  conestoga: "Xe Conestoga",
  derringer: "Súng Derringer",
  howitzer: "Pháo Howitzer",
  iron_plate: "Giáp sắt",
  knife: "Dao găm",
  pepperbox: "Súng Pepperbox",
  pony_express: "Pony Express",
  sombrero: "Mũ Sombrero",
  ten_gallon_hat: "Mũ Ten Gallon",
};

const CARD_EN: Record<string, string> = {
  barrel: 'Barrel', dynamite: 'Dynamite', scope: 'Scope', mustang: 'Mustang', jail: 'Jail',
  remington: 'Remington', rev_carabine: 'Rev. Carabine', schofield: 'Schofield', volcanic: 'Volcanic',
  winchester: 'Winchester', bang: 'Bang!', beer: 'Beer', cat_balou: 'Cat Balou', stagecoach: 'Stagecoach',
  duel: 'Duel', general_store: 'General Store', gatling: 'Gatling', indians: 'Indians!', missed: 'Missed!',
  panic: 'Panic!', saloon: 'Saloon', wells_fargo: 'Wells Fargo',  silver: "Silver",
  hideout: "Hideout",
  brawl: "Brawl",
  dodge: "Dodge",
  punch: "Punch",
  rag_time: "Rag Time",
  springfield: "Springfield",
  tequila: "Tequila",
  whisky: "Whisky",
  bible: "Bible",
  buffalo_rifle: "Buffalo Rifle",
  can_can: "Can Can",
  canteen: "Canteen",
  conestoga: "Conestoga",
  derringer: "Derringer",
  howitzer: "Howitzer",
  iron_plate: "Iron Plate",
  knife: "Knife",
  pepperbox: "Pepperbox",
  pony_express: "Pony Express",
  sombrero: "Sombrero",
  ten_gallon_hat: "Ten Gallon Hat",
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
  saloon: ['Mọi người chơi còn sống hồi 1 máu.', 'All living players recover 1 health.'], wells_fargo: ['Rút 3 lá.', 'Draw 3 cards.'],  silver: ["Giảm khoảng cách từ người sở hữu tới người chơi khác đi 1; dùng chung ô giảm khoảng cách 1 với Scope, không cộng dồn.", "Reduce the owner's distance to other players by 1; shares the distance_minus_1 slot with Scope, with no stacking."],
  hideout: ["Tăng khoảng cách từ người chơi khác tới người sở hữu thêm 1; dùng chung ô tăng khoảng cách 1 với Mustang, không cộng dồn.", "Increase other players' distance to the owner by 1; shares the distance_plus_1 slot with Mustang, with no stacking."],
  brawl: ["Bỏ thêm 1 lá khác trên tay cùng Brawl; mỗi người chơi khác phải bỏ 1 lá do bạn chọn: lá ngẫu nhiên trên tay họ hoặc 1 lá đang đặt trước mặt họ. Người không có bài để bỏ thì không bị gì thêm.", "Discard another card from hand together with Brawl; every other player must discard 1 card chosen by you: a random card from their hand or a card in front of them. A player with no card to discard is unaffected."],
  dodge: ["Chơi ngoài lượt để hủy hiệu ứng của 1 lá có biểu tượng BANG! đang nhắm vào bạn (gồm Bang!, Punch, Knife, Derringer, Pepperbox, Buffalo Rifle, Howitzer, Gatling); sau đó rút 1 lá. Không hủy được các lá không có biểu tượng BANG!.", "Play out of turn to cancel the effect of a BANG!-symbol card targeting you (including Bang!, Punch, Knife, Derringer, Pepperbox, Buffalo Rifle, Howitzer, Gatling); then draw 1 card. Cannot cancel cards without the BANG! symbol."],
  punch: ["Gây hiệu ứng BANG! lên một người chơi ở khoảng cách 1. Không tính vào giới hạn 1 lá Bang! mỗi lượt (có thể dùng nhiều lá cùng loại/lá khác miễn có bài).", "Cause a BANG! effect against a player at distance 1. Does not count toward the one Bang! card per turn limit."],
  rag_time: ["Bỏ thêm 1 lá khác trên tay cùng Rag Time; lấy 1 lá ngẫu nhiên trên tay hoặc chọn 1 lá đang đặt trước mặt của bất kỳ người chơi nào, đưa vào tay bạn.", "Discard another card from hand together with Rag Time; take 1 random card from the hand or choose 1 card in front of any player and add it to your hand."],
  springfield: ["Bỏ thêm 1 lá khác trên tay cùng Springfield; buộc 1 người chơi bất kỳ bỏ 1 lá do bạn chọn: lá ngẫu nhiên trên tay họ hoặc 1 lá đang đặt trước mặt họ.", "Discard another card from hand together with Springfield; force any one player to discard 1 card chosen by you: a random card from their hand or a card in front of them."],
  tequila: ["Bỏ thêm 1 lá khác trên tay cùng Tequila; chọn bất kỳ người chơi nào (kể cả bạn) hồi 1 máu, tối đa không vượt quá máu ban đầu. Có thể chọn người đang đầy máu (vẫn mất lá).", "Discard another card from hand together with Tequila; choose any player (including yourself) to recover 1 health, up to starting max HP. May choose a player already at full HP (the cards are still spent)."],
  whisky: ["Bỏ thêm 1 lá khác trên tay cùng Whisky; bản thân người dùng hồi 2 máu, tối đa không vượt quá máu ban đầu.", "Discard another card from hand together with Whisky; the user recovers 2 health, up to starting max HP."],
  bible: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn), sau đó rút 1 lá.", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you), then draw 1 card."],
  buffalo_rifle: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên bất kỳ người chơi nào, không giới hạn khoảng cách. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against any player regardless of distance. Does not count toward the one Bang! card per turn limit."],
  can_can: ["Bỏ thẻ khỏi bàn; chọn 1 người chơi bất kỳ và chọn 1 lá đang đặt trước mặt người đó để họ bỏ lá đó. Không tác dụng lên bài trên tay.", "Discard this card from the table; choose any player and choose 1 card in front of them to discard. Does not affect cards in hand."],
  canteen: ["Bỏ thẻ khỏi bàn để bản thân hồi 1 máu, tối đa không vượt quá máu ban đầu. Không dùng ngoài lượt để cứu mạng khi hấp hối.", "Discard this card from the table to recover 1 health for yourself, up to starting max HP. Cannot be used out of turn to save yourself from elimination."],
  conestoga: ["Bỏ thẻ khỏi bàn để lấy 1 lá ngẫu nhiên trên tay hoặc chọn 1 lá đang đặt trước mặt của bất kỳ người chơi nào, đưa vào tay bạn.", "Discard this card from the table to take 1 random card from the hand or choose 1 card in front of any player and add it to your hand."],
  derringer: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên một người chơi ở khoảng cách 1, rồi rút 1 lá. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against a player at distance 1, then draw 1 card. Does not count toward the one Bang! card per turn limit."],
  howitzer: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên tất cả người chơi khác, không phụ thuộc khoảng cách. Không tính vào giới hạn 1 lá Bang! mỗi lượt (xử lý giống Gatling).", "Discard this card from the table to cause a BANG! effect against all other players regardless of distance. Does not count toward the one Bang! card per turn limit (treated like Gatling)."],
  iron_plate: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn).", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you)."],
  knife: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên một người chơi ở khoảng cách 1. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against a player at distance 1. Does not count toward the one Bang! card per turn limit."],
  pepperbox: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên một người chơi trong tầm bắn của vũ khí hiện tại. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against a player within the current weapon's range. Does not count toward the one Bang! card per turn limit."],
  pony_express: ["Bỏ thẻ khỏi bàn để rút 3 lá từ deck.", "Discard this card from the table to draw 3 cards from the deck."],
  sombrero: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn).", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you)."],
  ten_gallon_hat: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn).", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you)."],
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

export function basicStartRange(mode: ModeId, selectedPacks: readonly PackId[] = ['basic']): PlayerRange {
  const config = MODE_CONFIGS[mode];
  const draftLimitedMax = Math.floor(BASE_CHARACTERS.length / draftOptionsForPacks(selectedPacks));
  return { min: config.minPlayers, max: Math.min(config.maxPlayers, draftLimitedMax) };
}

export function canStartWithBasicPool(mode: ModeId, playerCount: number, selectedPacks: readonly PackId[] = ['basic']): boolean {
  const range = basicStartRange(mode, selectedPacks);
  return canStartMode(mode, playerCount) && playerCount >= range.min && playerCount <= range.max;
}

export function canJoinWithBasicPool(mode: ModeId, playerCount: number, selectedPacks: readonly PackId[] = ['basic']): boolean {
  return playerCount < basicStartRange(mode, selectedPacks).max;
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
