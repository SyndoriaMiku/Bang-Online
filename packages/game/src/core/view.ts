import { MODE_CONFIGS } from '../modes';
import { cloneJson } from './clone';
import {
  GameError,
  isEventVisibleTo,
  type GameEvent,
  type GameState,
  type GameView,
  type PlayerState,
  type PublicPlayerView,
  type RoleId,
  type SelfPlayerView,
} from './types';

function visibleRole(state: GameState, player: PlayerState): RoleId | null {
  if (!MODE_CONFIGS[state.mode].hasRoles) return null;
  if (state.phase === 'finished') return player.role;
  return player.role === 'sheriff' ? 'sheriff' : null;
}

export function getGameView(state: GameState, userId: string): GameView {
  const self = state.players.find((player) => player.userId === userId);
  if (!self) throw new GameError('INVALID_TARGET');

  const publicPlayers: PublicPlayerView[] = state.players.map((player) => ({
    userId: player.userId,
    username: player.username,
    seat: player.seat,
    alive: player.alive,
    hp: player.hp,
    maxHp: player.maxHp,
    characterIds: state.phase === 'draft' ? [] : [...player.characterIds],
    role: visibleRole(state, player),
    handCount: player.hand.length,
    inPlay: cloneJson(player.inPlay),
    bangUsedThisTurn: player.bangUsedThisTurn,
    copiedCharacterId: player.copiedCharacterId,
    drawnCharacterIds: [...player.drawnCharacterIds],
    ghost: player.ghost,
    leftTable: player.leftTable,
    hasDrafted: player.draftChosen !== null,
  }));

  const you: SelfPlayerView = {
    ...publicPlayers.find((player) => player.userId === userId)!,
    role: self.role,
    characterIds: state.phase === 'draft' ? [] : [...self.characterIds],
    hand: cloneJson(self.hand),
    joseDelgadoUsedThisTurn: self.joseDelgadoUsedThisTurn,
    flintWestwoodUsedThisTurn: self.flintWestwoodUsedThisTurn,
    blackFlowerUsedThisTurn: self.blackFlowerUsedThisTurn,
    derSpotUsedThisTurn: self.derSpotUsedThisTurn,
    draftOptions: state.phase === 'draft' ? [...self.draftOptions] : [],
    draftChosen: self.draftChosen ? [...self.draftChosen] : null,
  };

  let pending: GameView['pending'] = null;
  if (state.pending) {
    pending =
      state.pending.playerId === userId
        ? cloneJson(state.pending)
        : { kind: state.pending.kind, playerId: state.pending.playerId };
  }

  return {
    mode: state.mode,
    turnId: state.turnId,
    jailUnlocked: state.mode === 'bang-classic' || (state.seatTurnCounts ?? []).some((count) => count > 1),
    phase: state.phase,
    version: state.version,
    you,
    players: publicPlayers,
    deckCount: state.deck.length,
    discard: cloneJson(state.discard),
    currentSeat: state.currentSeat,
    turnStep: state.turnStep,
    pending,
    winner: state.winner ? cloneJson(state.winner) : null,
    activeEvent: state.activeEvent,
    eventDeckCount: state.eventDeck.length,
    eventControllerSeat: state.eventControllerSeat,
    wwsActiveEvent: state.wwsActiveEvent,
    wwsDeckCount: state.wwsDeck.length,
    mustPlayCardId: state.lawOfTheWestCardId,
  };
}

export function filterEventsForUser(events: GameEvent[], userId: string): GameEvent[] {
  return events.filter((event) => isEventVisibleTo(event, userId)).map((event) => ({ ...event }));
}
