export type CardFaceIcon =
  | 'crossedBullet' | 'healBullet' | 'missedHat' | 'target' | 'group' | 'cardInHand'
  | 'crossedCard' | 'cardPair' | 'heartCard' | 'spadeRangeCard' | 'equals' | 'divider'
  | 'range1' | 'range2' | 'range3' | 'range4' | 'range5' | 'rangePlus1' | 'rangeMinus1';

export type CardFaceLayout =
  | { kind: 'icons'; rows: CardFaceIcon[][] }
  | { kind: 'text' }
  | { kind: 'hybridSide'; rows: CardFaceIcon[][]; text: 'right' }
  | { kind: 'hybridBottom'; rows: CardFaceIcon[][]; text: 'above' };

const icons = (...rows: CardFaceIcon[][]): CardFaceLayout => ({ kind: 'icons', rows });
const side = (...rows: CardFaceIcon[][]): CardFaceLayout => ({ kind: 'hybridSide', rows, text: 'right' });
const bottom = (...rows: CardFaceIcon[][]): CardFaceLayout => ({ kind: 'hybridBottom', rows, text: 'above' });
const BANG = 'crossedBullet' as const;
const HEAL = 'healBullet' as const;
const HAT = 'missedHat' as const;
const TARGET = 'target' as const;
const GROUP = 'group' as const;
const HAND = 'cardInHand' as const;
const XCARD = 'crossedCard' as const;
const PAIR = 'cardPair' as const;
const R1 = 'range1' as const;

// Presentation follows the printed cards: icon-only formulas, text-only cards, and the few hybrid cards.
export const CARD_FACE_LAYOUTS: Record<string, CardFaceLayout> = {
  bang: icons([BANG, TARGET]),
  barrel: icons(['heartCard', 'equals', HAT]),
  beer: icons([HEAL]),
  bible: icons([HAT], ['divider'], [HAND]),
  brawl: icons([PAIR, 'equals', XCARD, GROUP]),
  buffalo_rifle: icons([BANG, HAT]),
  can_can: icons([XCARD, HAT]),
  canteen: icons([HEAL]),
  cat_balou: icons([XCARD, HAT]),
  conestoga: icons([HAND, HAT]),
  derringer: icons([BANG, R1], ['divider'], [HAND]),
  dodge: icons([HAT], ['divider'], [HAND]),
  gatling: icons([BANG, GROUP]),
  hideout: icons(['rangePlus1']),
  howitzer: icons([BANG, GROUP]),
  iron_plate: icons([HAT]),
  knife: icons([BANG, R1]),
  missed: icons([HAT]),
  mustang: icons(['rangePlus1']),
  panic: icons([HAND, R1]),
  pepperbox: icons([BANG, TARGET]),
  pony_express: icons([HAND, HAND, HAND]),
  punch: icons([BANG, R1]),
  rag_time: icons([PAIR, 'equals', HAND, HAT]),
  remington: icons(['range3']),
  rev_carabine: icons(['range4']),
  saloon: icons([HEAL, GROUP], ['divider'], [HEAL]),
  schofield: icons(['range2']),
  scope: icons([R1]),
  silver: icons(['rangeMinus1']),
  sombrero: icons([HAT]),
  springfield: icons([PAIR, 'equals', BANG, HAT]),
  stagecoach: icons([HAND, HAND]),
  tequila: icons([PAIR, 'equals', HEAL, HAT]),
  ten_gallon_hat: icons([HAT]),
  wells_fargo: icons([HAND, HAND, HAND]),
  whisky: icons([PAIR, 'equals', HEAL, HEAL]),
  winchester: icons(['range5']),
  duel: { kind: 'text' },
  general_store: { kind: 'text' },
  indians: { kind: 'text' },
  dynamite: side(['spadeRangeCard', 'equals']),
  jail: side(['heartCard', 'equals']),
  volcanic: bottom([R1]),
  bandidos: { kind: 'text' },
  chay_nguoc: { kind: 'text' },
  fantasma: { kind: 'text' },
  fuga: { kind: 'text' },
  lemat: bottom([R1]),
  mira: { kind: 'text' },
  poker: { kind: 'text' },
  ran_duoi_chuong: { kind: 'text' },
  salvo: { kind: 'text' },
  shotgun: bottom([R1]),
  sventagliata: { kind: 'text' },
  taglia: { kind: 'text' },
  tomahawk: { kind: 'text' },
  tornado: { kind: 'text' },
  ultimo_giro: { kind: 'text' },
};
