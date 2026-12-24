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
  springfield: ["Bỏ thêm 1 lá khác trên tay cùng Springfield; sau đó gây hiệu ứng BANG! lên 1 người chơi bất kỳ bạn chọn, không giới hạn khoảng cách.", "Discard another card from hand together with Springfield; then cause a BANG! effect against any one player of your choice, regardless of distance."],
  tequila: ["Bỏ thêm 1 lá khác trên tay cùng Tequila; chọn bất kỳ người chơi nào (kể cả bạn) hồi 1 máu, tối đa không vượt quá máu ban đầu. Có thể chọn người đang đầy máu (vẫn mất lá).", "Discard another card from hand together with Tequila; choose any player (including yourself) to recover 1 health, up to starting max HP. May choose a player already at full HP (the cards are still spent)."],
  whisky: ["Bỏ thêm 1 lá khác trên tay cùng Whisky; bản thân người dùng hồi 2 máu, tối đa không vượt quá máu ban đầu.", "Discard another card from hand together with Whisky; the user recovers 2 health, up to starting max HP."],
  bible: ["Bỏ thẻ khỏi bàn để tính như Missed! (hủy hiệu ứng 1 lá có biểu tượng BANG! đang nhắm vào bạn), sau đó rút 1 lá.", "Discard this card from the table to count as Missed! (cancel a BANG!-symbol effect targeting you), then draw 1 card."],
  buffalo_rifle: ["Bỏ thẻ khỏi bàn để gây hiệu ứng BANG! lên bất kỳ người chơi nào, không giới hạn khoảng cách. Không tính vào giới hạn 1 lá Bang! mỗi lượt.", "Discard this card from the table to cause a BANG! effect against any player regardless of distance. Does not count toward the one Bang! card per turn limit."],
  can_can: ["Bỏ thẻ khỏi bàn; chọn 1 người chơi bất kỳ và buộc họ bỏ 1 lá do bạn chọn: lá ngẫu nhiên trên tay họ hoặc 1 lá đang đặt trước mặt họ.", "Discard this card from the table; choose any player and force them to discard 1 card chosen by you: a random card from their hand or a card in front of them."],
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

const CHARACTER_NAMES: Record<string, string> = Object.fromEntries(ALL_CHARACTERS.map((character) => [character.id, character.name]));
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
  'pedro-ramirez': ['Đầu lượt: nếu chồng bỏ có bài, chọn lấy 1 lá bất kỳ hoặc bỏ qua để rút 2 lá; nếu trống thì rút 2 lá.', 'At the start of your turn: if the discard pile has cards, take any 1 or skip to draw 2; if empty, draw 2.'],
  'rose-doolan': ['Khoảng cách của bạn đến mọi người giảm 1.', 'Your distance to every other player is reduced by 1.'],
  'sid-ketchum': ['Bỏ 2 lá trên tay để hồi 1 máu trong lượt của bạn hoặc khi cứu mạng.', 'Discard 2 cards to recover 1 health during your turn or to save yourself.'],
  'slab-the-killer': ['Bang! của bạn cần 2 lá Missed! để né.', 'Your Bang! shots require 2 Missed! cards to dodge.'],
  'suzy-lafayette': ['Khi không còn bài trên tay, rút 1 lá; trong Duel chỉ rút sau khi Duel kết thúc.', 'Draw 1 card whenever your hand becomes empty; in a Duel, draw only after it ends.'],
  'vulture-sam': ['Khi người chơi khác bị loại, lấy bài trên tay và trên bàn của họ.', 'When another player is eliminated, take their hand and table cards.'],
  'willy-the-kid': ['Không giới hạn số Bang! bạn có thể dùng mỗi lượt.', 'You may play any number of Bang! cards each turn.'],
  'apache-kid': ['Miễn nhiễm lá Rô của người khác nhắm vào bạn; không có tác dụng trong Duel.', 'You are unaffected by opponents’ Diamond cards played against you; this ability does not work during a Duel.'],
  'belle-star': ['Trong lượt của bạn, các lá đang đặt trước mặt người chơi khác không có tác dụng.', 'During your turn, cards in front of other players have no effect.'],
  'bill-noface': ['Ở lượt rút, rút 1 lá cộng thêm 1 lá cho mỗi máu đã mất.', 'During your draw phase, draw 1 card plus 1 for each missing life point.'],
  'chuck-wengam': ['Trong lượt, có thể mất 1 máu để rút 2 lá; không thể mất máu cuối cùng theo cách này.', 'During your turn, lose 1 life to draw 2 cards; you cannot lose your last life this way.'],
  'doc-holiday': ['Trong lượt, có thể bỏ 2 lá trên tay để dùng thay cho BANG!, không giới hạn số lần và tầm bắn.', 'During your turn, discard 2 cards from hand to use as BANG!, with unlimited uses and no range limit.'],
  'elena-fuente': ['Có thể dùng bất kỳ lá bài nào trên tay thay cho Missed!.', 'You may use any card in hand as Missed!.'],
  'greg-digger': ['Mỗi khi người chơi khác bị loại, hồi 2 máu và tăng máu tối đa thêm 2.', 'Whenever another player is eliminated, recover 2 health and increase your max HP by 2.'],
  'herb-hunter': ['Mỗi khi người chơi khác bị loại, rút 1 lá; mỗi giai đoạn rút bài rút thêm 1 lá.', 'Whenever another player is eliminated, draw 1 card; draw 1 extra card during your draw phase.'],
  'jose-delgado': ['Trong lượt, một lần, bỏ 2 lá viền xanh trên tay để rút 2 lá.', 'Once during your turn, discard 2 blue-bordered cards from hand to draw 2 cards.'],
  'molly-stark': ['Khi đánh được bài ngoài lượt, rút 1 lá; trong Duel chỉ rút sau khi Duel kết thúc.', 'When you play a card out of turn, draw 1 card; in a Duel, draw only after it ends.'],
  'pat-brennan': ['Ở lượt rút, chọn rút 2 lá hoặc lấy 1 lá đang đặt trước mặt bất kỳ người chơi nào.', 'During your draw phase, choose to draw 2 cards or take 1 card from in front of any player.'],
  'pixie-pete': ['Ở lượt rút, rút 3 lá thay vì 2.', 'During your draw phase, draw 3 cards instead of 2.'],
  'sean-mallory': ['Cuối lượt có thể giữ tối đa 10 lá trên tay.', 'At the end of your turn, you may hold up to 10 cards in hand.'],
  'tequila-joe': ['Mỗi lần chơi Beer, hồi 2 máu; Saloon, Tequila, Canteen vẫn chỉ hồi 1.', 'Whenever you play Beer, regain 2 life points; Saloon, Tequila and Canteen still recover only 1.'],
  'vera-custer': ['Sau khi bốc bài đầu lượt, có thể copy năng lực của bất kỳ nhân vật còn sống đến lượt sau. Nếu bị Jail!, không copy được nhưng vẫn giữ năng lực đã copy.', 'After your draw phase, you may copy the ability of any living character until your next turn. If jailed, you cannot copy but keep the previously copied ability.'],
  'tuco-franziskaner': ['Trong giai đoạn rút bài, nếu không có lá xanh nào trong vùng trang bị, rút thêm 2 lá.', 'During your draw phase, if you have no blue card in play, draw 2 extra cards.'],
  'greygory-deck': ['Khi bắt đầu lượt, rút ngẫu nhiên 2 lá nhân vật chưa được dùng; có tất cả kỹ năng của các nhân vật đó.', 'At the start of your turn, draw 2 random unused character cards; you gain all abilities of those characters.'],
  'flint-westwood': ['Trong lượt, một lần, có thể trao đổi 1 lá trên tay với 2 lá ngẫu nhiên từ tay người chơi khác.', 'Once during your turn, you may exchange 1 card from your hand for 2 random cards from another player’s hand.'],
  'black-flower': ['Một lần trong lượt, có thể bỏ bất kỳ lá bài chất ♠ để dùng thêm một phát BANG! (không tính giới hạn Bang! mỗi lượt).', 'Once during your turn, you may discard any Spade card to use an extra BANG! (does not count toward the Bang! limit).'],
  'colorado-bill': ['Mỗi lần chơi lá bài BANG!, rút 1 lá trên đầu bộ bài. Nếu lá đó là chất ♠, phát BANG! này không thể bị vô hiệu.', 'Whenever you play a Bang! card, draw the top card of the deck. If it is a Spade, this Bang! cannot be avoided.'],
  'der-spot-burst-ringer': ['Một lần trong lượt, có thể dùng lá BANG! trên tay như GATLING (không tính giới hạn Bang! mỗi lượt).', 'Once during your turn, you may play a Bang! card from hand as Gatling (does not count toward the Bang! limit).'],
  'evelyn-shebang': ['Trong giai đoạn rút bài, có thể chọn không rút một số lá. Mỗi lá không rút, bắn một phát BANG! lên một người chơi khác trong tầm.', 'During your draw phase, you may skip drawing some cards. For each skipped card, shoot a Bang! at a different player in range.'],
  'henry-block': ['Mỗi khi người chơi khác rút hoặc bỏ một lá bài của bạn (trên tay hoặc trên bàn), người đó nhận một phát BANG! ngay trước khi hiệu ứng được giải quyết.', 'Whenever another player draws or discards one of your cards (hand or in play), that player is shot by a Bang! before that effect resolves.'],
  'lemonade-jim': ['Mỗi lần người chơi khác dùng BIA, bạn có thể bỏ 1 lá trên tay để hồi 1 máu.', 'Each time another player plays a Beer, you may discard a card from hand to recover 1 health.'],
  'mick-defender': ['Nếu bạn là mục tiêu của một lá bài khác ngoài BANG!, bạn có thể dùng MISSED! để tránh hiệu ứng của lá đó.', 'If you are targeted by a card other than Bang!, you may use Missed! to avoid its effect.'],
  'big-spencer': ['Bắt đầu với 5 lá bài. Không thể chơi lá Missed!.', 'You start with 5 cards. You cannot play Missed! cards.'],
  'gary-looter': ['Lấy tất cả các lá bài thừa mà người chơi khác bỏ vào cuối lượt của họ.', 'You take all excess cards other players discard at the end of their turn.'],
  'john-pain': ['Khi bạn có ít hơn 6 lá trên tay, mỗi khi bất kỳ người chơi nào rút bài, bạn cũng rút thêm 1 lá (tối đa 6 lá trên tay).', 'While you have fewer than 6 cards in hand, whenever any player draws a card, you also draw 1 card (up to 6 cards in hand).'],
  'lee-van-kliff': ['Trong lượt, có thể bỏ 1 lá BANG! trên tay để lặp lại tác dụng của lá bài viền nâu bạn vừa chơi (mỗi hiệu ứng 1 lần).', 'During your turn, you may discard a Bang! card from hand to repeat the effect of the brown-bordered card you just played (once per effect).'],
  'teren-kill': ['Mỗi lần bạn sắp bị loại, lật lá trên cùng của bộ bài: nếu không phải chất ♠, bạn giữ 1 máu và được rút lá đó.', 'Each time you would be eliminated, reveal the top card of the deck: if it is not a Spade, you stay at 1 health and draw that card.'],
  'youl-grinner': ['Trước giai đoạn rút bài, mỗi người chơi khác có nhiều bài trên tay hơn bạn phải chọn đưa cho bạn 1 lá.', 'Before your draw phase, each other player with more cards in hand than you must give you 1 card of their choice.'],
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
