import type { CardInstance, GameAction, GameView } from '@bang/game';
import { requiresPlayerTarget } from './targeting';

export interface PlaySelection {
  targetId?: string;
  targetMode?: 'hand' | 'inPlay';
  targetCardId?: string;
  discardCardId?: string;
  useLeMat?: boolean;
  asBang?: boolean;
  sniper?: boolean;
}

const COST_KEYS = new Set(['brawl', 'rag_time', 'springfield', 'tequila', 'whisky', 'mira']);
const TARGET_MODE_KEYS = new Set(['panic', 'cat_balou', 'rag_time', 'conestoga', 'can_can']);

export function buildPlayAction(view: GameView, card: CardInstance, selection: PlaySelection): GameAction | null {
  const asBang = Boolean(selection.asBang);
  const useLeMat = Boolean(selection.useLeMat);
  const sniper = Boolean(selection.sniper);
  if (asBang || useLeMat) {
    if (!selection.targetId) return null;
  } else if (requiresPlayerTarget(card, view) && !selection.targetId) {
    return null;
  }
  if (!asBang && !useLeMat && TARGET_MODE_KEYS.has(card.key) && !selection.targetMode) return null;
  if (!asBang && !useLeMat && selection.targetMode === 'inPlay' && !selection.targetCardId) return null;
  if (!asBang && !useLeMat && COST_KEYS.has(card.key) && !selection.discardCardId) return null;
  if (selection.discardCardId === card.id) return null;

  return {
    type: 'play_card',
    cardId: card.id,
    ...(selection.targetId ? { targetId: selection.targetId } : {}),
    ...(!asBang && !useLeMat && selection.targetMode ? { targetMode: selection.targetMode } : {}),
    ...(!asBang && !useLeMat && selection.targetCardId ? { targetCardId: selection.targetCardId } : {}),
    ...(!asBang && !useLeMat && selection.discardCardId ? { discardCardId: selection.discardCardId } : {}),
    ...(useLeMat ? { useLeMat: true } : {}),
    ...(asBang ? { asBang: true } : {}),
    ...(sniper ? { sniper: true } : {}),
  };
}
