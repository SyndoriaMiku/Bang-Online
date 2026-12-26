import { CARD_DEFINITIONS, type CardInstance, type GameView, type ModeId, type PublicPlayerView } from '@bang/game';

export type TargetMode = 'hand' | 'inPlay';
export type TargetCandidate = PublicPlayerView & { availableModes?: TargetMode[] };

function hasAbility(player: Pick<PublicPlayerView, 'characterIds' | 'copiedCharacterId' | 'drawnCharacterIds'>, id: string): boolean {
  return player.characterIds.includes(id) || player.copiedCharacterId === id || player.drawnCharacterIds.includes(id);
}

const WEAPON_KEYS = ['schofield', 'remington', 'rev_carabine', 'winchester', 'volcanic', 'lemat', 'shotgun'];

export const TARGET_MODE_KEYS = new Set(['panic', 'cat_balou', 'rag_time', 'conestoga', 'can_can']);

export function requiresPlayerTarget(card: CardInstance, view: GameView): boolean {
  if (CARD_DEFINITIONS[card.key]?.color === 'green' && view.you.hand.some((item) => item.id === card.id)) return false;
  return (
    card.key === 'bang' ||
    (card.key === 'missed' && hasAbility(view.you, 'calamity-janet')) ||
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
    card.key === 'buffalo_rifle' ||
    card.key === 'mira' ||
    card.key === 'sventagliata' ||
    card.key === 'tomahawk' ||
    card.key === 'fantasma' ||
    card.key === 'ran_duoi_chuong' ||
    card.key === 'taglia'
  );
}

function hasCalamity(view: GameView): boolean {
  return hasAbility(view.you, 'calamity-janet');
}

function isBangTargetCard(view: GameView, card: CardInstance): boolean {
  return card.key === 'bang' || (card.key === 'missed' && hasCalamity(view));
}

export function getBangRange(view: GameView): number {
  if (view.activeEvent === 'lasso') return 1;
  const equipped = view.you.inPlay.find((item) => WEAPON_KEYS.includes(item.key));
  return equipped ? CARD_DEFINITIONS[equipped.key]?.weaponRange ?? 1 : 1;
}

function canPlayBangNow(view: GameView): boolean {
  const limit = view.activeEvent === 'shootout' ? 2 : 1;
  if (view.you.bangUsedThisTurn >= limit) {
    const volcanicActive = view.activeEvent !== 'lasso' && view.you.inPlay.some((item) => item.key === 'volcanic');
    return hasAbility(view.you, 'willy-the-kid') || volcanicActive;
  }
  return true;
}

export function getBangTargetCandidates(view: GameView): TargetCandidate[] {
  if (!canPlayBangNow(view)) return [];
  const range = getBangRange(view);
  return view.players.filter((player) => player.alive && player.userId !== view.you.userId && getSeatDistance(view, player) <= range);
}

export function getLeMatTargetCandidates(view: GameView): TargetCandidate[] {
  if (view.activeEvent === 'lasso' || !view.you.inPlay.some((card) => card.key === 'lemat')) return [];
  return getBangTargetCandidates(view);
}

export function getSeatDistance(view: GameView, target: PublicPlayerView): number {
  const alive = view.players.filter((player) => player.alive).sort((a, b) => a.seat - b.seat);
  const fromIndex = alive.findIndex((player) => player.userId === view.you.userId);
  const toIndex = alive.findIndex((player) => player.userId === target.userId);
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return Number.POSITIVE_INFINITY;

  const ambush = view.activeEvent === 'ambush';
  const lasso = view.activeEvent === 'lasso';
  const base = ambush ? 1 : Math.min(Math.abs(fromIndex - toIndex), alive.length - Math.abs(fromIndex - toIndex));
  const shooter = view.you;
  const active = view.players.find((player) => player.seat === view.currentSeat);
  const belleActive = Boolean(active && hasAbility(active, 'belle-star'));
  const shooterCardsActive = !lasso && (!belleActive || active!.userId === shooter.userId);
  const targetCardsActive = !lasso && (!belleActive || active!.userId === target.userId);
  const scopes = shooterCardsActive
    ? shooter.inPlay.filter((item) => item.key === 'scope' || item.key === 'silver').length
    : 0;
  const rose = !ambush && hasAbility(shooter, 'rose-doolan') ? 1 : 0;
  const mustangs = targetCardsActive
    ? target.inPlay.filter((item) => item.key === 'mustang' || item.key === 'hideout').length
    : 0;
  const paul = !ambush && hasAbility(target, 'paul-regret') ? 1 : 0;
  return Math.max(1, base - scopes - rose + mustangs + paul);
}

export function getPlayTargetCandidates(view: GameView, card: CardInstance): TargetCandidate[] {
  const targetable = view.players;

  if (card.key === 'fantasma') {
    return targetable
      .filter((player) => !player.alive && !player.leftTable && !player.inPlay.some((item) => item.key === 'fantasma'));
  }

  if (card.key === 'ran_duoi_chuong' || card.key === 'taglia') {
    return targetable
      .filter((player) => !player.inPlay.some((item) => item.key === card.key));
  }

  if (card.key === 'tomahawk') {
    if (!canPlayBangNow(view)) return [];
    return targetable.filter((player) => player.userId !== view.you.userId && getSeatDistance(view, player) <= 2);
  }

  if (card.key === 'mira') {
    if (!canPlayBangNow(view)) return [];
    const hasBang = view.you.hand.some((item) => item.key === 'bang' || (hasAbility(view.you, 'calamity-janet') && item.key === 'missed'));
    if (!hasBang) return [];
    const range = getBangRange(view);
    return targetable.filter((player) => player.userId !== view.you.userId && getSeatDistance(view, player) <= range);
  }

  if (isBangTargetCard(view, card) || card.key === 'sventagliata') {
    if (!canPlayBangNow(view)) return [];
    const range = getBangRange(view);
    return targetable.filter(
      (player) =>
        player.userId !== view.you.userId && getSeatDistance(view, player) <= range,
    );
  }

  if (card.key === 'jail') {
    if (view.mode !== 'bang-classic' && view.jailUnlocked === false) return [];
    return targetable.filter(
      (player) =>
        player.alive &&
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
        (player) => player.alive &&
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
      .filter((player) => player.alive && (player.handCount > 0 || player.inPlay.length > 0))
      .map((player) => ({
        ...player,
        availableModes: [
          ...(player.handCount > 0 ? (['hand'] as const) : []),
          ...(player.inPlay.length > 0 ? (['inPlay'] as const) : []),
        ],
      }));
  }

  const others = targetable.filter((player) => player.alive && player.userId !== view.you.userId);
  if (card.key === 'punch' || card.key === 'knife' || card.key === 'derringer') {
    return others.filter((player) => getSeatDistance(view, player) <= 1);
  }
  if (card.key === 'pepperbox') {
    const range = getBangRange(view);
    return others.filter((player) => getSeatDistance(view, player) <= range);
  }
  if (card.key === 'buffalo_rifle') return others;
  if (card.key === 'tequila') return targetable.filter((player) => player.alive);

  if (card.key === 'springfield') return others;
  if (card.key === 'rag_time' || card.key === 'conestoga') {
    return targetable
      .filter((player) => player.alive && (player.handCount > 0 || player.inPlay.length > 0))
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
      .filter((player) => player.alive && (player.handCount > 0 || player.inPlay.length > 0))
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

export function initialPlayTarget(view: GameView, card: CardInstance): string | undefined {
  const candidates = getPlayTargetCandidates(view, card);
  return candidates.length === 1 ? candidates[0]?.userId : undefined;
}
