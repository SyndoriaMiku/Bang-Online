import type { DrawModifier, GameAction, PendingView } from '@bang/game';

export interface PendingSelection {
  choice?:
    | 'pass'
    | 'play_missed'
    | 'use_barrel'
    | 'lucky_duke'
    | 'discard_bang'
    | 'take_damage'
    | 'beer'
    | 'sid'
    | 'discard'
    | 'lose_life';
  cardId?: string;
  barrelId?: string;
  cardIds?: string[];
  modifier?: DrawModifier;
  source?: string;
  targetMode?: 'hand' | 'inPlay';
  targetId?: string;
  color?: 'red' | 'black';
  draw?: boolean;
}


function exactDistinctIds(ids: string[] | undefined, count: number): ids is string[] {
  return (
    Array.isArray(ids) &&
    ids.length === count &&
    ids.every((id) => typeof id === 'string' && id.length > 0) &&
    new Set(ids).size === ids.length
  );
}

export function buildPendingAction(
  pending: PendingView,
  selection: PendingSelection,
): GameAction | null {
  switch (pending.kind) {
    case 'bang_respond': {
      if (!('sourceCardId' in pending) || !('requiresMisses' in pending)) return null;
      if ('lucky' in pending && pending.lucky) {
        return selection.choice === 'lucky_duke' && selection.cardId
          ? { type: 'lucky_duke_choice', cardId: selection.cardId }
          : null;
      }
      if (selection.choice === 'pass') {
        return { type: 'bang_respond', choice: 'pass' };
      }
      if (selection.choice === 'play_missed') {
        return selection.cardId
          ? { type: 'bang_respond', choice: 'play_missed', cardId: selection.cardId }
          : null;
      }
      if (selection.choice === 'use_barrel') {
        const cardId = selection.barrelId ?? selection.cardId;
        return cardId
          ? { type: 'bang_respond', choice: 'use_barrel', cardId }
          : null;
      }
      return null;
    }

    case 'duel': {
      if (!('otherPlayerId' in pending) || !('sourceCardId' in pending)) return null;
      if (selection.choice === 'take_damage') return { type: 'duel_choice', choice: 'take_damage' };
      if (selection.choice === 'discard_bang' && selection.cardId) {
        return { type: 'duel_choice', choice: 'discard_bang', cardId: selection.cardId };
      }
      return null;
    }

    case 'indians_response': {
      if (!('sourcePlayerId' in pending)) return null;
      if (selection.choice === 'take_damage') {
        return { type: 'indians_choice', choice: 'take_damage' };
      }
      if (selection.choice === 'discard_bang' && selection.cardId) {
        return { type: 'indians_choice', choice: 'discard_bang', cardId: selection.cardId };
      }
      if (selection.choice === 'play_missed' && selection.cardId) {
        return { type: 'indians_choice', choice: 'play_missed', cardId: selection.cardId };
      }
      return null;
    }

    case 'lethal_save': {
      if (!('reason' in pending)) return null;
      if (selection.choice === 'pass') return { type: 'lethal_respond', choice: 'pass' };
      if (selection.choice === 'beer' && selection.cardId) {
        return { type: 'lethal_respond', choice: 'play_beer', cardId: selection.cardId };
      }
      if (selection.choice === 'sid' && exactDistinctIds(selection.cardIds, 2)) {
        return { type: 'lethal_respond', choice: 'sid_heal', cardIds: selection.cardIds };
      }
      return null;
    }

    case 'discard_excess': {
      if (!('count' in pending)) return null;
      if (!exactDistinctIds(selection.cardIds, pending.count)) return null;
      return { type: 'discard_cards', cardIds: selection.cardIds };
    }

    case 'draw_modifier_choice': {
      if (!('modifiers' in pending) || !Array.isArray(pending.modifiers)) return null;
      if (!selection.modifier || !pending.modifiers.includes(selection.modifier)) return null;
      return { type: 'choose_draw_modifier', modifier: selection.modifier };
    }

    case 'kit_choose': {
      if (!('cards' in pending) || !('chooseCount' in pending)) return null;
      if (!exactDistinctIds(selection.cardIds, pending.chooseCount)) return null;
      const allowed = new Set(pending.cards.map((card) => card.id));
      if (!selection.cardIds.every((id) => allowed.has(id))) return null;
      return { type: 'kit_choose', cardIds: selection.cardIds };
    }

    case 'jesse_source': {
      if (!('targets' in pending) || !Array.isArray(pending.targets)) return null;
      if (!selection.source) return null;
      if (selection.source === 'deck' || pending.targets.includes(selection.source)) {
        return { type: 'jesse_source', source: selection.source };
      }
      return null;
    }

    case 'pedro_source': {
      if (!('canDiscard' in pending)) return null;
      if (selection.source === 'deck') return { type: 'pedro_source', source: 'deck' };
      if (selection.source === 'discard' && pending.canDiscard && selection.cardId) {
        return { type: 'pedro_source', source: 'discard', cardId: selection.cardId };
      }
      return null;
    }

    case 'general_store_pick': {
      if (!('cards' in pending) || !Array.isArray(pending.cards)) return null;
      if (!selection.cardId) return null;
      if (!pending.cards.some((card) => card.id === selection.cardId)) return null;
      return { type: 'general_store_pick', cardId: selection.cardId };
    }

    case 'draw_check_choice': {
      if (!('cards' in pending) || !Array.isArray(pending.cards)) return null;
      if (!selection.cardId) return null;
      if (!pending.cards.some((card) => card.id === selection.cardId)) return null;
      return { type: 'lucky_duke_choice', cardId: selection.cardId };
    }

    case 'daltons_discard': {
      return selection.cardId ? { type: 'daltons_discard', cardId: selection.cardId } : null;
    }

    case 'ranch_choice': {
      return { type: 'ranch_choice', cardIds: selection.cardIds ?? [] };
    }

    case 'peyote_guess': {
      if (selection.draw) return { type: 'peyote_guess', draw: true };
      if (selection.color === 'red' || selection.color === 'black') return { type: 'peyote_guess', color: selection.color };
      return null;
    }

    case 'russian_roulette': {
      if (selection.choice === 'take_damage') return { type: 'russian_roulette_choice', choice: 'take_damage' };
      if (selection.choice === 'play_missed' && selection.cardId) return { type: 'russian_roulette_choice', choice: 'play_missed', cardId: selection.cardId };
      return null;
    }

    case 'blood_brothers': {
      return selection.targetId ? { type: 'blood_brothers_choice', targetId: selection.targetId } : null;
    }

    case 'hard_liquor': {
      if (selection.choice === 'beer' || selection.choice === 'pass') {
        return { type: 'hard_liquor_choice', choice: selection.choice === 'beer' ? 'heal' : 'draw' };
      }
      return null;
    }

    case 'bandidos_choice': {
      if (selection.choice === 'discard' || selection.choice === 'lose_life') {
        return selection.choice === 'lose_life'
          ? { type: 'bandidos_choice', choice: 'lose_life' }
          : { type: 'bandidos_choice', choice: 'discard', cardIds: selection.cardIds };
      }
      return null;
    }

    case 'poker_discard': {
      return selection.cardId ? { type: 'poker_discard', cardId: selection.cardId } : null;
    }

    case 'poker_take': {
      if (!('available' in pending) || !Array.isArray(selection.cardIds)) return null;
      if (selection.cardIds.length > pending.available) return null;
      return { type: 'poker_take', cardIds: selection.cardIds };
    }

    case 'saved_choice': {
      if (selection.choice === 'beer' || selection.choice === 'pass') {
        return { type: 'saved_choice', choice: selection.choice === 'beer' ? 'hand' : 'deck' };
      }
      return null;
    }

    case 'shotgun_discard': {
      return selection.cardId ? { type: 'shotgun_discard', cardId: selection.cardId } : null;
    }

    case 'fanning_target': {
      return selection.targetId ? { type: 'fanning_target', targetId: selection.targetId } : null;
    }

    case 'brawl_choice': {
      if (!selection.targetMode) return null;
      if (selection.targetMode === 'inPlay' && !selection.cardId) return null;
      return selection.targetMode === 'inPlay'
        ? { type: 'brawl_choice', targetMode: 'inPlay', targetCardId: selection.cardId }
        : { type: 'brawl_choice', targetMode: 'hand' };
    }

    default:
      return null;
  }
}
