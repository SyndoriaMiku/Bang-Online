import { MODE_CONFIGS } from '../modes';
import { cloneJson } from './clone';
import { addEvent } from './events';
import { finishDraft } from './setup';
import {
  GameError,
  type GameAction,
  type GameEvent,
  type GameState,
} from './types';

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export function advance(_state: GameState, _events: GameEvent[]): void {
  // Implemented in turn engine tasks.
}

function handleDraftChoose(
  state: GameState,
  userId: string,
  characterIds: string[],
  events: GameEvent[],
): void {
  if (state.phase !== 'draft') throw new GameError('GAME_NOT_IN_DRAFT');
  const config = MODE_CONFIGS[state.mode];
  const player = state.players.find((p) => p.userId === userId);
  if (!player) throw new GameError('INVALID_ACTION');
  if (player.draftChosen) throw new GameError('DRAFT_ALREADY_CHOSEN');

  if (
    !Array.isArray(characterIds) ||
    characterIds.length !== config.draftPick ||
    new Set(characterIds).size !== characterIds.length ||
    characterIds.some((id) => !player.draftOptions.includes(id))
  ) {
    throw new GameError('INVALID_DRAFT_PICK');
  }

  player.draftChosen = [...characterIds];
  addEvent(events, 'draft_chosen', { playerId: player.userId });

  if (state.players.every((p) => p.draftChosen !== null)) {
    finishDraft(state, events);
  }
}

export function applyAction(
  input: GameState,
  userId: string,
  action: GameAction,
): ActionResult {
  if (!action || typeof action !== 'object' || typeof (action as { type?: unknown }).type !== 'string') {
    throw new GameError('INVALID_ACTION');
  }
  if (input.phase === 'finished') throw new GameError('GAME_OVER');

  const state = cloneJson(input);
  const events: GameEvent[] = [];

  switch (action.type) {
    case 'draft_choose':
      handleDraftChoose(state, userId, action.characterIds, events);
      break;
    default:
      throw new GameError('INVALID_ACTION');
  }

  state.version = input.version + 1;
  advance(state, events);
  return { state, events };
}
