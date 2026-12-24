import { CARD_DEFINITIONS, type CardInstance, type GameView, type ModeId, type PublicPlayerView } from '@bang/game';

export type TargetMode = 'hand' | 'inPlay';
export type TargetCandidate = PublicPlayerView & { availableModes?: TargetMode[] };

const WEAPON_KEYS = ['schofield', 'remington', 'rev_carabine', 'winchester', 'volcanic'];

export const TARGET_MODE_KEYS = new Set(['panic', 'cat_balou', 'rag_time', 'conestoga', 'can_can']);

export function requiresPlayerTarget(card: CardInstance, view: GameView): boolean {
  return (
    card.key === 'bang' ||
    (card.key === 'missed' && view.you.characterIds.includes('calamity-janet')) ||
    card.key === 'jail' ||
    card.key === 'duel' ||
    card.key === 'panic' ||
    card.key === 'cat_balou' ||
    card.key === 'punch' ||
    card.key === 'tequila' ||
    card.key === 'rag_time' ||
    card.key === 'springfield' ||
    card.key === 'can_can' ||
    card.key === 'conestoga' ||
    card.key === 'knife' ||
    card.key === 'derringer' ||
    card.key === 'pepperbox' ||
    card.key === 'buffalo_rifle'
  );
}

function hasCalamity(view: GameView): boolean {
  return view.you.characterIds.includes('calamity-janet');
}

function isBangTargetCard(view: GameView, card: CardInstance): boolean {
  return card.key === 'bang' || (card.key === 'missed' && hasCalamity(view));
}

export function getBangRange(view: GameView): number {
  const equipped = view.you.inPlay.find((item) => WEAPON_KEYS.includes(item.key));
  return equipped ? CARD_DEFINITIONS[equipped.key]?.weaponRange ?? 1 : 1;
}

export function getSeatDistance(view: GameView, target: PublicPlayerView): number {
  const alive = view.players.filter((player) => player.alive).sort((a, b) => a.seat - b.seat);
  const fromIndex = alive.findIndex((player) => player.userId === view.you.userId);
  const toIndex = alive.findIndex((player) => player.userId === target.userId);
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return Number.POSITIVE_INFINITY;

  const base = Math.min(Math.abs(fromIndex - toIndex), alive.length - Math.abs(fromIndex - toIndex));
  const shooter = view.you;
  const scopes = shooter.inPlay.filter((item) => item.key === 'scope' || item.key === 'silver').length;
  const rose = shooter.characterIds.includes('rose-doolan') ? 1 : 0;
  const mustangs = target.inPlay.filter((item) => item.key === 'mustang' || item.key === 'hideout').length;
  const paul = target.characterIds.includes('paul-regret') ? 1 : 0;
  return Math.max(1, base - scopes - rose + mustangs + paul);
}

export function getPlayTargetCandidates(view: GameView, card: CardInstance): TargetCandidate[] {
  const targetable = view.players.filter((player) => player.alive);

  if (isBangTargetCard(view, card)) {
    if (view.you.bangUsedThisTurn >= 1) {
      const unlimited =
        view.you.characterIds.includes('willy-the-kid') ||
        view.you.inPlay.some((item) => item.key === 'volcanic');
      if (!unlimited) return [];
    }
    const range = getBangRange(view);
    return targetable.filter(
      (player) =>
        player.userId !== view.you.userId && getSeatDistance(view, player) <= range,
    );
  }

  if (card.key === 'jail') {
    return targetable.filter(
      (player) =>
        !(view.mode === 'bang-classic' && player.role === 'sheriff') &&
        !player.inPlay.some((item) => item.key === 'jail'),
    );
  }

  if (card.key === 'duel') {
    return targetable.filter((player) => player.userId !== view.you.userId);
  }

  if (card.key === 'panic') {
    return targetable
      .filter(
        (player) =>
          player.userId !== view.you.userId &&
          getSeatDistance(view, player) <= 1 &&
          (player.handCount > 0 || player.inPlay.length > 0),
      )
      .map((player) => ({
        ...player,
        availableModes: [
          ...(player.handCount > 0 ? (['hand'] as const) : []),
          ...(player.inPlay.length > 0 ? (['inPlay'] as const) : []),
        ],
      }));
  }

  if (card.key === 'cat_balou') {
    return targetable
      .filter((player) => player.handCount > 0 || player.inPlay.length > 0)
      .map((player) => ({
        ...player,
        availableModes: [
          ...(player.handCount > 0 ? (['hand'] as const) : []),
          ...(player.inPlay.length > 0 ? (['inPlay'] as const) : []),
        ],
      }));
  }

  const others = targetable.filter((player) => player.userId !== view.you.userId);
  if (card.key === 'punch' || card.key === 'knife' || card.key === 'derringer') {
    return others.filter((player) => getSeatDistance(view, player) <= 1);
  }
  if (card.key === 'pepperbox') {
    const range = getBangRange(view);
    return others.filter((player) => getSeatDistance(view, player) <= range);
  }
  if (card.key === 'buffalo_rifle') return others;
  if (card.key === 'tequila') return targetable;

  if (card.key === 'springfield') return others;
  if (card.key === 'rag_time' || card.key === 'conestoga') {
    return targetable
      .filter((player) => player.handCount > 0 || player.inPlay.length > 0)
      .map((player) => ({
        ...player,
        availableModes: [
          ...(player.handCount > 0 ? (['hand'] as const) : []),
          ...(player.inPlay.length > 0 ? (['inPlay'] as const) : []),
        ],
      }));
  }
  if (card.key === 'can_can') {
    return targetable
      .filter((player) => player.handCount > 0 || player.inPlay.length > 0)
      .map((player) => ({
        ...player,
        availableModes: [
          ...(player.handCount > 0 ? (['hand'] as const) : []),
          ...(player.inPlay.length > 0 ? (['inPlay'] as const) : []),
        ],
      }));
  }

  return [];
}
