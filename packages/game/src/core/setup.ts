import { MODE_CONFIGS, draftOptionsForPacks, maxPlayersForMode, normalizeSelectedPacks, type ModeId } from '../modes';
import { characterPoolForPacks } from './characters';
import { createDeckForPacks } from './cards';
import { EVENT_DEFINITIONS, createEventDeckForPacks, createWwsDeckForPacks } from './eventPack';
import { addEvent } from './events';
import { shuffleInPlace } from './rng';
import {
  GameError,
  type CharacterDefinition,
  type GameEvent,
  type GameOptions,
  type GameState,
  type PlayerState,
  type RoleId,
} from './types';

const ROLE_DISTRIBUTION: Record<number, RoleId[]> = {
  4: ['sheriff', 'renegade', 'outlaw', 'outlaw'],
  5: ['sheriff', 'deputy', 'renegade', 'outlaw', 'outlaw'],
  6: ['sheriff', 'deputy', 'renegade', 'outlaw', 'outlaw', 'outlaw'],
  7: ['sheriff', 'deputy', 'deputy', 'renegade', 'outlaw', 'outlaw', 'outlaw'],
  8: ['sheriff', 'deputy', 'deputy', 'renegade', 'renegade', 'outlaw', 'outlaw', 'outlaw'],
};

export function createGame(options: GameOptions): GameState {
  const config = MODE_CONFIGS[options.mode];
  if (!config) throw new GameError('INVALID_MODE');
  const selectedPacks = normalizeSelectedPacks(options.selectedPacks);
  const count = options.players.length;
  if (count < config.minPlayers || count > maxPlayersForMode(options.mode, selectedPacks)) {
    throw new GameError('INVALID_PLAYER_COUNT');
  }
  const playerIds = new Set(options.players.map((p) => p.userId));
  if (playerIds.size !== count) throw new GameError('INVALID_PLAYER_COUNT');

  const draftOptions = draftOptionsForPacks(selectedPacks);
  const defaultPool = characterPoolForPacks(selectedPacks);
  const pool = (options.characterPool ?? defaultPool).map((c) => ({ ...c }));
  if (pool.length < count * draftOptions) {
    throw new GameError('INSUFFICIENT_CHARACTERS');
  }
  const characters: Record<string, CharacterDefinition> = {};
  for (const character of pool) characters[character.id] = { ...character };

  const rng = { rngState: (options.seed ?? Date.now()) >>> 0 };

  const seated = options.players.map((p) => ({ ...p }));
  shuffleInPlace(rng, seated);

  let roles: RoleId[] | null = null;
  if (config.hasRoles) {
    roles = shuffleInPlace(rng, [...ROLE_DISTRIBUTION[count]!]);
  }

  const characterDeck = pool.map((c) => c.id);
  if (!options.preserveCharacterOrder) shuffleInPlace(rng, characterDeck);

  const deck = (options.deck ?? createDeckForPacks(selectedPacks)).map((card) => ({ ...card }));
  if (!options.preserveDeckOrder) shuffleInPlace(rng, deck);
  const rawEventDeck = createEventDeckForPacks(selectedPacks);
  let eventDeck: string[] = [];
  if (rawEventDeck.length > 0) {
    const last = rawEventDeck[rawEventDeck.length - 1]!;
    const hasFinal = EVENT_DEFINITIONS[last]?.final === true;
    const earlier = hasFinal ? rawEventDeck.slice(0, -1) : [...rawEventDeck];
    if (!options.preserveDeckOrder) shuffleInPlace(rng, earlier);
    eventDeck = hasFinal ? [...earlier, last] : earlier;
  }
  const rawWwsDeck = createWwsDeckForPacks(selectedPacks);
  let wwsDeck: string[] = [];
  if (rawWwsDeck.length > 0) {
    const lastWws = rawWwsDeck[rawWwsDeck.length - 1]!;
    const hasFinalWws = EVENT_DEFINITIONS[lastWws]?.final === true;
    const earlierWws = hasFinalWws ? rawWwsDeck.slice(0, -1) : [...rawWwsDeck];
    if (!options.preserveDeckOrder) shuffleInPlace(rng, earlierWws);
    wwsDeck = hasFinalWws ? [...earlierWws, lastWws] : earlierWws;
  }
  const controllerSeat = roles ? roles.indexOf('sheriff') : 0;

  const players: PlayerState[] = seated.map((player, seat) => ({
    userId: player.userId,
    username: player.username,
    seat,
    role: roles ? roles[seat]! : null,
    characterIds: [],
    maxHp: 0,
    hp: 0,
    hand: [],
    inPlay: [],
    alive: true,
    bangUsedThisTurn: 0,
    copiedCharacterId: null,
    drawnCharacterIds: [],
    joseDelgadoUsedThisTurn: 0,
    flintWestwoodUsedThisTurn: false,
    blackFlowerUsedThisTurn: false,
    derSpotUsedThisTurn: false,
    ghost: false,
    leftTable: false,
    abilitiesDisabled: false,
    ghostTownGhost: false,
    cardsPlayedThisTurn: 0,
    eventShowdown: false,
    skipNextTurn: false,
    draftOptions: characterDeck
      .slice(seat * draftOptions, (seat + 1) * draftOptions)
      .map((id) => id),
    draftChosen: null,
  }));

  return {
    mode: options.mode,
    selectedPacks,
    phase: 'draft',
    players,
    characters,
    deck,
    discard: [],
    currentSeat: 0,
    turnStep: 'start',
    turnId: 0,
    seatTurnCounts: Array.from({ length: count }, () => 0),
    rngState: rng.rngState,
    version: 0,
    pending: null,
    stack: [],
    skipTurn: false,
    winner: null,
    eventDeck,
    activeEvent: null,
    eventControllerSeat: controllerSeat,
    eventControllerTurns: 0,
    deadManUsed: false,
    vendettaSkipNextEnd: false,
    vendettaExtraSeat: null,
    wwsDeck,
    wwsActiveEvent: null,
    lawDrawCount: 0,
    lawOfTheWestCardId: null,
  };
}

export function computeMaxHp(state: GameState, player: PlayerState, characterIds: string[]): number {
  const config = MODE_CONFIGS[state.mode as ModeId];
  const hps = characterIds.map((id) => {
    const character = state.characters[id];
    if (!character) throw new GameError('INVALID_DRAFT_PICK');
    return character.hp;
  });
  if (config.hpRule === 'classic') {
    return hps[0]! + (player.role === 'sheriff' ? 1 : 0);
  }
  if (config.hpRule === 'ffa-single') {
    return hps[0]! + 1;
  }
  return Math.min(...hps) + 1;
}

export function finishDraft(state: GameState, events: GameEvent[]): void {
  const config = MODE_CONFIGS[state.mode];
  for (const player of state.players) {
    if (!player.draftChosen || player.draftChosen.length !== config.draftPick) {
      throw new GameError('INVALID_DRAFT_PICK');
    }
    player.characterIds = [...player.draftChosen];
    player.maxHp = computeMaxHp(state, player, player.characterIds);
    player.hp = player.maxHp;
    player.draftOptions = [];
  }

  addEvent(events, 'characters_chosen', {
    picks: state.players.map((p) => ({ playerId: p.userId, characterIds: p.characterIds })),
  });
  if (config.hasRoles) {
    const sheriff = state.players.find((p) => p.role === 'sheriff');
    if (sheriff) {
      addEvent(events, 'sheriff_revealed', { playerId: sheriff.userId, seat: sheriff.seat });
    }
  }

  for (const player of state.players) {
    const handSize = player.characterIds.includes('big-spencer') ? 5 : player.maxHp;
    const dealt = state.deck.splice(0, handSize);
    if (dealt.length < handSize) {
      throw new GameError('INVALID_PLAYER_COUNT');
    }
    player.hand.push(...dealt);
    addEvent(events, 'cards_drawn', {
      playerId: player.userId,
      count: dealt.length,
      reason: 'initial_hand',
    });
  }

  state.phase = 'playing';
  const startingSeat = config.hasRoles
    ? state.players.find((p) => p.role === 'sheriff')!.seat
    : 0;
  state.currentSeat = startingSeat;
  state.turnStep = 'start';
  state.turnId = 0;
  state.skipTurn = false;
  state.pending = null;
  state.stack = [{ kind: 'start_turn', seat: startingSeat }];
}
