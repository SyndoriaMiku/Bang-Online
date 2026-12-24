import type { CardInstance, GameAction, GameView } from '@bang/game';
import { requiresPlayerTarget } from './targeting';

export interface PlaySelection {
  targetId?: string;
  targetMode?: 'hand' | 'inPlay';
  targetCardId?: string;
  discardCardId?: string;
}

const COST_KEYS = new Set(['brawl', 'rag_time', 'springfield', 'tequila', 'whisky']);
const TARGET_MODE_KEYS = new Set(['panic', 'cat_balou', 'rag_time', 'springfield', 'conestoga', 'can_can']);

export function buildPlayAction(view: GameView, card: CardInstance, selection: PlaySelection): GameAction | null {
  if (requiresPlayerTarget(card, view) && !selection.targetId) return null;
  if (TARGET_MODE_KEYS.has(card.key) && !selection.targetMode) return null;
  if (selection.targetMode === 'inPlay' && !selection.targetCardId) return null;
  if (COST_KEYS.has(card.key) && !selection.discardCardId) return null;
  if (selection.discardCardId === card.id) return null;

  return {
    type: 'play_card',
    cardId: card.id,
    ...(selection.targetId ? { targetId: selection.targetId } : {}),
    ...(selection.targetMode ? { targetMode: selection.targetMode } : {}),
    ...(selection.targetCardId ? { targetCardId: selection.targetCardId } : {}),
    ...(selection.discardCardId ? { discardCardId: selection.discardCardId } : {}),
  };
}
