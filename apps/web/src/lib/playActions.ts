import type { CardInstance, GameAction, GameView } from '@bang/game';
import { requiresPlayerTarget } from './targeting';

export interface PlaySelection {
  targetId?: string;
  targetMode?: 'hand' | 'inPlay';
  targetCardId?: string;
}

export function buildPlayAction(view: GameView, card: CardInstance, selection: PlaySelection): GameAction | null {
  if (requiresPlayerTarget(card, view) && !selection.targetId) return null;
  if ((card.key === 'panic' || card.key === 'cat_balou') && !selection.targetMode) return null;
  if (selection.targetMode === 'inPlay' && !selection.targetCardId) return null;

  return {
    type: 'play_card',
    cardId: card.id,
    ...(selection.targetId ? { targetId: selection.targetId } : {}),
    ...(selection.targetMode ? { targetMode: selection.targetMode } : {}),
    ...(selection.targetCardId ? { targetCardId: selection.targetCardId } : {}),
  };
}
