import {
  ALL_CHARACTERS,
  BASE_CHARACTERS,
  CARD_DEFINITIONS,
  MODE_CONFIGS,
  canStartMode,
  characterPoolForPacks,
  draftOptionsForPacks,
  maxPlayersForMode,
  type ModeId,
  type PackId,
} from '@bang/game';
import type { Language } from './i18n';

export const CARD_LABELS: Record<string, string> = {
  barrel: 'Thùng rượu', dynamite: 'Thuốc nổ', scope: 'Ống ngắm', mustang: 'Ngựa Mustang', jail: 'Nhà tù',
  remington: 'Remington', rev_carabine: 'Súng Carabine', schofield: 'Schofield', volcanic: 'Volcanic',
  winchester: 'Winchester', bang: 'Bang!', beer: 'Bia', cat_balou: 'Cat Balou', stagecoach: 'Xe ngựa',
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
  bandidos: "Bandidos", chay_nguoc: "Chạy ngược", fantasma: "Hồn ma", fuga: "Tẩu thoát",
  lemat: "LeMat", mira: "Mục tiêu", poker: "Poker", ran_duoi_chuong: "Rắn đuôi chuông",
  salvo: "Cứu cánh", shotgun: "Shotgun", sventagliata: "Sventagliata", taglia: "Tiền thưởng",
  tomahawk: "Tomahawk", tornado: "Tornado", ultimo_giro: "Cược gọi cuối cùng",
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
  bandidos: "Bandidos", chay_nguoc: "Chay Nguoc", fantasma: "Fantasma", fuga: "Escape",
  lemat: "LeMat", mira: "Aim", poker: "Poker", ran_duoi_chuong: "Rattlesnake",
  salvo: "Saved!", shotgun: "Shotgun", sventagliata: "Fanning", taglia: "Bounty",
  tomahawk: "Tomahawk", tornado: "Tornado", ultimo_giro: "Last Call",
};

const CARD_DESCRIPTION: Record<string, [string, string]> = {
  barrel: ['Khi bị bắn, lật lá trên cùng: chất Cơ hoặc Rô giúp né.', 'When shot, reveal the top card: hearts or diamonds dodge the shot.'],
  dynamite: ['Đầu lượt, lật bài: bích từ 2 đến 9 gây 3 sát thương; nếu không, chuyển sang người kế tiếp.', 'At turn start, reveal a card: 2–9 of spades deals 3 damage; otherwise pass Dynamite clockwise.'],
  scope: ['Giảm khoảng cách đến các mục tiêu đi 1.', 'Reduce your distance to other players by 1.'],
  mustang: ['Tăng khoảng cách của người khác đến bạn đi 1.', 'Increase other players’ distance to you by 1.'],
  jail: ['Đặt lên người chơi khác. Đầu lượt họ lật bài: không phải chất Cơ thì mất lượt.', 'Play on another player; at turn start they reveal a card and skip their turn unless it is hearts.'],
  remington: ['Vũ khí: tầm bắn 3.', 'Weapon: range 3.'], rev_carabine: ['Vũ khí: tầm bắn 4.', 'Weapon: range 4.'],
  schofield: ['Vũ khí: tầm bắn 2.', 'Weapon: range 2.'], volcanic: ['Vũ khí: tầm bắn 1; không giới hạn số Bang! mỗi lượt.', 'Weapon: range 1; you may play any number of Bang! cards each turn.'],
  winchester: ['Vũ khí: tầm bắn 5.', 'Weapon: range 5.'], bang: ['Bắn một người chơi trong tầm; họ có thể dùng Né! để né.', 'Shoot a player in range; they may play Missed! to dodge.'],
  beer: ['Hồi 1 máu (không có tác dụng khi chỉ còn 2 người chơi).', 'Recover 1 health (has no effect when only 2 players remain).'],
  cat_balou: ['Bỏ 1 lá trên tay hoặc trước mặt của một người chơi.', 'Discard one card from a player’s hand or table.'],
  stagecoach: ['Rút 2 lá.', 'Draw 2 cards.'], duel: ['Thách đấu một người chơi; hai bên lần lượt bỏ 1 lá Bang! hoặc chịu 1 sát thương.', 'Challenge a player; take turns discarding Bang! or taking damage.'],
  general_store: ['Lật số lá bằng số người còn sống; mỗi người lần lượt chọn 1 lá.', 'Reveal one card per living player; each player chooses one.'],
  gatling: ['Mọi người chơi khác phải dùng Né! hoặc chịu 1 sát thương.', 'Every other player must dodge a Bang! or take 1 damage.'],
  indians: ['Mọi người chơi khác phải bỏ 1 lá Bang! hoặc chịu 1 sát thương.', 'Every other player discards Bang! or takes 1 damage.'],
  missed: ['Dùng để né một phát Bang!; Calamity Janet cũng dùng lá này để bắn.', 'Dodge a Bang! shot; Calamity Janet can also use this as Bang!.'],
  panic: ['Lấy 1 lá trên tay hoặc trước mặt của người chơi ở khoảng cách 1.', 'Take a card from the hand or table of a player at distance 1.'],
  saloon: ['Mọi người chơi còn sống hồi 1 máu.', 'All living players recover 1 health.'], wells_fargo: ['Rút 3 lá.', 'Draw 3 cards.'],  silver: ["Giảm khoảng cách từ người sở hữu tới người chơi khác đi 1; dùng chung ô giảm khoảng cách 1 với Scope, không cộng dồn.", "Reduce the owner's distance to other players by 1; shares the distance_minus_1 slot with Scope, with no stacking."],
  hideout: ["Tăng khoảng cách từ người chơi khác tới người sở hữu thêm 1; dùng chung ô tăng khoảng cách 1 với Mustang, không cộng dồn.", "Increase other players' distance to the owner by 1; shares the distance_plus_1 slot with Mustang, with no stacking."],
  brawl: ["Bỏ thêm 1 lá khác trên tay cùng Brawl. Mỗi người chơi khác phải bỏ 1 lá do bạn chọn: lá ngẫu nhiên trên tay hoặc 1 lá trước mặt họ. Ai không có bài để bỏ thì không bị gì.", "Discard another card from hand together with Brawl; every other player must discard 1 card chosen by you: a random card from their hand or a card in front of them. A player with no card to discard is unaffected."],
  dodge: ["Chơi ngoài lượt để hủy 1 lá có biểu tượng BANG! đang nhắm vào bạn (Bang!, Punch, Knife, Derringer, Pepperbox, Buffalo Rifle, Howitzer, Gatling), sau đó rút 1 lá. Không hủy được lá không có biểu tượng BANG!.", "Play out of turn to cancel the effect of a BANG!-symbol card targeting you (including Bang!, Punch, Knife, Derringer, Pepperbox, Buffalo Rifle, Howitzer, Gatling); then draw 1 card. Cannot cancel cards without the BANG! symbol."],
  punch: ["Gây hiệu ứng lên một người chơi ở khoảng cách 1 như một phát Bang!. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Cause a BANG! effect against a player at distance 1. Does not count toward the one Bang! card per turn limit."],
  rag_time: ["Bỏ thêm 1 lá khác trên tay cùng Rag Time. Lấy 1 lá ngẫu nhiên trên tay hoặc chọn 1 lá trước mặt của bất kỳ người chơi nào, đưa vào tay bạn.", "Discard another card from hand together with Rag Time; take 1 random card from the hand or choose 1 card in front of any player and add it to your hand."],
  springfield: ["Bỏ thêm 1 lá khác trên tay cùng Springfield, sau đó gây hiệu ứng như Bang! lên 1 người chơi bất kỳ bạn chọn, không giới hạn khoảng cách.", "Discard another card from hand together with Springfield; then cause a BANG! effect against any one player of your choice, regardless of distance."],
  tequila: ["Bỏ thêm 1 lá khác trên tay cùng Tequila; chọn 1 người chơi (kể cả bạn) hồi 1 máu, không vượt quá máu tối đa. Có thể chọn người đang đầy máu (vẫn mất lá).", "Discard another card from hand together with Tequila; choose any player (including yourself) to recover 1 health, up to starting max HP. May choose a player already at full HP (the cards are still spent)."],
  whisky: ["Bỏ thêm 1 lá khác trên tay cùng Whisky; bạn hồi 2 máu, không vượt quá máu tối đa.", "Discard another card from hand together with Whisky; the user recovers 2 health, up to starting max HP."],
  bible: ["Bỏ lá này khỏi bàn để tính như Né! (hủy 1 lá có biểu tượng BANG! đang nhắm vào bạn), sau đó rút 1 lá.", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you), then draw 1 card."],
  buffalo_rifle: ["Bỏ lá này khỏi bàn để gây hiệu ứng như Bang! lên bất kỳ người chơi nào, không giới hạn khoảng cách. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against any player regardless of distance. Does not count toward the one Bang! card per turn limit."],
  can_can: ["Bỏ lá này khỏi bàn; chọn 1 người chơi và buộc họ bỏ 1 lá do bạn chọn: lá ngẫu nhiên trên tay hoặc 1 lá trước mặt họ.", "Discard this card from the table; choose any player and force them to discard 1 card chosen by you: a random card from their hand or a card in front of them."],
  canteen: ["Bỏ lá này khỏi bàn để hồi 1 máu, không vượt quá máu tối đa. Không dùng ngoài lượt để cứu mạng khi sắp bị hạ.", "Discard this card from the table to recover 1 health for yourself, up to starting max HP. Cannot be used out of turn to save yourself from elimination."],
  conestoga: ["Bỏ lá này khỏi bàn để lấy 1 lá ngẫu nhiên trên tay hoặc chọn 1 lá trước mặt của bất kỳ người chơi nào, đưa vào tay bạn.", "Discard this card from the table to take 1 random card from the hand or choose 1 card in front of any player and add it to your hand."],
  derringer: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên một người chơi ở khoảng cách 1, rồi rút 1 lá. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against a player at distance 1, then draw 1 card. Does not count toward the one Bang! card per turn limit."],
  howitzer: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên tất cả người chơi khác, không phụ thuộc khoảng cách. Không tính vào giới hạn 1 lá Bang! mỗi lượt (xử lý giống Gatling).", "Discard this card from the table to cause a BANG! effect against all other players regardless of distance. Does not count toward the one Bang! card per turn limit (treated like Gatling)."],
  iron_plate: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn).", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you)."],
  knife: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên một người chơi ở khoảng cách 1. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against a player at distance 1. Does not count toward the one Bang! card per turn limit."],
  pepperbox: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên một người chơi trong tầm bắn của vũ khí hiện tại. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against a player within the current weapon's range. Does not count toward the one Bang! card per turn limit."],
  pony_express: ["Bỏ thẻ khỏi bàn để rút 3 lá từ deck.", "Discard this card from the table to draw 3 cards from the deck."],
  sombrero: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn).", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you)."],
  ten_gallon_hat: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn).", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you)."],
  bandidos: ['Mỗi người chơi khác chọn: bỏ 2 lá trên tay (1 lá nếu chỉ có 1) hoặc mất 1 máu.', 'Each other player chooses: discard 2 hand cards (1 if they have only 1) or lose 1 life.'],
  chay_nguoc: ['Được tính như lá Né!. Khi dùng để né, người bắn bạn trở thành mục tiêu của một phát Bang!', 'Counts as Missed!. When used to dodge, the shooter becomes the target of a Bang!.'],
  fantasma: ['Đặt lên người chơi đã bị loại nhưng còn trong bàn để họ trở lại ván ở dạng hồn ma (không có máu, không tăng/giảm máu, bỏ hết bài trên tay cuối lượt). Nếu Hồn ma rời bàn, hồn ma rời ván lần nữa.', 'Play on an eliminated player still at the table to return them as a ghost (no life, no life changes, discard hand at end of turn). If Fantasma leaves play, the ghost exits again.'],
  fuga: ['Có thể chơi ngoài lượt để tránh hiệu ứng lá viền nâu (trừ Bang!) đang ảnh hưởng tới bạn, kể cả lá ảnh hưởng nhiều người.', 'Play out of turn to avoid a brown-card effect (except Bang!) affecting you, including multi-player effects.'],
  lemat: ['Vũ khí: tầm bắn 1. Trong lượt, có thể dùng bất kỳ lá nào trên tay như lá Bang!; lá đó tính vào giới hạn 1 lá Bang! mỗi lượt.', 'Weapon: range 1. During your turn you may use any hand card as Bang!; it counts toward your one Bang! per turn.'],
  mira: ['Chơi cùng với lá Bang!. Nếu mục tiêu không né được, họ mất 2 máu; chỉ cần 1 lá Né! để né.', 'Play with a Bang!. If the target fails to dodge, they lose 2 life; one Missed! still avoids it.'],
  poker: ['Mọi người chơi khác bỏ 1 lá trên tay cùng lúc. Nếu không có lá Át nào bị bỏ, bạn được lấy tối đa 2 lá trong số vừa bỏ.', 'Every other player discards one hand card simultaneously. If no Ace was discarded, you may take up to two of those discarded cards.'],
  ran_duoi_chuong: ['Chơi trước mặt người chơi bất kỳ. Đầu lượt họ lật 1 lá: nếu là Bích, họ mất 1 máu. Lá vẫn ở lại cho đến khi bị gỡ. Thứ tự kiểm tra: Thuốc nổ → Nhà tù → Rắn đuôi chuông.', 'Play in front of any player. At the start of their turn reveal one card: if Spades, they lose 1 life. Stays in play until removed. Check order: Dynamite → Jail → Rattlesnake.'],
  salvo: ['Có thể chơi ngoài lượt để ngăn một người chơi (kể cả bạn) mất 1 máu. Nếu người đó còn sống, chọn cho họ lấy 2 lá từ tay hoặc rút 2 lá.', 'Play out of turn to prevent a player (including you) from losing 1 life. If they survive, choose to have them take 2 cards from hand or draw 2.'],
  shotgun: ['Vũ khí: tầm bắn 1. Mỗi khi bạn bắn một người chơi, người đó phải tự bỏ 1 lá trên tay.', 'Weapon: range 1. Whenever you shoot a player, they must discard one hand card of their choice.'],
  sventagliata: ['Tính là lá Bang! duy nhất của lượt. Bắn 1 mục tiêu trong tầm, sau đó bắt buộc bắn phát thứ hai vào mục tiêu khác trong tầm và cách mục tiêu đầu 1 ô; phát hai vẫn bắn dù phát đầu bị né.', 'Counts as your one Bang! this turn. Shoot a target in range, then a mandatory second shot at a different target in range and distance 1 from the first; the second fires even if the first is dodged.'],
  taglia: ['Chơi trước mặt người chơi bất kỳ. Khi người đó bị Bang! trúng, người bắn được rút 1 lá. Ở lại cho đến khi bị gỡ.', 'Play in front of any player. When they are hit by a Bang!, the shooter draws 1 card. Stays in play until removed.'],
  tomahawk: ['Hiệu ứng Bang! lên một người chơi ở khoảng cách 1 hoặc 2 (tối đa 2).', 'Bang! effect against a player at distance 1 or 2 (maximum 2).'],
  tornado: ['Mọi người chơi bỏ 1 lá trên tay nếu có, sau đó rút 2 lá (kể cả người không có bài trên tay).', 'Every player discards one hand card if able, then draws 2 cards (even with no hand cards).'],
  ultimo_giro: ['Hiệu ứng Bia: hồi 1 máu. Chỉ dùng được khi còn đúng 2 người chơi sống, không dùng ngoài lượt.', 'Beer effect: recover 1 life. May be played only with exactly 2 players alive, never out of turn.'],
};

const CHARACTER_NAMES: Record<string, string> = Object.fromEntries(ALL_CHARACTERS.map((character) => [character.id, character.name]));
const CHARACTER_DESCRIPTION: Record<string, [string, string]> = {
  'bart-cassidy': ['Mỗi khi mất 1 máu, rút 1 lá.', 'Draw 1 card whenever you lose 1 health.'],
  'black-jack': ['Ở lượt rút, rút thêm 1 lá; nếu lá thứ hai đỏ, rút thêm 1 lá nữa.', 'During your draw, reveal the second card; if it is red, draw one more card.'],
  'calamity-janet': ['Có thể dùng Bang! như Né! và ngược lại.', 'You may use Bang! as Missed! and Missed! as Bang!.'],
  'el-gringo': ['Khi bị người khác gây mất máu, lấy ngẫu nhiên 1 lá trên tay họ.', 'When another player damages you, steal a random card from their hand.'],
  'jesse-jones': ['Lá rút đầu lượt có thể lấy ngẫu nhiên từ tay người chơi khác.', 'For your first draw, you may take a random card from another player’s hand.'],
  jourdonnais: ['Luôn có sẵn Barrel: lật bài khi bị bắn; chất Cơ giúp né.', 'You always have a Barrel: reveal a card when shot; hearts dodge the shot.'],
  'kit-carlson': ['Xem 3 lá đầu bộ bài, giữ 2 lá và đặt lá còn lại lên đầu bộ bài.', 'Look at the top 3 cards, keep 2, and return the other to the deck.'],
  'lucky-duke': ['Mỗi khi phải lật bài kiểm tra, lật 2 lá và chọn 1 lá để tính kết quả.', 'Whenever a check reveals a card, reveal 2 and choose the outcome.'],
  'paul-regret': ['Khoảng cách của người khác đến bạn tăng 1.', 'Other players’ distance to you is increased by 1.'],
  'pedro-ramirez': ['Đầu lượt: nếu chồng hủy có bài, lấy 1 lá bất kỳ hoặc bỏ qua để rút 2 lá; nếu trống thì rút 2 lá.', 'At the start of your turn: if the discard pile has cards, take any 1 or skip to draw 2; if empty, draw 2.'],
  'rose-doolan': ['Khoảng cách từ bạn đến mọi người giảm 1.', 'Your distance to every other player is reduced by 1.'],
  'sid-ketchum': ['Bỏ 2 lá trên tay để hồi 1 máu trong lượt của bạn hoặc khi cứu mạng.', 'Discard 2 cards to recover 1 health during your turn or to save yourself.'],
  'slab-the-killer': ['Phát Bang! của bạn cần 2 lá Né! để né.', 'Your Bang! shots require 2 Missed! cards to dodge.'],
  'suzy-lafayette': ['Khi không còn bài trên tay, rút 1 lá; trong Duel chỉ rút sau khi Duel kết thúc.', 'Draw 1 card whenever your hand becomes empty; in a Duel, draw only after it ends.'],
  'vulture-sam': ['Khi người chơi khác bị loại, lấy toàn bộ bài trên tay và trước mặt của họ.', 'When another player is eliminated, take their hand and table cards.'],
  'willy-the-kid': ['Không giới hạn số lá Bang! được dùng mỗi lượt.', 'You may play any number of Bang! cards each turn.'],
  'apache-kid': ['Miễn nhiễm lá Rô của người khác nhắm vào bạn; không có tác dụng trong Duel.', 'You are unaffected by opponents’ Diamond cards played against you; this ability does not work during a Duel.'],
  'belle-star': ['Trong lượt của bạn, các lá trước mặt người chơi khác không có tác dụng.', 'During your turn, cards in front of other players have no effect.'],
  'bill-noface': ['Ở lượt rút, rút 1 lá cộng thêm 1 lá cho mỗi máu đã mất.', 'During your draw phase, draw 1 card plus 1 for each missing life point.'],
  'chuck-wengam': ['Trong lượt, có thể mất 1 máu để rút 2 lá; không thể mất máu cuối cùng theo cách này.', 'During your turn, lose 1 life to draw 2 cards; you cannot lose your last life this way.'],
  'doc-holiday': ['Trong lượt, có thể bỏ 2 lá trên tay để dùng thay cho Bang!, không giới hạn số lần và tầm bắn.', 'During your turn, discard 2 cards from hand to use as BANG!, with unlimited uses and no range limit.'],
  'elena-fuente': ['Có thể dùng bất kỳ lá bài nào trên tay thay cho Né!.', 'You may use any card in hand as Missed!.'],
  'greg-digger': ['Mỗi khi người chơi khác bị loại, hồi 2 máu và tăng máu tối đa thêm 2.', 'Whenever another player is eliminated, recover 2 health and increase your max HP by 2.'],
  'herb-hunter': ['Mỗi khi người chơi khác bị loại, rút 1 lá; mỗi giai đoạn rút bài rút thêm 1 lá.', 'Whenever another player is eliminated, draw 1 card; draw 1 extra card during your draw phase.'],
  'jose-delgado': ['Trong lượt, một lần, bỏ 2 lá viền xanh trên tay để rút 2 lá.', 'Once during your turn, discard 2 blue-bordered cards from hand to draw 2 cards.'],
  'molly-stark': ['Khi đánh được bài ngoài lượt, rút 1 lá; trong Duel chỉ rút sau khi Duel kết thúc.', 'When you play a card out of turn, draw 1 card; in a Duel, draw only after it ends.'],
  'pat-brennan': ['Ở lượt rút, chọn rút 2 lá hoặc lấy 1 lá đang đặt trước mặt bất kỳ người chơi nào.', 'During your draw phase, choose to draw 2 cards or take 1 card from in front of any player.'],
  'pixie-pete': ['Ở lượt rút, rút 3 lá thay vì 2.', 'During your draw phase, draw 3 cards instead of 2.'],
  'sean-mallory': ['Cuối lượt có thể giữ tối đa 10 lá trên tay.', 'At the end of your turn, you may hold up to 10 cards in hand.'],
  'tequila-joe': ['Mỗi lần chơi Bia, hồi 2 máu; Quán rượu, Tequila và Bình nước vẫn chỉ hồi 1.', 'Whenever you play Beer, regain 2 life points; Saloon, Tequila and Canteen still recover only 1.'],
  'vera-custer': ['Sau khi rút bài đầu lượt, có thể sao chép năng lực của 1 nhân vật còn sống đến lượt sau. Nếu bị Nhà tù, không sao chép được nhưng vẫn giữ năng lực đã sao chép.', 'After your draw phase, you may copy the ability of any living character until your next turn. If jailed, you cannot copy but keep the previously copied ability.'],
  'tuco-franziskaner': ['Trong giai đoạn rút bài, nếu không có lá viền xanh nào trước mặt, rút thêm 2 lá.', 'During your draw phase, if you have no blue card in play, draw 2 extra cards.'],
  'greygory-deck': ['Đầu lượt, rút ngẫu nhiên 2 lá nhân vật chưa dùng; bạn có tất cả kỹ năng của các nhân vật đó.', 'At the start of your turn, draw 2 random unused character cards; you gain all abilities of those characters.'],
  'flint-westwood': ['Trong lượt, một lần, trao đổi 1 lá trên tay với 2 lá ngẫu nhiên từ tay người chơi khác.', 'Once during your turn, you may exchange 1 card from your hand for 2 random cards from another player’s hand.'],
  'black-flower': ['Một lần trong lượt, có thể bỏ bất kỳ lá chất ♠ để dùng thêm một phát Bang! (không tính giới hạn Bang! mỗi lượt).', 'Once during your turn, you may discard any Spade card to use an extra BANG! (does not count toward the Bang! limit).'],
  'colorado-bill': ['Mỗi lần chơi lá Bang!, rút 1 lá trên đầu bộ bài. Nếu lá đó là chất ♠, phát Bang! này không thể bị né.', 'Whenever you play a Bang! card, draw the top card of the deck. If it is a Spade, this Bang! cannot be avoided.'],
  'der-spot-burst-ringer': ['Một lần trong lượt, có thể dùng lá Bang! trên tay như Gatling (không tính giới hạn Bang! mỗi lượt).', 'Once during your turn, you may play a Bang! card from hand as Gatling (does not count toward the Bang! limit).'],
  'evelyn-shebang': ['Trong giai đoạn rút bài, có thể bỏ qua một số lá. Mỗi lá bỏ qua, bắn 1 phát Bang! lên một người chơi khác trong tầm.', 'During your draw phase, you may skip drawing some cards. For each skipped card, shoot a Bang! at a different player in range.'],
  'henry-block': ['Mỗi khi người chơi khác rút hoặc bỏ một lá của bạn (trên tay hoặc trước mặt), người đó bị bắn 1 phát Bang! ngay trước khi hiệu ứng đó xử lý.', 'Whenever another player draws or discards one of your cards (hand or in play), that player is shot by a Bang! before that effect resolves.'],
  'lemonade-jim': ['Mỗi lần người chơi khác dùng Bia, bạn có thể bỏ 1 lá trên tay để hồi 1 máu.', 'Each time another player plays a Beer, you may discard a card from hand to recover 1 health.'],
  'mick-defender': ['Nếu bạn là mục tiêu của một lá khác ngoài Bang!, bạn có thể dùng Né! để tránh hiệu ứng của lá đó.', 'If you are targeted by a card other than Bang!, you may use Missed! to avoid its effect.'],
  'big-spencer': ['Bắt đầu với 5 lá bài. Không thể chơi lá Né!.', 'You start with 5 cards. You cannot play Missed! cards.'],
  'gary-looter': ['Lấy tất cả các lá bài thừa mà người chơi khác bỏ vào cuối lượt của họ.', 'You take all excess cards other players discard at the end of their turn.'],
  'john-pain': ['Khi còn dưới 6 lá trên tay, mỗi khi bất kỳ ai rút bài, bạn cũng rút thêm 1 lá (tối đa 6 lá).', 'While you have fewer than 6 cards in hand, whenever any player draws a card, you also draw 1 card (up to 6 cards in hand).'],
  'lee-van-kliff': ['Trong lượt, có thể bỏ 1 lá Bang! trên tay để lặp lại tác dụng của lá viền nâu bạn vừa chơi (mỗi hiệu ứng 1 lần).', 'During your turn, you may discard a Bang! card from hand to repeat the effect of the brown-bordered card you just played (once per effect).'],
  'teren-kill': ['Mỗi lần bạn sắp bị loại, lật lá trên cùng của bộ bài: nếu không phải chất ♠, bạn giữ 1 máu và được rút lá đó.', 'Each time you would be eliminated, reveal the top card of the deck: if it is not a Spade, you stay at 1 health and draw that card.'],
  'youl-grinner': ['Trước giai đoạn rút bài, mỗi người chơi khác có nhiều bài hơn bạn phải chọn đưa cho bạn 1 lá.', 'Before your draw phase, each other player with more cards in hand than you must give you 1 card of their choice.'],
};

export const SUIT_SYMBOLS = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' } as const;

export interface PlayerRange { min: number; max: number }

export function basicStartRange(mode: ModeId, selectedPacks: readonly PackId[] = ['basic']): PlayerRange {
  const config = MODE_CONFIGS[mode];
  const poolSize = characterPoolForPacks(selectedPacks).length;
  const draftLimitedMax = Math.floor(poolSize / draftOptionsForPacks(selectedPacks));
  return {
    min: config.minPlayers,
    max: Math.min(maxPlayersForMode(mode, selectedPacks), draftLimitedMax),
  };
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
const EVENT_DESCRIPTION: Record<string, { name: [string, string]; description: [string, string] }> = {
  blessing: { name: ['Ban phước', 'Blessing'], description: ['Tất cả thẻ bài được tính là chất Cơ.', 'All cards count as Hearts.'] },
  curse: { name: ['Lời nguyền', 'Curse'], description: ['Tất cả thẻ bài được tính là chất Bích.', 'All cards count as Spades.'] },
  'ghost-town': { name: ['Thành phố ma', 'Ghost Town'], description: ['Người chơi bị loại trở lại thành hồn ma trong lượt của họ, rút 3 lá và không chết; cuối lượt rời ván.', 'Eliminated players return as ghosts on their turn, draw 3 and cannot die; they leave play at turn end.'] },
  'gold-rush': { name: ['Cơn sốt vàng', 'Gold Rush'], description: ['Lượt đi đổi chiều ngược kim đồng hồ, bắt đầu từ Cảnh sát trưởng; rút bài và Dynamite vẫn theo chiều kim đồng hồ.', 'Turn order runs counter-clockwise starting from the Sheriff; card draws and Dynamite still move clockwise.'] },
  hangover: { name: ['Say rượu', 'Hangover'], description: ['Tất cả nhân vật mất năng lực đặc biệt.', 'All characters lose their special abilities.'] },
  'high-noon': { name: ['Giữa trưa', 'High Noon'], description: ['Mỗi người chơi mất 1 máu ngay khi bắt đầu lượt của mình.', 'Each player loses 1 life at the start of their turn.'] },
  shootout: { name: ['Đấu súng', 'Shootout'], description: ['Mỗi người chơi có thể dùng 2 lá Bang! trong mỗi lượt.', 'Each player may play 2 Bang! cards per turn.'] },
  'the-daltons': { name: ['Băng Dalton', 'The Daltons'], description: ['Khi lá này xuất hiện, mỗi người có lá trên bàn phải chọn bỏ 1 lá.', 'When revealed, each player with a card in play must choose and discard one.'] },
  'the-doctor': { name: ['Bác sĩ', 'The Doctor'], description: ['Khi lá này xuất hiện, những người còn sống ít máu nhất hồi 1 máu.', 'When revealed, each living player tied for the fewest life points regains 1.'] },
  'the-reverend': { name: ['Mục sư', 'The Reverend'], description: ['Không ai được dùng lá Bia trong lượt của mình.', 'Players cannot play Beer during their turn.'] },
  'the-sermon': { name: ['Bài giảng', 'The Sermon'], description: ['Không ai được dùng lá Bang! trong lượt của mình.', 'Players cannot play Bang! cards during their turn.'] },
  thirst: { name: ['Khát nước', 'Thirst'], description: ['Mỗi người rút ít hơn 1 lá so với bình thường trong giai đoạn rút bài.', 'Players draw one fewer card than normal during the draw phase.'] },
  'train-arrival': { name: ['Tàu đến', 'Train Arrival'], description: ['Mỗi người rút thêm 1 lá trong giai đoạn rút bài.', 'Players draw one additional card during the draw phase.'] },
  ranch: { name: ['Trang trại', 'Ranch'], description: ['Cuối giai đoạn rút bài, người chơi có thể bỏ một số lá trên tay để rút bù đủ số lá đã bỏ.', 'At the end of phase 1, a player may discard hand cards to draw back the same number.'] },
  'a-fistful-of-cards': { name: ['Một nắm bài', 'A Fistful of Cards'], description: ['Khi bắt đầu lượt, người chơi bị tấn công bởi số lá Bang! bằng số bài đang giữ trên tay.', 'At turn start, the player is attacked by as many Bang! as the cards in their hand.'] },
  'dead-man': { name: ['Người chết', 'Dead Man'], description: ['Người chơi đầu tiên bị loại trở lại với 2 máu và 2 lá bài.', 'The first eliminated player returns with 2 life and 2 cards.'] },
  vendetta: { name: ['Huyết thù', 'Vendetta'], description: ['Cuối lượt, người chơi rút 1 lá; nếu là Cơ thì được chơi thêm 1 lượt (không kích hoạt lại Vendetta).', 'At turn end, draw 1 card; if Hearts, take another turn without triggering Vendetta again.'] },
  lasso: { name: ['Dây thòng lọng', 'Lasso'], description: ['Tất cả lá đặt trước mặt người chơi đều không có tác dụng.', 'All cards in play in front of players have no effect.'] },
  'blood-brothers': { name: ['Anh em ruột', 'Blood Brothers'], description: ['Đầu lượt, người chơi mất 1 máu (trừ khi chỉ còn 1 máu) để trao 1 máu cho 1 người chơi bất kỳ do họ chọn.', 'At turn start, the player loses 1 life (unless at 1 life) to give 1 life to any player of their choice.'] },
  ambush: { name: ['Phục kích', 'Ambush'], description: ['Khoảng cách giữa hai người chơi bất kỳ là 1, chỉ bị điều chỉnh bởi các lá đặt trước mặt.', 'Distance between any two players is 1, modified only by cards in play in front of them.'] },
  sniper: { name: ['Bắn tỉa', 'Sniper'], description: ['Có thể bỏ 2 lá Bang! để tấn công một người chơi khác; tính là 1 lá Bang! nhưng cần 2 lá Né! để né.', 'Discard 2 Bang! to attack another player; counts as 1 Bang! but needs 2 Missed! to dodge.'] },
  'abandoned-mine': { name: ['Mỏ bỏ hoang', 'Abandoned Mine'], description: ['Trong giai đoạn 1, rút từ chồng bài hủy nếu bộ rút hết. Cuối lượt, bài bỏ vì quá giới hạn tay được đặt úp lên trên bộ rút.', 'In phase 1, draw from the discard pile when the draw deck is empty. In phase 3, hand-limit discards go face down on top of the draw deck.'] },
  'russian-roulette': { name: ['Cò súng Nga', 'Russian Roulette'], description: ['Bắt đầu từ Cảnh sát trưởng, mỗi người bỏ 1 lá Né!; ai không bỏ được sẽ mất 2 máu và hiệu ứng kết thúc.', 'Starting from the Sheriff, each discards 1 Missed!; the first who cannot loses 2 life and the effect ends.'] },
  ricochet: { name: ['Nảy đạn', 'Ricochet'], description: ['Có thể bỏ 1 lá Bang! để bắn một lá đặt trước mặt người chơi khác; chủ lá phải dùng Né! nếu không lá đó bị bỏ.', 'May discard 1 Bang! to attack an in-play card of another player; its owner must play Missed! or it is discarded.'] },
  'law-of-the-west': { name: ['Luật miền Tây', 'Law of the West'], description: ['Trong giai đoạn rút bài, lật lá thứ hai đã rút; nếu có thể sử dụng, bạn phải đánh lá đó trong lượt này.', 'During the draw phase, reveal your second drawn card; you must play it during that turn if legally possible.'] },
  'the-judge': { name: ['Thẩm phán', 'The Judge'], description: ['Không ai được đặt thẻ bài phía trước mình hoặc người chơi khác.', 'No one may put cards in play in front of themselves or another player.'] },
  peyote: { name: ['Cây Peyote', 'Peyote'], description: ['Thay vì rút bài, người chơi đoán màu lá trên cùng (đỏ/đen); đoán đúng thì giữ và đoán tiếp, sai thì qua giai đoạn 2.', 'Instead of drawing, guess the top card color (red/black); if right, keep it and continue, otherwise move on.'] },
  'hard-liquor': { name: ['Rượu mạnh', 'Hard Liquor'], description: ['Có thể bỏ giai đoạn rút bài để hồi 1 máu.', 'May skip the draw phase to recover 1 life.'] },
  'bone-orchard': { name: ['Nghĩa địa', 'Bone Orchard'], description: ['Khi bắt đầu lượt của một người chơi đã bị loại, họ quay lại với 1 máu và nhận vai trò ngẫu nhiên từ những người chơi bị loại.', 'At the start of an eliminated player’s turn, they return with 1 life and take a random role from the eliminated players.'] },
  'darling-valentine': { name: ['Darling Valentine', 'Darling Valentine'], description: ['Đầu lượt, người chơi bỏ hết bài trên tay và rút lại đúng số lá đã bỏ.', 'At turn start, discard your hand and draw the same number of cards.'] },
  'dorothy-rage': { name: ['Cơn thịnh nộ của Dorothy', 'Dorothy Rage'], description: ['Trong lượt, có thể buộc người khác đánh một lá trên tay họ.', 'During your turn, you may force another player to play a card from their hand.'] },
  gag: { name: ['Bịt miệng', 'Gag'], description: ['Không được nói chuyện trong lúc hiệu ứng có hiệu lực.', 'No talking while this event is active.'] },
  'helena-zontero': { name: ['Helena Zontero', 'Helena Zontero'], description: ['Khi lật lá này, “Rút bài!”: nếu là Cơ hoặc Rô, xáo trộn các vai trò đang hoạt động (trừ Cảnh sát trưởng) và phát lại ngẫu nhiên.', 'When revealed, “Draw!”: on Hearts or Diamonds, shuffle all active roles except the Sheriff and deal them again at random.'] },
  'lady-rose-of-texas': { name: ['Lady Rose of Texas', 'Lady Rose of Texas'], description: ['Trong lượt, có thể đổi chỗ với người chơi bên phải; người đó bỏ qua lượt kế tiếp.', 'During your turn, swap seats with the player to your right; they skip their next turn.'] },
  'miss-susanna': { name: ['Miss Susanna', 'Miss Susanna'], description: ['Trong lượt, mỗi người phải chơi ít nhất 3 lá bài; nếu không sẽ mất 1 máu.', 'During your turn you must play at least 3 cards or lose 1 life.'] },
  sacagaway: { name: ['Sacagaway', 'Sacagaway'], description: ['Mọi người phải lộ toàn bộ bài trên tay khi chơi.', 'All players reveal their entire hand when playing cards.'] },
  showdown: { name: ['Đấu súng', 'Showdown'], description: ['Mọi lá bài có thể dùng như Lá Bang!, và mọi lá Bang! có thể dùng như Né!.', 'Any card may be used as Bang!, and every Bang! may be used as Missed!.'] },
  'wild-west-show': { name: ['Wild West Show', 'Wild West Show'], description: ['Mục tiêu của mọi người là người cuối cùng còn sống sót; vai trò vẫn giữ nguyên.', 'Everyone aims to be the last survivor; roles stay assigned.'] },
};
export function getEventName(key: string, language: Language = 'vi'): string {
  return EVENT_DESCRIPTION[key]?.name[language === 'en' ? 1 : 0] ?? key;
}
export function getEventDescription(key: string, language: Language = 'vi'): string {
  return EVENT_DESCRIPTION[key]?.description[language === 'en' ? 1 : 0] ?? '';
}
