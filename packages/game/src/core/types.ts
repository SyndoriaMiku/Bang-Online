import type { ModeId, PackId } from '../modes';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';
export type CardColor = 'brown' | 'blue' | 'green' | 'yellow';

export interface CardDefinition {
  key: string;
  name: string;
  color: CardColor;
  equippable?: boolean;
  weaponRange?: number;
}

export interface CardInstance {
  id: string;
  key: string;
  suit: Suit;
  rank: Rank;
  /** Turn on which a green-bordered card was placed face up; cleared when it leaves play. */
  placedTurnId?: number;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  hp: number;
}

export interface GamePlayerInput {
  userId: string;
  username: string;
}

export interface GameOptions {
  mode: ModeId;
  selectedPacks?: PackId[];
  players: GamePlayerInput[];
  seed?: number;
  characterPool?: CharacterDefinition[];
  deck?: CardInstance[];
  preserveDeckOrder?: boolean;
  preserveCharacterOrder?: boolean;
}

export type RoleId = 'sheriff' | 'deputy' | 'outlaw' | 'renegade';

export type DrawModifier =
  | 'black-jack'
  | 'jesse-jones'
  | 'kit-carlson'
  | 'pedro-ramirez'
  | 'bill-noface'
  | 'pixie-pete'
  | 'pat-brennan';

export type GamePhase = 'draft' | 'playing' | 'finished';
export type TurnStep = 'start' | 'draw' | 'play' | 'discard' | 'finished';

export interface GameWinner {
  winnerUserIds: string[];
  winningSide: 'sheriff' | 'outlaws' | 'renegade' | 'ffa' | null;
}

export interface PlayerState {
  userId: string;
  username: string;
  seat: number;
  role: RoleId | null;
  characterIds: string[];
  maxHp: number;
  hp: number;
  hand: CardInstance[];
  inPlay: CardInstance[];
  alive: boolean;
  bangUsedThisTurn: number;
  /** Ability copied by Vera Custer until her next turn. */
  copiedCharacterId: string | null;
  /** Characters drawn by Greygory Deck for the current turn. */
  drawnCharacterIds: string[];
  joseDelgadoUsedThisTurn: number;
  flintWestwoodUsedThisTurn: boolean;
  blackFlowerUsedThisTurn: boolean;
  derSpotUsedThisTurn: boolean;
  ghost: boolean;
  leftTable: boolean;
  abilitiesDisabled: boolean;
  ghostTownGhost: boolean;
  cardsPlayedThisTurn: number;
  eventShowdown: boolean;
  skipNextTurn: boolean;
  draftOptions: string[];
  draftChosen: string[] | null;
}

export interface BangRespondPending {
  kind: 'bang_respond';
  playerId: string;
  sourcePlayerId: string;
  sourceCardId: string;
  sourceCardKey?: string;
  damageAmount?: number;
  fanning?: { firstTargetId: string; sourceCardId: string };
  fistfulRemaining?: number;
  ricochetCardId?: string;
  ricochetOwnerId?: string;
  requiresMisses: number;
  missesSoFar: number;
  barrelsUsed: string[];
  lucky?: { cards: CardInstance[]; outcomes: boolean[] };
}

export interface DuelPending {
  kind: 'duel';
  playerId: string;
  otherPlayerId: string;
  sourceCardId: string;
  deferredMollyDraws?: Record<string, number>;
}

export interface IndiansResponsePending {
  kind: 'indians_response';
  playerId: string;
  sourcePlayerId: string;
}

export interface LethalSavePending {
  kind: 'lethal_save';
  playerId: string;
  sourcePlayerId: string | null;
  reason: string;
}

export interface DiscardExcessPending {
  kind: 'discard_excess';
  playerId: string;
  count: number;
}

export interface DrawModifierChoicePending {
  kind: 'draw_modifier_choice';
  playerId: string;
  modifiers: DrawModifier[];
}

export interface KitChoosePending {
  kind: 'kit_choose';
  playerId: string;
  cards: CardInstance[];
  chooseCount: number;
}

export interface JesseSourcePending {
  kind: 'jesse_source';
  playerId: string;
  targets: string[];
}

export interface PedroSourcePending {
  kind: 'pedro_source';
  playerId: string;
  canDiscard: boolean;
}

export interface GeneralStorePickPending {
  kind: 'general_store_pick';
  playerId: string;
  cards: CardInstance[];
  queue: string[];
}

export interface BrawlChoicePending {
  kind: 'brawl_choice';
  playerId: string;
  targetId: string;
  remaining: string[];
}

export interface DrawCheckChoicePending {
  kind: 'draw_check_choice';
  playerId: string;
  check: 'dynamite' | 'jail';
  cards: CardInstance[];
  outcomes: boolean[];
}

export interface VeraCusterChoicePending {
  kind: 'vera_custer_copy';
  playerId: string;
  options: string[];
}

export interface PatBrennanChoicePending {
  kind: 'pat_brennan_choice';
  playerId: string;
  cards: { playerId: string; card: CardInstance }[];
}

export interface EvelynDrawChoicePending {
  kind: 'evelyn_draw_choice';
  playerId: string;
}

export interface EvelynTargetPending {
  kind: 'evelyn_target';
  playerId: string;
  remaining: number;
  usedTargets: string[];
  targets: string[];
}

export interface LemonadeJimPending {
  kind: 'lemonade_jim';
  playerId: string;
  beerPlayerId: string;
  queue: string[];
}

export type MickDefenderEffect =
  | { type: 'duel' }
  | { type: 'panic'; targetMode: 'hand' | 'inPlay'; targetCardId?: string }
  | { type: 'cat_balou'; targetMode: 'hand' | 'inPlay'; targetCardId?: string }
  | { type: 'rag_time'; targetMode: 'hand' | 'inPlay'; targetCardId?: string }
  | { type: 'can_can'; targetMode: 'hand' | 'inPlay'; targetCardId?: string }
  | { type: 'conestoga'; targetMode: 'hand' | 'inPlay'; targetCardId?: string }
  | { type: 'brawl'; targetMode: 'hand' | 'inPlay'; targetCardId?: string; remaining: string[] };

export interface MickDefenderPending {
  kind: 'mick_defender';
  playerId: string;
  sourcePlayerId: string;
  sourceCardId: string;
  cardKey: string;
  effect: MickDefenderEffect;
}

export interface YoulGrinnerGiftPending {
  kind: 'youl_grinner_gift';
  playerId: string;
  youlId: string;
  queue: string[];
}

export interface LeeVanKliffPending {
  kind: 'lee_van_kliff';
  playerId: string;
  cardId: string;
  cardKey: string;
  targetId?: string;
  targetMode?: 'hand' | 'inPlay';
  targetCardId?: string;
}

export interface BandidosChoicePending {
  kind: 'bandidos_choice';
  playerId: string;
  actorId: string;
  queue: string[];
}

export interface PokerDiscardPending {
  kind: 'poker_discard';
  playerId: string;
  pokerPlayerId: string;
  queue: string[];
  actorQueue?: string[];
  discarded: CardInstance[];
}

export interface PokerTakePending {
  kind: 'poker_take';
  playerId: string;
  cards: CardInstance[];
  available: number;
}

export interface SalvoOfferPending {
  kind: 'salvo_offer';
  playerId: string;
  targetId: string;
  sourcePlayerId: string | null;
  sourceCardId?: string;
  damageAmount: number;
  remainingDamage: number;
  reason: string;
  queue: string[];
}

export interface SavedChoicePending {
  kind: 'saved_choice';
  playerId: string;
  savedId: string;
  targetId: string;
  sourcePlayerId: string | null;
  sourceCardId?: string;
  reason: string;
  remainingDamage: number;
}

export interface ShotgunDiscardPending {
  kind: 'shotgun_discard';
  playerId: string;
  sourcePlayerId: string;
  sourceCardId: string;
  nextBang?: BangRespondPending;
}

export interface RanchChoicePending {
  kind: 'ranch_choice';
  playerId: string;
}

export interface PeyoteGuessPending {
  kind: 'peyote_guess';
  playerId: string;
  /** True on the first prompt, when the player may still draw normally instead. */
  allowDraw?: boolean;
}

export interface RussianRoulettePending {
  kind: 'russian_roulette';
  playerId: string;
  queue: string[];
}

export interface BloodBrothersPending {
  kind: 'blood_brothers';
  playerId: string;
  targets: string[];
}

export interface HardLiquorPending {
  kind: 'hard_liquor';
  playerId: string;
}

export interface DaltonsDiscardPending {
  kind: 'daltons_discard';
  playerId: string;
  queue: string[];
}

export interface FanningTargetPending {
  kind: 'fanning_target';
  playerId: string;
  sourceCardId: string;
  firstTargetId: string;
  targets: string[];
}

export type PendingState =
  | BangRespondPending
  | DuelPending
  | IndiansResponsePending
  | LethalSavePending
  | DiscardExcessPending
  | DrawModifierChoicePending
  | KitChoosePending
  | JesseSourcePending
  | PedroSourcePending
  | GeneralStorePickPending
  | DrawCheckChoicePending
  | BrawlChoicePending
  | VeraCusterChoicePending
  | PatBrennanChoicePending
  | EvelynDrawChoicePending
  | EvelynTargetPending
  | LemonadeJimPending
  | MickDefenderPending
  | YoulGrinnerGiftPending
  | LeeVanKliffPending
  | BandidosChoicePending
  | PokerDiscardPending
  | PokerTakePending
  | SalvoOfferPending
  | SavedChoicePending
  | ShotgunDiscardPending
  | FanningTargetPending
  | DaltonsDiscardPending
  | BloodBrothersPending
  | HardLiquorPending
  | RanchChoicePending
  | PeyoteGuessPending
  | RussianRoulettePending;

export type HenryResumeOp =
  | { type: 'steal_hand'; actorId: string; targetId: string; reason: string; after?: 'jesse_draw' }
  | { type: 'discard_hand'; actorId: string; targetId: string; reason: string; brawlRemaining?: string[] }
  | { type: 'take_inplay'; actorId: string; targetId: string; cardId: string; reason: string; after?: 'pat_finish' }
  | { type: 'discard_inplay'; actorId: string; targetId: string; cardId: string; reason: string; brawlRemaining?: string[] }
  | { type: 'flint_exchange'; actorId: string; targetId: string; cardId: string };

export type Frame =
  | { kind: 'start_turn'; seat?: number; fromSeat?: number }
  | { kind: 'dynamite_check'; playerId: string; turnId: number }
  | { kind: 'jail_check'; playerId: string; turnId: number }
  | { kind: 'rattlesnake_check'; playerId: string; turnId: number }
  | { kind: 'fanning_next'; playerId: string; sourceCardId: string; firstTargetId: string }
  | { kind: 'fistful_next'; playerId: string; remaining: number }
  | { kind: 'end_turn_resume'; playerId: string }
  | { kind: 'draw_phase'; playerId: string; turnId: number }
  | { kind: 'draw_phase_resolve'; playerId: string; turnId: number; modifier: DrawModifier }
  | { kind: 'molly_duel_draw'; draws: Record<string, number> }
  | { kind: 'after_lethal_save'; lethal: LethalSavePending }
  | { kind: 'evelyn_next_shot'; playerId: string; remaining: number; usedTargets: string[] }
  | { kind: 'henry_resume'; op: HenryResumeOp }
  | { kind: 'lee_van_kliff_prompt'; playerId: string; cardId: string; cardKey: string; targetId?: string; targetMode?: 'hand' | 'inPlay'; targetCardId?: string }
  | {
      kind: 'damage';
      targetId: string;
      amount: number;
      sourcePlayerId: string | null;
      sourceCardId?: string;
      reason: string;
    }
  | { kind: 'eliminate'; victimId: string; killerId: string | null; reason: string }
  | { kind: 'indians'; sourcePlayerId: string; sourceCardId: string; queue: string[]; index: number }
  | { kind: 'gatling'; sourcePlayerId: string; sourceCardId: string; queue: string[]; index: number };

export interface GameState {
  mode: ModeId;
  selectedPacks: PackId[];
  phase: GamePhase;
  players: PlayerState[];
  characters: Record<string, CharacterDefinition>;
  deck: CardInstance[];
  discard: CardInstance[];
  currentSeat: number;
  turnStep: TurnStep;
  turnId: number;
  seatTurnCounts: number[];
  rngState: number;
  version: number;
  pending: PendingState | null;
  stack: Frame[];
  skipTurn: boolean;
  winner: GameWinner | null;
  eventDeck: string[];
  activeEvent: string | null;
  eventControllerSeat: number;
  eventControllerTurns: number;
  deadManUsed: boolean;
  vendettaSkipNextEnd: boolean;
  vendettaExtraSeat: number | null;
  wwsDeck: string[];
  wwsActiveEvent: string | null;
  lawDrawCount: number;
  lawOfTheWestCardId: string | null;
}

export type GameAction =
  | { type: 'draft_choose'; characterIds: string[] }
  | {
      type: 'play_card';
      cardId: string;
      targetId?: string;
      targetCardId?: string;
      targetMode?: 'hand' | 'inPlay';
      /** Extra card discarded from hand for DC "discard another card" costs. */
      discardCardId?: string;
      /** Play a hand card as Bang! thanks to LeMat / Showdown. */
      useLeMat?: boolean;
      asBang?: boolean;
      /** Sniper event: discard an extra Bang! so the shot needs 2 Missed!. */
      sniper?: boolean;
    }
  | { type: 'end_turn' }
  | { type: 'bang_respond'; choice: 'play_missed' | 'use_barrel' | 'pass'; cardId?: string }
  | { type: 'lucky_duke_choice'; cardId: string }
  | { type: 'duel_choice'; choice: 'discard_bang' | 'take_damage'; cardId?: string }
  | { type: 'indians_choice'; choice: 'discard_bang' | 'take_damage' | 'play_missed'; cardId?: string }
  | {
      type: 'lethal_respond';
      choice: 'play_beer' | 'sid_heal' | 'pass';
      cardId?: string;
      cardIds?: string[];
    }
  | { type: 'discard_cards'; cardIds: string[] }
  | { type: 'general_store_pick'; cardId: string }
  | { type: 'choose_draw_modifier'; modifier: DrawModifier }
  | { type: 'kit_choose'; cardIds: string[] }
  | { type: 'jesse_source'; source: string }
  | { type: 'pedro_source'; source: 'deck' | 'discard'; cardId?: string }
  | { type: 'sid_heal'; cardIds: string[] }
  | {
      type: 'character_ability';
      ability: 'chuck-wengam' | 'jose-delgado' | 'doc-holiday' | 'flint-westwood' | 'black-flower' | 'der-spot-burst-ringer';
      cardId?: string;
      cardIds?: string[];
      targetId?: string;
    }
  | { type: 'choose_vera_copy'; characterId: string }
  | { type: 'evelyn_draw_choice'; choice: 0 | 1 | 2 }
  | { type: 'evelyn_target'; targetId: string }
  | { type: 'lemonade_jim_choice'; cardId?: string }
  | { type: 'mick_defender_choice'; useMissed: boolean; cardId?: string }
  | { type: 'youl_grinner_gift'; cardId: string }
  | { type: 'lee_van_kliff_choice'; cardId?: string }
  | { type: 'bandidos_choice'; choice: 'discard' | 'lose_life'; cardIds?: string[] }
  | { type: 'poker_discard'; cardId: string }
  | { type: 'poker_take'; cardIds: string[] }
  | { type: 'fuga_respond'; cardId: string }
  | { type: 'salvo_play'; cardId: string }
  | { type: 'salvo_skip' }
  | { type: 'saved_choice'; choice: 'hand' | 'deck' }
  | { type: 'shotgun_discard'; cardId: string }
  | { type: 'fanning_target'; targetId: string }
  | { type: 'daltons_discard'; cardId: string }
  | { type: 'blood_brothers_choice'; targetId: string }
  | { type: 'hard_liquor_choice'; choice: 'heal' | 'draw' }
  | { type: 'ranch_choice'; cardIds: string[] }
  | { type: 'peyote_guess'; color?: 'red' | 'black'; draw?: boolean }
  | { type: 'russian_roulette_choice'; choice: 'play_missed' | 'take_damage'; cardId?: string }
  | { type: 'lady_rose_swap' }
  | { type: 'ricochet_attack'; cardId: string; targetPlayerId: string; targetCardId: string }
  | {
      type: 'dorothy_rage';
      targetPlayerId: string;
      cardKey: string;
      targetId?: string;
      targetMode?: 'hand' | 'inPlay';
      targetCardId?: string;
      discardCardId?: string;
      asBang?: boolean;
    }
  | {
      type: 'pat_brennan_choice';
      choice: 'deck' | 'inPlay';
      playerId?: string;
      cardId?: string;
    }
  | {
      type: 'brawl_choice';
      targetMode: 'hand' | 'inPlay';
      targetCardId?: string;
    };

export type GameErrorCode =
  | 'INVALID_ACTION'
  | 'NOT_YOUR_TURN'
  | 'NOT_YOUR_PENDING'
  | 'INVALID_TARGET'
  | 'OUT_OF_RANGE'
  | 'CARD_NOT_IN_HAND'
  | 'INVALID_DRAFT_PICK'
  | 'DRAFT_ALREADY_CHOSEN'
  | 'GAME_NOT_IN_DRAFT'
  | 'INSUFFICIENT_CHARACTERS'
  | 'INVALID_MODE'
  | 'INVALID_PLAYER_COUNT'
  | 'DUPLICATE_CARD_IN_PLAY'
  | 'BANG_LIMIT'
  | 'CARD_UNPLAYABLE'
  | 'GAME_OVER'
  | 'INVALID_CARD_ID'
  | 'NO_BARREL'
  | 'ALREADY_USED_BARREL'
  | 'CANNOT_SID_HEAL'
  | 'INVALID_CARDS'
  | 'PENDING_MISMATCH'
  | 'MUST_PLAY_CARD';

export class GameError extends Error {
  constructor(public readonly code: GameErrorCode) {
    super(code);
    this.name = 'GameError';
  }
}

export type EventVisibility = 'public' | { to: string };

export interface GameEvent {
  type: string;
  visibility: EventVisibility;
  [key: string]: unknown;
}

export interface PublicPlayerView {
  userId: string;
  username: string;
  seat: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  characterIds: string[];
  role: RoleId | null;
  handCount: number;
  inPlay: CardInstance[];
  bangUsedThisTurn: number;
  copiedCharacterId: string | null;
  drawnCharacterIds: string[];
  ghost: boolean;
  leftTable: boolean;
  hasDrafted: boolean;
}

export interface SelfPlayerView extends PublicPlayerView {
  hand: CardInstance[];
  joseDelgadoUsedThisTurn: number;
  flintWestwoodUsedThisTurn: boolean;
  blackFlowerUsedThisTurn: boolean;
  derSpotUsedThisTurn: boolean;
  draftOptions: string[];
  draftChosen: string[] | null;
}

export interface RedactedPendingView {
  kind: PendingState['kind'];
  playerId: string;
}

export type PendingView = PendingState | RedactedPendingView;

export interface GameView {
  mode: ModeId;
  turnId?: number;
  jailUnlocked?: boolean;
  phase: GamePhase;
  version: number;
  you: SelfPlayerView;
  players: PublicPlayerView[];
  deckCount: number;
  discard: CardInstance[];
  currentSeat: number;
  turnStep: TurnStep;
  pending: PendingView | null;
  winner: GameWinner | null;
  activeEvent?: string | null;
  eventDeckCount?: number;
  eventControllerSeat?: number;
  wwsActiveEvent?: string | null;
  wwsDeckCount?: number;
  mustPlayCardId?: string | null;
}

export function isPublicVisibility(visibility: EventVisibility): visibility is 'public' {
  return visibility === 'public';
}

export function isEventVisibleTo(event: GameEvent, userId: string): boolean {
  return event.visibility === 'public' || event.visibility.to === userId;
}
