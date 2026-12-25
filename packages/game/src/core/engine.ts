import { MODE_CONFIGS } from '../modes';
import { CARD_DEFINITIONS, blueSlotForCard } from './cards';
import { cloneJson } from './clone';
import { addEvent, addPrivateEvent } from './events';
import { pickRandomIndex, shuffleInPlace } from './rng';
import { computeMaxHp, finishDraft } from './setup';
import {
  GameError,
  type BangRespondPending,
  type CardInstance,
  type DrawModifier,
  type Frame,
  type GameAction,
  type GameEvent,
  type GameState,
  type GameWinner,
  type HenryResumeOp,
  type MickDefenderEffect,
  type PendingState,
  type PlayerState,
  type Rank,
} from './types';

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

const WEAPON_KEYS = new Set([
  'remington',
  'rev_carabine',
  'schofield',
  'volcanic',
  'winchester',
]);

const DRAW_MODIFIERS: DrawModifier[] = [
  'black-jack',
  'jesse-jones',
  'kit-carlson',
  'pedro-ramirez',
  'bill-noface',
  'pixie-pete',
  'pat-brennan',
];

const SPADE_DYNAMITE_RANKS = new Set<Rank>(['2', '3', '4', '5', '6', '7', '8', '9']);

const GREEN_MISSED_KEYS = new Set(['bible', 'iron_plate', 'sombrero', 'ten_gallon_hat']);
const GREEN_ACTIVE_KEYS = new Set([
  'buffalo_rifle',
  'can_can',
  'canteen',
  'conestoga',
  'derringer',
  'howitzer',
  'knife',
  'pepperbox',
  'pony_express',
]);
const GREEN_ALL_KEYS = new Set([...GREEN_MISSED_KEYS, ...GREEN_ACTIVE_KEYS]);
const COST_CARD_KEYS = new Set(['brawl', 'rag_time', 'springfield', 'tequila', 'whisky']);

function eventActive(state: GameState, eventKey: string): boolean {
  return state.activeEvent === eventKey || state.wwsActiveEvent === eventKey;
}

function effectiveSuit(state: GameState, card: CardInstance): CardInstance['suit'] {
  if (eventActive(state, 'blessing')) return 'hearts';
  if (eventActive(state, 'curse')) return 'spades';
  return card.suit;
}

function bangLimitForState(state: GameState): number {
  return eventActive(state, 'shootout') ? 2 : 1;
}

function baseDrawCountForState(state: GameState): number {
  let count = 2;
  if (eventActive(state, 'train-arrival')) count += 1;
  if (eventActive(state, 'thirst')) count -= 1;
  return Math.max(0, count);
}

function syncEventFlags(state: GameState): void {
  const disabled = eventActive(state, 'hangover');
  const showdown = eventActive(state, 'showdown');
  for (const player of state.players) { player.abilitiesDisabled = disabled; player.eventShowdown = showdown; }
}

function revealNextEvent(state: GameState, events: GameEvent[]): void {
  if (state.eventDeck.length === 0) return;
  const key = state.eventDeck.shift()!;
  state.activeEvent = key;
  syncEventFlags(state);
  addEvent(events, 'event_revealed', { eventKey: key });
  if (key === 'the-doctor') {
    const alive = alivePlayers(state);
    if (alive.length === 0) return;
    const minHp = Math.min(...alive.map((player) => player.hp));
    for (const player of alive) {
      if (player.hp === minHp) addHeal(state, events, player, 1, 'the-doctor');
    }
  }
  if (key === 'the-daltons') {
    const queue = alivePlayers(state).filter((player) => player.inPlay.length > 0).map((player) => player.userId);
    if (queue.length > 0) state.pending = { kind: 'daltons_discard', playerId: queue[0]!, queue: queue.slice(1) };
  }
  if (key === 'russian-roulette') {
    startRussianRoulette(state, events);
  }
}

function revealWwsCard(state: GameState, events: GameEvent[], player?: PlayerState): void {
  if (state.wwsActiveEvent === 'wild-west-show' || state.wwsDeck.length === 0) return;
  const key = state.wwsDeck.shift()!;
  state.wwsActiveEvent = key;
  syncEventFlags(state);
  addEvent(events, 'wws_event_revealed', { eventKey: key, ...(player ? { playerId: player.userId } : {}) });
  if (key === 'helena-zontero') {
    const [drawn] = drawTopRaw(state, events, 1);
    if (!drawn) return;
    state.discard.push(drawn);
    addEvent(events, 'card_revealed', { ...(player ? { playerId: player.userId } : {}), card: drawn, reason: 'helena-zontero' });
    const suit = effectiveSuit(state, drawn);
    if (suit !== 'hearts' && suit !== 'diamonds') return;
    const candidates = state.players.filter((candidate) => candidate.alive && !candidate.leftTable && candidate.role !== 'sheriff' && candidate.role !== null);
    const roles = candidates.map((candidate) => candidate.role!);
    for (let i = roles.length - 1; i > 0; i -= 1) {
      const j = pickRandomIndex(state, i + 1);
      [roles[i], roles[j]] = [roles[j]!, roles[i]!];
    }
    candidates.forEach((candidate, index) => { candidate.role = roles[index] ?? candidate.role; });
    addEvent(events, 'ability_triggered', { ...(player ? { playerId: player.userId } : {}), ability: 'helena-zontero' });
  }
}

function sheriffSeat(state: GameState): number {
  const sheriff = state.players.find((player) => player.role === 'sheriff');
  return sheriff ? sheriff.seat : state.eventControllerSeat;
}

function russianRouletteEligible(player: PlayerState): CardInstance[] {
  return player.hand.filter((card) => isMissedLikeCard(player, card));
}

function advanceRussianRoulette(state: GameState, events: GameEvent[], queue: string[]): void {
  while (queue.length > 0) {
    const next = playerById(state, queue[0]!);
    queue = queue.slice(1);
    if (!next || !next.alive) continue;
    state.pending = { kind: 'russian_roulette', playerId: next.userId, queue };
    return;
  }
  state.pending = null;
}

function startRussianRoulette(state: GameState, events: GameEvent[]): void {
  const start = sheriffSeat(state);
  const n = state.players.length;
  const queue: string[] = [];
  for (let offset = 0; offset < n; offset += 1) {
    const player = state.players[(start + offset) % n];
    if (player?.alive) queue.push(player.userId);
  }
  advanceRussianRoulette(state, events, queue);
}

function reviveWithBoneOrchard(state: GameState, events: GameEvent[], player: PlayerState): void {
  if (MODE_CONFIGS[state.mode].hasRoles) {
    const revived = state.players.filter((candidate) => !candidate.alive && !candidate.leftTable && candidate.role !== null);
    const roles = revived.map((candidate) => candidate.role!);
    for (let i = roles.length - 1; i > 0; i -= 1) {
      const j = pickRandomIndex(state, i + 1);
      [roles[i], roles[j]] = [roles[j]!, roles[i]!];
    }
    revived.forEach((candidate, index) => { candidate.role = roles[index] ?? candidate.role; });
  }
  player.alive = true;
  player.ghost = false;
  player.ghostTownGhost = false;
  player.hp = 1;
  if (player.maxHp <= 0) player.maxHp = computeMaxHp(state, player, player.characterIds);
  addEvent(events, 'ability_triggered', { playerId: player.userId, ability: 'bone-orchard', reason: 'turn_start' });
  addEvent(events, 'heal', { playerId: player.userId, amount: 1, hpAfter: player.hp, reason: 'bone-orchard' });
}

function nextTurnSeat(state: GameState, fromSeat: number): number | null {
  const n = state.players.length;
  const reverse = eventActive(state, 'gold-rush');
  const includeDead = eventActive(state, 'ghost-town');
  const includeBoneOrchard = eventActive(state, 'bone-orchard');
  for (let offset = 1; offset <= n; offset += 1) {
    const seat = (fromSeat + (reverse ? -offset : offset) + n * 4) % n;
    const player = state.players[seat];
    if (!player) continue;
    if (player.alive) return seat;
    if ((includeDead || includeBoneOrchard) && !player.leftTable) return seat;
  }
  return null;
}

function playerById(state: GameState, userId: string): PlayerState | undefined {
  return state.players.find((p) => p.userId === userId);
}

function alivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => p.alive);
}

function hasCharacter(player: PlayerState, characterId: string): boolean {
  if (player.abilitiesDisabled) return false;
  return (
    player.characterIds.includes(characterId) ||
    player.copiedCharacterId === characterId ||
    player.drawnCharacterIds.includes(characterId)
  );
}

function hasBlueEquipment(player: PlayerState): boolean {
  return player.inPlay.some((card) => CARD_DEFINITIONS[card.key]?.color === 'blue');
}

function activeTurnPlayer(state: GameState): PlayerState | undefined {
  return state.players[state.currentSeat];
}

function isPlayersTurn(state: GameState, player: PlayerState): boolean {
  return state.currentSeat === player.seat;
}

function isInPlayEffectActive(state: GameState, owner: PlayerState): boolean {
  if (eventActive(state, 'lasso')) return false;
  const active = activeTurnPlayer(state);
  return !(active && active.userId !== owner.userId && hasCharacter(active, 'belle-star'));
}

function findCardById(state: GameState, cardId: string): CardInstance | undefined {
  const inDiscard = state.discard.find((c) => c.id === cardId);
  if (inDiscard) return inDiscard;
  for (const player of state.players) {
    const inPlay = player.inPlay.find((c) => c.id === cardId);
    if (inPlay) return inPlay;
    const inHand = player.hand.find((c) => c.id === cardId);
    if (inHand) return inHand;
  }
  return state.deck.find((c) => c.id === cardId);
}

function isApacheKidImmuneToCard(actor: PlayerState, target: PlayerState, card: CardInstance): boolean {
  return (
    target.userId !== actor.userId &&
    hasCharacter(target, 'apache-kid') &&
    card.suit === 'diamonds' &&
    card.key !== 'duel'
  );
}

function isApacheKidImmuneToSourceCard(
  state: GameState,
  actor: PlayerState,
  target: PlayerState,
  sourceCardId: string | undefined,
): boolean {
  if (!sourceCardId) return false;
  const card = findCardById(state, sourceCardId);
  return card ? isApacheKidImmuneToCard(actor, target, card) : false;
}

function triggerMollyStarkOutOfTurn(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  reason: string,
): void {
  if (hasCharacter(actor, 'molly-stark') && !isPlayersTurn(state, actor)) {
    drawCards(state, events, actor, 1, 'molly-stark');
    addEvent(events, 'ability_triggered', {
      playerId: actor.userId,
      ability: 'molly-stark',
      reason,
    });
  }
}

function beerHealAmount(player: PlayerState): number {
  return hasCharacter(player, 'tequila-joe') ? 2 : 1;
}

function beerHealAllowed(state: GameState): boolean {
  return state.mode !== 'bang-classic' || alivePlayers(state).length > 2;
}

export function isJailUnlocked(state: GameState): boolean {
  if (state.mode === 'bang-classic') return true;
  const counts = state.seatTurnCounts ?? [];
  return counts.some((count) => count > 1);
}

function veraCopyOptions(state: GameState, player: PlayerState): string[] {
  const ownIds = new Set(player.characterIds);
  const options: string[] = [];
  for (const other of alivePlayers(state)) {
    for (const id of other.characterIds) {
      if (id === 'vera-custer' || ownIds.has(id) || options.includes(id)) continue;
      options.push(id);
    }
  }
  return options;
}

function grantGreygoryCharacters(state: GameState, events: GameEvent[], player: PlayerState): void {
  const used = new Set<string>();
  for (const other of state.players) {
    for (const id of other.characterIds) used.add(id);
  }
  const pool = Object.keys(state.characters).filter(
    (id) => id !== 'greygory-deck' && !used.has(id),
  );
  const picked: string[] = [];
  for (let i = 0; i < 2 && pool.length > 0; i += 1) {
    const index = pickRandomIndex(state, pool.length);
    picked.push(pool.splice(index, 1)[0]!);
  }
  player.drawnCharacterIds = picked;
  addEvent(events, 'ability_triggered', {
    playerId: player.userId,
    ability: 'greygory-deck',
    reason: 'start_turn',
    characterIds: picked,
  });
}

function isCalamityJanet(player: PlayerState): boolean {
  return hasCharacter(player, 'calamity-janet');
}

function hasCalamityJanet(state: GameState, player: PlayerState): boolean {
  return isCalamityJanet(player) || player.characterIds.some((id) => id === 'calamity-janet');
}

function hasValidBangCard(player: PlayerState): boolean {
  return (
    (player.hand.length > 0 && player.eventShowdown) ||
    player.hand.some((c) => c.key === 'bang') ||
    (isCalamityJanet(player) && player.hand.some((c) => c.key === 'missed'))
  );
}

function isBangLikeCard(player: PlayerState, card: CardInstance): boolean {
  if (player.eventShowdown) return true;
  return card.key === 'bang' || (isCalamityJanet(player) && card.key === 'missed');
}

function hasLeMat(state: GameState, player: PlayerState): boolean {
  return isInPlayEffectActive(state, player) && player.inPlay.some((card) => card.key === 'lemat');
}

function isBrownCard(card: CardInstance): boolean {
  return CARD_DEFINITIONS[card.key]?.color === 'brown';
}

function isMissedLikeCard(player: PlayerState, card: CardInstance): boolean {
  return (
    (player.eventShowdown && card.key === 'bang') ||
    card.key === 'missed' ||
    card.key === 'dodge' ||
    card.key === 'chay_nguoc' ||
    (isCalamityJanet(player) && card.key === 'bang') ||
    hasCharacter(player, 'elena-fuente')
  );
}

function isUnlimitedBang(state: GameState, player: PlayerState): boolean {
  return (
    hasCharacter(player, 'willy-the-kid') ||
    (isInPlayEffectActive(state, player) && player.inPlay.some((card) => card.key === 'volcanic'))
  );
}

function weaponRange(state: GameState, player: PlayerState): number {
  if (isInPlayEffectActive(state, player)) {
    for (const card of player.inPlay) {
      const def = CARD_DEFINITIONS[card.key];
      if (def?.weaponRange !== undefined) return def.weaponRange;
    }
  }
  return 1;
}

function nextAliveSeat(state: GameState, fromSeat: number): number | null {
  const n = state.players.length;
  for (let offset = 1; offset <= n; offset += 1) {
    const seat = (fromSeat + offset) % n;
    if (state.players[seat]?.alive) return seat;
  }
  return null;
}

function clockwiseAliveIds(state: GameState, fromSeat: number, excludeSelf = false): string[] {
  const result: string[] = [];
  const n = state.players.length;
  const startOffset = excludeSelf ? 1 : 0;
  const endOffset = excludeSelf ? n - 1 : n - 1;
  for (let offset = startOffset; offset <= endOffset; offset += 1) {
    const seat = (fromSeat + offset) % n;
    const player = state.players[seat];
    if (player?.alive) result.push(player.userId);
  }
  return result;
}

function distanceBetween(state: GameState, fromSeat: number, toSeat: number): number {
  if (fromSeat === toSeat) return 0;
  const aliveSeats = state.players.filter((p) => p.alive).map((p) => p.seat);
  const fromIndex = aliveSeats.indexOf(fromSeat);
  const toIndex = aliveSeats.indexOf(toSeat);
  if (fromIndex < 0 || toIndex < 0) return Number.POSITIVE_INFINITY;
  const n = aliveSeats.length;
  const diff = Math.abs(fromIndex - toIndex);
  const base = eventActive(state, 'ambush') ? 1 : Math.min(diff, n - diff);

  const shooter = state.players[fromSeat]!;
  const target = state.players[toSeat]!;
  let rangeModifier = 0;
  if (isInPlayEffectActive(state, shooter)) {
    rangeModifier -= shooter.inPlay.filter((c) => c.key === 'scope' || c.key === 'silver').length;
  }
  if (!eventActive(state, 'ambush') && hasCharacter(shooter, 'rose-doolan')) rangeModifier -= 1;
  if (isInPlayEffectActive(state, target)) {
    rangeModifier += target.inPlay.filter((c) => c.key === 'mustang' || c.key === 'hideout').length;
  }
  if (!eventActive(state, 'ambush') && hasCharacter(target, 'paul-regret')) rangeModifier += 1;

  return Math.max(1, base + rangeModifier);
}

// Low-deck rule: keep the remaining draw pile on top and shuffle the discard pile underneath it.
function reshuffleDiscardUnderDeck(state: GameState, events: GameEvent[]): void {
  if (state.deck.length >= state.players.length || state.discard.length === 0) return;
  const shuffled = shuffleInPlace(state, state.discard);
  state.deck.push(...shuffled);
  state.discard = [];
  addEvent(events, 'deck_reshuffled', { deckCount: state.deck.length });
}

function drawTopRaw(state: GameState, events: GameEvent[], count: number): CardInstance[] {
  const cards: CardInstance[] = [];
  reshuffleDiscardUnderDeck(state, events);
  for (let i = 0; i < count; i += 1) {
    const card = state.deck.shift();
    if (!card) break;
    cards.push(card);
    reshuffleDiscardUnderDeck(state, events);
  }
  return cards;
}

function drawCards(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  count: number,
  reason: string,
): CardInstance[] {
  const fromMine = eventActive(state, 'abandoned-mine') &&
    state.turnStep === 'draw' &&
    state.players[state.currentSeat]?.userId === player.userId;
  const cards: CardInstance[] = [];
  if (fromMine) {
    for (let index = 0; index < count; index += 1) {
      const card = state.deck.shift() ?? state.discard.pop();
      if (!card) break;
      cards.push(card);
    }
  } else {
    cards.push(...drawTopRaw(state, events, count));
  }
  for (const card of cards) {
    player.hand.push(card);
    addPrivateEvent(events, player.userId, 'card_drawn', {
      playerId: player.userId,
      card,
      reason,
    });
    const lawDrawReason = reason === 'draw_phase' || reason === 'bill-noface' || reason === 'pixie-pete' || reason === 'jesse-jones' || reason === 'black-jack';
    if (lawDrawReason && eventActive(state, 'law-of-the-west')) {
      state.lawDrawCount += 1;
      if (state.lawDrawCount === 2) {
        state.lawOfTheWestCardId = card.id;
        addEvent(events, 'card_revealed', { playerId: player.userId, card, reason: 'law-of-the-west' });
      }
    }
  }
  addEvent(events, 'cards_drawn', { playerId: player.userId, count: cards.length, reason });
  triggerJohnPainDraw(state, events, player, cards.length, reason);
  return cards;
}

function triggerJohnPainDraw(
  state: GameState,
  events: GameEvent[],
  sourcePlayer: PlayerState,
  count: number,
  sourceReason: string,
): void {
  if (count <= 0 || sourceReason === 'john-pain') return;
  for (const player of state.players) {
    if (!player.alive || !hasCharacter(player, 'john-pain') || player.hand.length >= 6) continue;
    const drawCount = Math.min(count, 6 - player.hand.length);
    if (drawCount <= 0) continue;
    addEvent(events, 'ability_triggered', {
      playerId: player.userId,
      ability: 'john-pain',
      reason: sourceReason,
      count: drawCount,
      sourcePlayerId: sourcePlayer.userId,
    });
    drawCards(state, events, player, drawCount, 'john-pain');
  }
}

function discardFromHand(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  cardId: string,
  reason: string,
): CardInstance {
  const index = player.hand.findIndex((c) => c.id === cardId);
  if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
  const [card] = player.hand.splice(index, 1);
  state.discard.push(card!);
  addEvent(events, 'card_discarded', { playerId: player.userId, card, reason });
  return card!;
}

function ejectGhostIfRemoved(state: GameState, events: GameEvent[], player: PlayerState, card: CardInstance): void {
  if (player.ghost && card.key === 'fantasma') {
    player.ghost = false;
    player.alive = false;
    player.hp = 0;
    player.maxHp = 0;
    addEvent(events, 'ghost_exit', { playerId: player.userId });
  }
}

function discardFromInPlay(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  card: CardInstance,
  reason: string,
): void {
  const index = player.inPlay.findIndex((c) => c.id === card.id);
  if (index >= 0) player.inPlay.splice(index, 1);
  delete card.placedTurnId;
  ejectGhostIfRemoved(state, events, player, card);
  state.discard.push(card);
  addEvent(events, 'card_discarded', { playerId: player.userId, card, reason });
}

function giveCardToHand(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  card: CardInstance,
  reason: string,
): void {
  player.hand.push(card);
  addPrivateEvent(events, player.userId, 'card_drawn', {
    playerId: player.userId,
    card,
    reason,
  });
}

function revealSacagawayHand(state: GameState, events: GameEvent[], actor: PlayerState): void {
  if (eventActive(state, 'sacagaway')) {
    addEvent(events, 'hand_revealed', { playerId: actor.userId, cards: [...actor.hand] });
  }
}

function checkSuzyLafayette(state: GameState, events: GameEvent[], player: PlayerState): void {
  if (!player.alive) return;
  if (hasCharacter(player, 'suzy-lafayette') && player.hand.length === 0) {
    drawCards(state, events, player, 1, 'suzy-lafayette');
  }
}

function finishDrawPhase(state: GameState, events: GameEvent[], player: PlayerState): void {
  if (hasCharacter(player, 'herb-hunter')) {
    drawCards(state, events, player, 1, 'herb-hunter');
  }
  if (hasCharacter(player, 'tuco-franziskaner') && !hasBlueEquipment(player)) {
    drawCards(state, events, player, 2, 'tuco-franziskaner');
  }
  if (hasCharacter(player, 'vera-custer')) {
    const options = veraCopyOptions(state, player);
    if (options.length > 0) {
      state.pending = { kind: 'vera_custer_copy', playerId: player.userId, options };
      return;
    }
  }
  if (eventActive(state, 'ranch') && player.hand.length > 0 && state.pending === null) {
    state.pending = { kind: 'ranch_choice', playerId: player.userId };
    return;
  }
  state.turnStep = 'play';
}

function proceedDrawPhase(state: GameState, events: GameEvent[], player: PlayerState): void {
  const modifiers = DRAW_MODIFIERS.filter((m) => hasCharacter(player, m));
  if (modifiers.length === 0) {
    drawCards(state, events, player, baseDrawCountForState(state), 'draw_phase');
    finishDrawPhase(state, events, player);
    return;
  }
  if (modifiers.length === 1) {
    startDrawModifier(state, events, player, modifiers[0]!);
    return;
  }
  state.pending = {
    kind: 'draw_modifier_choice',
    playerId: player.userId,
    modifiers,
  };
}

function beginDrawPhaseFlow(state: GameState, events: GameEvent[], player: PlayerState): void {
  if (player.ghostTownGhost) {
    drawCards(state, events, player, 3, 'ghost-town');
    finishDrawPhase(state, events, player);
    return;
  }
  if (hasCharacter(player, 'evelyn-shebang')) {
    state.pending = { kind: 'evelyn_draw_choice', playerId: player.userId };
    return;
  }
  proceedDrawPhase(state, events, player);
}

function evelynTargetIds(state: GameState, player: PlayerState): string[] {
  const range = weaponRange(state, player);
  return clockwiseAliveIds(state, player.seat, true).filter((id) => {
    const target = playerById(state, id);
    return Boolean(target && target.alive && distanceBetween(state, player.seat, target.seat) <= range);
  });
}

function triggerLemonadeJim(state: GameState, events: GameEvent[], beerPlayerId: string): boolean {
  const beerPlayer = playerById(state, beerPlayerId);
  if (!beerPlayer) return false;
  const jimIds = clockwiseAliveIds(state, beerPlayer.seat, true).filter((id) => {
    const player = playerById(state, id);
    return Boolean(player && player.alive && hasCharacter(player, 'lemonade-jim') && player.hand.length > 0);
  });
  if (jimIds.length === 0) return false;
  state.pending = {
    kind: 'lemonade_jim',
    playerId: jimIds[0]!,
    beerPlayerId,
    queue: jimIds.slice(1),
  };
  return true;
}

function mickDefenderOptions(state: GameState, mick: PlayerState): { card: CardInstance; fromInPlay: boolean }[] {
  const options: { card: CardInstance; fromInPlay: boolean }[] = [];
  for (const card of mick.hand) {
    if (card.key === 'missed' && hasCharacter(mick, 'big-spencer')) continue;
    if (!(card.key === 'missed' && hasCharacter(mick, 'big-spencer')) && isMissedLikeCard(mick, card)) {
      options.push({ card, fromInPlay: false });
    }
  }
  if (isInPlayEffectActive(state, mick)) {
    for (const card of mick.inPlay) {
      if (GREEN_MISSED_KEYS.has(card.key) && isGreenCardUsable(state, card)) {
        options.push({ card, fromInPlay: true });
      }
    }
  }
  return options;
}

function mickDefenderPrompt(
  state: GameState,
  events: GameEvent[],
  mick: PlayerState,
  sourcePlayerId: string,
  sourceCardId: string,
  cardKey: string,
  effect: MickDefenderEffect,
): boolean {
  if (mick.userId === sourcePlayerId || !mick.alive || !hasCharacter(mick, 'mick-defender')) return false;
  if (mickDefenderOptions(state, mick).length === 0) return false;
  addEvent(events, 'ability_triggered', {
    playerId: mick.userId,
    ability: 'mick-defender',
    sourcePlayerId,
    cardKey,
  });
  state.pending = {
    kind: 'mick_defender',
    playerId: mick.userId,
    sourcePlayerId,
    sourceCardId,
    cardKey,
    effect,
  };
  return true;
}

function executeMickEffect(
  state: GameState,
  events: GameEvent[],
  mick: PlayerState,
  pending: Extract<PendingState, { kind: 'mick_defender' }>,
): void {
  const source = playerById(state, pending.sourcePlayerId);
  if (!source || !source.alive) return;
  const effect = pending.effect;
  if (effect.type === 'duel') {
    state.pending = {
      kind: 'duel',
      playerId: mick.userId,
      otherPlayerId: source.userId,
      sourceCardId: pending.sourceCardId,
    };
    return;
  }
  if (effect.type === 'panic') {
    if (effect.targetMode === 'hand') {
      if (mick.hand.length > 0) transferStolenHandCard(state, events, mick, source, 'panic', false);
    } else if (effect.targetCardId && mick.inPlay.some((card) => card.id === effect.targetCardId)) {
      takeInPlayCardToHand(state, events, mick, source, effect.targetCardId, 'panic');
    }
    return;
  }
  if (effect.type === 'cat_balou') {
    if (effect.targetMode === 'hand') {
      if (mick.hand.length > 0) {
        const index = pickRandomIndex(state, mick.hand.length);
        const [card] = mick.hand.splice(index, 1);
        state.discard.push(card!);
        addEvent(events, 'card_discarded', { playerId: mick.userId, card, reason: 'cat_balou' });
        checkSuzyLafayette(state, events, mick);
        checkSuzyLafayette(state, events, source);
      }
    } else if (effect.targetCardId) {
      const card = mick.inPlay.find((item) => item.id === effect.targetCardId);
      if (card) discardFromInPlay(state, events, mick, card, 'cat_balou');
    }
    return;
  }
  if (effect.type === 'rag_time') {
    if (effect.targetMode === 'hand') {
      if (mick.hand.length > 0) transferStolenHandCard(state, events, mick, source, 'rag_time', false);
    } else if (effect.targetCardId) {
      takeInPlayCardToHand(state, events, mick, source, effect.targetCardId, 'rag_time');
    }
    return;
  }
  if (effect.type === 'can_can') {
    if (effect.targetMode === 'hand') {
      if (mick.hand.length > 0) discardRandomHandCard(state, events, mick, 'can_can');
    } else if (effect.targetCardId) {
      const card = mick.inPlay.find((item) => item.id === effect.targetCardId);
      if (card) discardFromInPlay(state, events, mick, card, 'can_can');
    }
    return;
  }
  if (effect.type === 'conestoga') {
    if (effect.targetMode === 'hand') {
      if (mick.hand.length > 0) transferStolenHandCard(state, events, mick, source, 'conestoga', false);
    } else if (effect.targetCardId) {
      takeInPlayCardToHand(state, events, mick, source, effect.targetCardId, 'conestoga');
    }
    return;
  }
  if (effect.type === 'brawl') {
    if (effect.targetMode === 'hand') {
      if (mick.hand.length > 0) discardRandomHandCard(state, events, mick, 'brawl');
    } else if (effect.targetCardId) {
      const card = mick.inPlay.find((item) => item.id === effect.targetCardId);
      if (card) discardFromInPlay(state, events, mick, card, 'brawl');
    }
    startBrawlQueue(state, events, source, [...effect.remaining]);
  }
}

function handleMickDefenderChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'mick_defender_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'mick_defender') throw new GameError('INVALID_ACTION');
  const source = playerById(state, pending.sourcePlayerId);
  if (action.useMissed) {
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const handIndex = actor.hand.findIndex((card) => card.id === action.cardId);
    const inPlayIndex = actor.inPlay.findIndex((card) => card.id === action.cardId);
    let card: CardInstance;
    let fromHand = false;
    if (handIndex >= 0) {
      card = actor.hand[handIndex]!;
      const allowed =
        !(card.key === 'missed' && hasCharacter(actor, 'big-spencer')) &&
        isMissedLikeCard(actor, card);
      if (!allowed) throw new GameError('CARD_UNPLAYABLE');
      actor.hand.splice(handIndex, 1);
      fromHand = true;
    } else if (inPlayIndex >= 0) {
      card = actor.inPlay[inPlayIndex]!;
      if (
        !GREEN_MISSED_KEYS.has(card.key) ||
        !isGreenCardUsable(state, card) ||
        !isInPlayEffectActive(state, actor)
      ) {
        throw new GameError('CARD_UNPLAYABLE');
      }
      actor.inPlay.splice(inPlayIndex, 1);
      delete card.placedTurnId;
    } else {
      throw new GameError('CARD_NOT_IN_HAND');
    }
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'missed',
      reason: 'mick-defender',
      targetId: pending.sourcePlayerId,
      ...(!fromHand ? { fromInPlay: true } : {}),
    });
    revealSacagawayHand(state, events, actor);
    addEvent(events, 'ability_used', {
      playerId: actor.userId,
      ability: 'mick-defender',
      sourcePlayerId: pending.sourcePlayerId,
    });
    if (fromHand) checkSuzyLafayette(state, events, actor);
    triggerMollyStarkOutOfTurn(state, events, actor, 'mick-defender');
    if (card.key === 'dodge' || card.key === 'bible') drawCards(state, events, actor, 1, card.key);
    state.pending = null;
    if (pending.effect.type === 'brawl' && source && source.alive) {
      startBrawlQueue(state, events, source, [...pending.effect.remaining]);
    }
    return;
  }
  state.pending = null;
  executeMickEffect(state, events, actor, pending);
}

function tryHenryBlock(
  state: GameState,
  events: GameEvent[],
  owner: PlayerState,
  actor: PlayerState,
  op: HenryResumeOp,
): boolean {
  if (owner.userId === actor.userId || !owner.alive || !hasCharacter(owner, 'henry-block')) return false;
  addEvent(events, 'ability_triggered', {
    playerId: owner.userId,
    ability: 'henry-block',
    targetId: actor.userId,
    reason: op.type,
  });
  state.stack.push({ kind: 'henry_resume', op });
  state.pending = {
    kind: 'bang_respond',
    playerId: actor.userId,
    sourcePlayerId: owner.userId,
    sourceCardId: 'henry-block',
    requiresMisses: hasCharacter(owner, 'slab-the-killer') ? 2 : 1,
    missesSoFar: 0,
    barrelsUsed: [],
  };
  return true;
}

function executeHenryResume(state: GameState, events: GameEvent[], op: HenryResumeOp): void {
  const actor = playerById(state, op.actorId);
  const target = playerById(state, op.targetId);
  if (!actor || !actor.alive || !target) return;
  if (op.type === 'steal_hand') {
    if (target.hand.length > 0) transferStolenHandCard(state, events, target, actor, op.reason, false);
    if (op.after === 'jesse_draw') {
      drawCards(state, events, actor, 1, 'draw_phase');
      finishDrawPhase(state, events, actor);
    }
    return;
  }
  if (op.type === 'discard_hand') {
    if (target.hand.length > 0) discardRandomHandCard(state, events, target, op.reason);
    checkSuzyLafayette(state, events, actor);
    if (op.brawlRemaining) startBrawlQueue(state, events, actor, [...op.brawlRemaining]);
    return;
  }
  if (op.type === 'take_inplay') {
    if (!target.inPlay.some((card) => card.id === op.cardId)) return;
    takeInPlayCardToHand(state, events, target, actor, op.cardId, op.reason);
    if (op.after === 'pat_finish') finishDrawPhase(state, events, actor);
    return;
  }
  if (op.type === 'discard_inplay') {
    const card = target.inPlay.find((item) => item.id === op.cardId);
    if (!card) return;
    discardFromInPlay(state, events, target, card, op.reason);
    checkSuzyLafayette(state, events, actor);
    if (op.brawlRemaining) startBrawlQueue(state, events, actor, [...op.brawlRemaining]);
    return;
  }
  if (op.type === 'flint_exchange') {
    performFlintExchange(state, events, actor, target, op.cardId);
  }
}

function performFlintExchange(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  target: PlayerState,
  ownCardId: string,
): void {
  const ownIndex = actor.hand.findIndex((card) => card.id === ownCardId);
  if (ownIndex < 0 || target.hand.length === 0) return;
  const taken: CardInstance[] = [];
  const takeCount = Math.min(2, target.hand.length);
  for (let i = 0; i < takeCount; i += 1) {
    const index = pickRandomIndex(state, target.hand.length);
    const [card] = target.hand.splice(index, 1);
    if (card) taken.push(card);
  }
  checkSuzyLafayette(state, events, target);
  const [given] = actor.hand.splice(ownIndex, 1);
  checkSuzyLafayette(state, events, actor);
  for (const card of taken) {
    delete card.placedTurnId;
    actor.hand.push(card);
    addPrivateEvent(events, actor.userId, 'card_stolen', {
      fromPlayerId: target.userId,
      toPlayerId: actor.userId,
      card,
      reason: 'flint-westwood',
    });
    addEvent(events, 'card_stolen', {
      fromPlayerId: target.userId,
      toPlayerId: actor.userId,
      hidden: true,
      reason: 'flint-westwood',
    });
  }
  target.hand.push(given!);
  addPrivateEvent(events, target.userId, 'card_drawn', {
    playerId: target.userId,
    card: given,
    reason: 'flint-westwood',
  });
  actor.flintWestwoodUsedThisTurn = true;
  addEvent(events, 'ability_used', {
    playerId: actor.userId,
    ability: 'flint-westwood',
    targetId: target.userId,
    count: taken.length,
  });
}

function addHeal(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  amount: number,
  reason: string,
): void {
  if (player.ghost) return;
  const before = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + amount);
  const healed = player.hp - before;
  if (healed > 0) {
    addEvent(events, 'heal', {
      playerId: player.userId,
      amount: healed,
      hpAfter: player.hp,
      reason,
    });
  }
}

function barrelOptions(state: GameState, player: PlayerState): string[] {
  const options: string[] = [];
  if (hasCharacter(player, 'jourdonnais')) options.push('innate');
  if (isInPlayEffectActive(state, player)) {
    for (const card of player.inPlay) {
      if (card.key === 'barrel') options.push(card.id);
    }
  }
  return options;
}

function successForCheck(state: GameState, check: 'dynamite' | 'jail' | 'barrel', card: CardInstance): boolean {
  const suit = effectiveSuit(state, card);
  if (check === 'dynamite') {
    return suit === 'spades' && SPADE_DYNAMITE_RANKS.has(card.rank);
  }
  return suit === 'hearts';
}

interface DrawCheckResult {
  needsChoice: boolean;
  success: boolean;
  cards: CardInstance[];
  outcomes: boolean[];
}

function drawForCheck(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  check: 'dynamite' | 'jail' | 'barrel',
): DrawCheckResult {
  const lucky = hasCharacter(player, 'lucky-duke');
  const cards = drawTopRaw(state, events, lucky ? 2 : 1);
  const outcomes = cards.map((card) => successForCheck(state, check, card));
  for (const card of cards) {
    addEvent(events, 'card_revealed', {
      playerId: player.userId,
      card,
      reason: 'draw_check',
      check,
    });
    state.discard.push(card);
  }
  addEvent(events, 'draw_check', {
    playerId: player.userId,
    check,
    cards,
    outcomes,
  });
  triggerJohnPainDraw(state, events, player, cards.length, 'draw_check');
  if (cards.length === 0) {
    return { needsChoice: false, success: false, cards, outcomes };
  }
  if (!lucky || cards.length === 1 || outcomes.every((o) => o === outcomes[0])) {
    return { needsChoice: false, success: outcomes[0]!, cards, outcomes };
  }
  return { needsChoice: true, success: false, cards, outcomes };
}

function finishGame(state: GameState, events: GameEvent[], winner: GameWinner): void {
  state.phase = 'finished';
  state.turnStep = 'finished';
  state.winner = winner;
  state.pending = null;
  state.stack = [];
  addEvent(events, 'game_finished', { winner });
}

function evaluateWinner(state: GameState): GameWinner | null {
  const config = MODE_CONFIGS[state.mode];
  const alive = alivePlayers(state);
  if (eventActive(state, 'wild-west-show')) {
    if (alive.length <= 1) return { winnerUserIds: alive.map((p) => p.userId), winningSide: alive.length === 1 ? 'ffa' : null };
    return null;
  }
  if (!config.hasRoles) {
    if (alive.length <= 1) {
      return {
        winnerUserIds: alive.map((p) => p.userId),
        winningSide: alive.length === 1 ? 'ffa' : null,
      };
    }
    return null;
  }

  const sheriff = state.players.find((p) => p.role === 'sheriff');
  const sheriffAlive = Boolean(sheriff?.alive);
  const aliveOutlaws = alive.filter((p) => p.role === 'outlaw');
  const aliveRenegade = alive.filter((p) => p.role === 'renegade');

  if (!sheriffAlive) {
    if (alive.length === 1 && alive[0]!.role === 'renegade') {
      return { winnerUserIds: [alive[0]!.userId], winningSide: 'renegade' };
    }
    return {
      winnerUserIds: state.players.filter((p) => p.role === 'outlaw').map((p) => p.userId),
      winningSide: 'outlaws',
    };
  }

  if (aliveOutlaws.length === 0 && aliveRenegade.length === 0) {
    return {
      winnerUserIds: state.players
        .filter((p) => p.role === 'sheriff' || p.role === 'deputy')
        .map((p) => p.userId),
      winningSide: 'sheriff',
    };
  }
  return null;
}

function lethalSaveAvailable(state: GameState, player: PlayerState): boolean {
  const beer = beerHealAllowed(state) && player.hand.some((c) => c.key === 'beer');
  const sid = hasCharacter(player, 'sid-ketchum') && player.hand.length >= 2;
  return beer || sid;
}

function applyDynamiteOutcome(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  exploded: boolean,
): void {
  const index = player.inPlay.findIndex((c) => c.key === 'dynamite');
  if (index < 0) return;
  const [dynamite] = player.inPlay.splice(index, 1);
  if (!dynamite) return;
  if (exploded) {
    state.discard.push(dynamite);
    addEvent(events, 'card_discarded', {
      playerId: player.userId,
      card: dynamite,
      reason: 'dynamite',
    });
    addEvent(events, 'dynamite_exploded', { playerId: player.userId });
    state.stack.push({
      kind: 'damage',
      targetId: player.userId,
      amount: 3,
      sourcePlayerId: null,
      reason: 'dynamite',
    });
  } else {
    const nextSeat = nextAliveSeat(state, player.seat);
    if (nextSeat !== null && nextSeat !== player.seat) {
      const nextPlayer = state.players[nextSeat]!;
      nextPlayer.inPlay.push(dynamite);
      addEvent(events, 'dynamite_passed', {
        fromPlayerId: player.userId,
        toPlayerId: nextPlayer.userId,
        toSeat: nextSeat,
      });
    } else {
      state.discard.push(dynamite);
      addEvent(events, 'card_discarded', {
        playerId: player.userId,
        card: dynamite,
        reason: 'dynamite_no_target',
      });
    }
  }
}

function applyJailOutcome(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  escaped: boolean,
): void {
  const jail = player.inPlay.find((c) => c.key === 'jail');
  if (!jail) return;
  discardFromInPlay(state, events, player, jail, 'jail');
  if (escaped) {
    addEvent(events, 'jail_escape', { playerId: player.userId });
  } else {
    addEvent(events, 'jail_skip', { playerId: player.userId });
    state.skipTurn = true;
  }
}

function startDrawModifier(
  state: GameState,
  events: GameEvent[],
  player: PlayerState,
  modifier: DrawModifier,
): void {
  if (modifier === 'black-jack') {
    const cards = drawCards(state, events, player, baseDrawCountForState(state), 'draw_phase');
    const second = cards[1];
    if (second) {
      addEvent(events, 'card_revealed', {
        playerId: player.userId,
        card: second,
        reason: 'black-jack',
      });
      if (second.suit === 'hearts' || second.suit === 'diamonds') {
        drawCards(state, events, player, 1, 'black-jack');
      }
    }
    finishDrawPhase(state, events, player);
    return;
  }

  if (modifier === 'kit-carlson') {
    const cards = drawTopRaw(state, events, 3);
    if (cards.length === 0) {
      finishDrawPhase(state, events, player);
      return;
    }
    state.pending = {
      kind: 'kit_choose',
      playerId: player.userId,
      cards,
      chooseCount: Math.min(2, cards.length),
    };
    return;
  }

  if (modifier === 'jesse-jones') {
    const targets = alivePlayers(state)
      .filter((p) => p.userId !== player.userId && p.hand.length > 0)
      .map((p) => p.userId);
    if (targets.length === 0) {
      drawCards(state, events, player, baseDrawCountForState(state), 'draw_phase');
      finishDrawPhase(state, events, player);
      return;
    }
    state.pending = { kind: 'jesse_source', playerId: player.userId, targets };
    return;
  }

  if (modifier === 'bill-noface') {
    drawCards(state, events, player, 1 + Math.max(0, player.maxHp - player.hp), 'bill-noface');
    finishDrawPhase(state, events, player);
    return;
  }

  if (modifier === 'pixie-pete') {
    drawCards(state, events, player, 3, 'pixie-pete');
    finishDrawPhase(state, events, player);
    return;
  }

  if (modifier === 'pat-brennan') {
    const cards: { playerId: string; card: CardInstance }[] = [];
    for (const owner of alivePlayers(state)) {
      for (const card of owner.inPlay) cards.push({ playerId: owner.userId, card });
    }
    if (cards.length === 0) {
      drawCards(state, events, player, baseDrawCountForState(state), 'draw_phase');
      finishDrawPhase(state, events, player);
      return;
    }
    state.pending = { kind: 'pat_brennan_choice', playerId: player.userId, cards };
    return;
  }

  // pedro-ramirez
  if (state.discard.length === 0) {
    drawCards(state, events, player, baseDrawCountForState(state), 'draw_phase');
    finishDrawPhase(state, events, player);
    return;
  }
  state.pending = { kind: 'pedro_source', playerId: player.userId, canDiscard: true };
}

function transferStolenHandCard(
  state: GameState,
  events: GameEvent[],
  from: PlayerState,
  to: PlayerState,
  reason: string,
  revealPublic: boolean,
): CardInstance | null {
  if (from.hand.length === 0) return null;
  const index = pickRandomIndex(state, from.hand.length);
  const [card] = from.hand.splice(index, 1);
  if (!card) return null;
  delete card.placedTurnId;
  to.hand.push(card);
  addPrivateEvent(events, to.userId, 'card_stolen', {
    fromPlayerId: from.userId,
    toPlayerId: to.userId,
    card,
    reason,
  });
  addEvent(events, 'card_stolen', {
    fromPlayerId: from.userId,
    toPlayerId: to.userId,
    reason,
    hidden: !revealPublic,
    ...(revealPublic ? { card } : {}),
  });
  checkSuzyLafayette(state, events, from);
  return card;
}

function applyDamage(
  state: GameState,
  events: GameEvent[],
  target: PlayerState,
  amount: number,
  sourcePlayerId: string | null,
  sourceCardId: string | undefined,
  reason: string,
  allowSalvo = true,
): void {
  if (!target.alive || target.ghost) return;
  const salvoPlayers = allowSalvo ? clockwiseAliveIds(state, target.seat, false)
    .map((id) => playerById(state, id))
    .filter((player): player is PlayerState => Boolean(player?.alive && player.hand.some((card) => card.key === 'salvo'))) : [];
  if (salvoPlayers.length > 0) {
    state.pending = {
      kind: 'salvo_offer',
      playerId: salvoPlayers[0]!.userId,
      targetId: target.userId,
      sourcePlayerId,
      ...(sourceCardId ? { sourceCardId } : {}),
      damageAmount: amount,
      remainingDamage: amount,
      reason,
      queue: salvoPlayers.slice(1).map((player) => player.userId),
    };
    return;
  }
  const source = sourcePlayerId ? playerById(state, sourcePlayerId) : undefined;
  for (let i = 0; i < amount; i += 1) {
    if (!target.alive) break;
    target.hp -= 1;
    if (hasCharacter(target, 'bart-cassidy')) {
      drawCards(state, events, target, 1, 'bart-cassidy');
    }
    if (
      hasCharacter(target, 'el-gringo') &&
      source &&
      source.userId !== target.userId &&
      source.alive
    ) {
      const stolen = transferStolenHandCard(state, events, source, target, 'el-gringo', false);
      if (!stolen) {
        // no card to steal
      }
    }
  }
  addEvent(events, 'damage', {
    targetId: target.userId,
    amount,
    sourcePlayerId,
    sourceCardId,
    reason,
    hpAfter: target.hp,
  });

  if (target.hp <= 0 && target.alive) {
    if (lethalSaveAvailable(state, target)) {
      state.pending = {
        kind: 'lethal_save',
        playerId: target.userId,
        sourcePlayerId,
        reason,
      };
    } else {
      state.stack.push({
        kind: 'eliminate',
        victimId: target.userId,
        killerId: sourcePlayerId,
        reason,
      });
    }
  }
}

function applyElimination(
  state: GameState,
  events: GameEvent[],
  victim: PlayerState,
  killerId: string | null,
  reason: string,
): void {
  if (!victim.alive) return;
  if (eventActive(state, 'dead-man') && !state.deadManUsed && !victim.leftTable && victim.hp <= 0) {
    state.deadManUsed = true;
    victim.hp = 2;
    victim.alive = true;
    drawCards(state, events, victim, 2, 'dead-man');
    addEvent(events, 'ability_triggered', { playerId: victim.userId, ability: 'dead-man', reason: 'event' });
    return;
  }
  victim.alive = false;
  victim.hp = 0;
  const config = MODE_CONFIGS[state.mode];
  addEvent(events, 'player_eliminated', {
    playerId: victim.userId,
    killerId,
    reason,
  });
  if (config.hasRoles) {
    addEvent(events, 'role_revealed', { playerId: victim.userId, role: victim.role });
  }

  const vulture = alivePlayers(state).find(
    (p) => p.userId !== victim.userId && hasCharacter(p, 'vulture-sam'),
  );

  if (vulture) {
    const taken = [...victim.hand, ...victim.inPlay];
    victim.hand = [];
    victim.inPlay = [];
    for (const card of taken) delete card.placedTurnId;
    vulture.hand.push(...taken);
    addEvent(events, 'vulture_sam', {
      playerId: vulture.userId,
      victimId: victim.userId,
      count: taken.length,
    });
  } else {
    for (const card of [...victim.hand]) {
      state.discard.push(card);
      addEvent(events, 'card_discarded', {
        playerId: victim.userId,
        card,
        reason: 'eliminated',
      });
    }
    victim.hand = [];
    for (const card of [...victim.inPlay]) {
      state.discard.push(card);
      addEvent(events, 'card_discarded', {
        playerId: victim.userId,
        card,
        reason: 'eliminated',
      });
    }
    victim.inPlay = [];
  }

  const winner = evaluateWinner(state);
  if (winner) {
    finishGame(state, events, winner);
    return;
  }

  const killer = killerId ? playerById(state, killerId) : undefined;
  if (config.eliminationReward === 'ffa') {
    if (killer && killer.alive && killer.userId !== victim.userId) {
      drawCards(state, events, killer, 3, 'elimination_reward');
    }
  } else {
    if (victim.role === 'outlaw' && killer && killer.userId !== victim.userId) {
      drawCards(state, events, killer, 3, 'outlaw_reward');
    }
    if (killer?.role === 'sheriff' && victim.role === 'deputy') {
      for (const card of [...killer.hand]) {
        state.discard.push(card);
        addEvent(events, 'card_discarded', {
          playerId: killer.userId,
          card,
          reason: 'deputy_penalty',
        });
      }
      killer.hand = [];
      for (const card of [...killer.inPlay]) {
        state.discard.push(card);
        addEvent(events, 'card_discarded', {
          playerId: killer.userId,
          card,
          reason: 'deputy_penalty',
        });
      }
      killer.inPlay = [];
      checkSuzyLafayette(state, events, killer);
    }
  }

  for (const player of alivePlayers(state)) {
    if (player.userId === victim.userId) continue;
    if (hasCharacter(player, 'greg-digger')) {
      player.maxHp += 2;
      addHeal(state, events, player, 2, 'greg-digger');
    }
    if (hasCharacter(player, 'herb-hunter')) {
      drawCards(state, events, player, 1, 'herb-hunter');
    }
  }

  const current = state.players[state.currentSeat];
  if (current && current.userId === victim.userId) {
    state.stack.push({ kind: 'start_turn', fromSeat: victim.seat });
  }
}

function resolveBangAttempt(
  state: GameState,
  events: GameEvent[],
  pending: BangRespondPending,
  success: boolean,
): void {
  if (success) {
    pending.missesSoFar += 1;
  }
  if (pending.missesSoFar >= pending.requiresMisses) {
    state.pending = null;
    addEvent(events, 'bang_canceled', {
      targetId: pending.playerId,
      sourcePlayerId: pending.sourcePlayerId,
      sourceCardId: pending.sourceCardId,
    });
    if (pending.fanning) {
      state.stack.push({ kind: 'fanning_next', playerId: pending.sourcePlayerId, sourceCardId: pending.sourceCardId, firstTargetId: pending.playerId });
    }
    if ((pending.fistfulRemaining ?? 0) > 1) {
      state.stack.push({ kind: 'fistful_next', playerId: pending.playerId, remaining: (pending.fistfulRemaining ?? 1) - 1 });
    }
    return;
  }
  state.pending = pending;
}

function handleBangRespond(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'bang_respond' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'bang_respond') throw new GameError('INVALID_ACTION');
  if (pending.lucky) throw new GameError('INVALID_ACTION');

  if (action.choice === 'pass') {
    state.pending = null;
    if (pending.ricochetCardId && pending.ricochetOwnerId) {
      const owner = playerById(state, pending.ricochetOwnerId);
      const targetCard = owner?.inPlay.find((card) => card.id === pending.ricochetCardId);
      if (owner && targetCard) discardFromInPlay(state, events, owner, targetCard, 'ricochet');
      return;
    }
    const hitTarget = playerById(state, pending.playerId);
    const shooter = playerById(state, pending.sourcePlayerId);
    if (hitTarget && isInPlayEffectActive(state, hitTarget) && hitTarget.inPlay.some((c) => c.key === 'taglia') && shooter?.alive) {
      drawCards(state, events, shooter, 1, 'taglia');
    }
    if (pending.fanning) {
      state.stack.push({ kind: 'fanning_next', playerId: pending.sourcePlayerId, sourceCardId: pending.sourceCardId, firstTargetId: pending.playerId });
    }
    if ((pending.fistfulRemaining ?? 0) > 1) {
      state.stack.push({ kind: 'fistful_next', playerId: pending.playerId, remaining: (pending.fistfulRemaining ?? 1) - 1 });
    }
    state.stack.push({
      kind: 'damage',
      targetId: pending.playerId,
      amount: pending.damageAmount ?? 1,
      sourcePlayerId: pending.sourcePlayerId,
      sourceCardId: pending.sourceCardId,
      reason: 'bang',
    });
    return;
  }

  if (action.choice === 'play_missed') {
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const handIndex = actor.hand.findIndex((c) => c.id === action.cardId);
    const inPlayIndex = actor.inPlay.findIndex((c) => c.id === action.cardId);
    if (handIndex < 0 && inPlayIndex < 0) throw new GameError('CARD_NOT_IN_HAND');
    let card: CardInstance;
    const fromHand = handIndex >= 0;
    if (fromHand) {
      card = actor.hand[handIndex]!;
      if (!isMissedLikeCard(actor, card)) throw new GameError('CARD_UNPLAYABLE');
      if (card.key === 'missed' && hasCharacter(actor, 'big-spencer')) {
        throw new GameError('CARD_UNPLAYABLE');
      }
      actor.hand.splice(handIndex, 1);
    } else {
      card = actor.inPlay[inPlayIndex]!;
      if (
        !GREEN_MISSED_KEYS.has(card.key) ||
        !isGreenCardUsable(state, card) ||
        !isInPlayEffectActive(state, actor)
      ) {
        throw new GameError('CARD_UNPLAYABLE');
      }
      actor.inPlay.splice(inPlayIndex, 1);
      delete card.placedTurnId;
    }
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'missed',
      reason: 'bang_respond',
      targetId: pending.sourcePlayerId,
      ...(!fromHand ? { fromInPlay: true } : {}),
    });
    revealSacagawayHand(state, events, actor);
    if (fromHand) {
      checkSuzyLafayette(state, events, actor);
    }
    triggerMollyStarkOutOfTurn(state, events, actor, 'missed');
    resolveBangAttempt(state, events, pending, true);
    if (card.key === 'dodge' || card.key === 'bible') {
      drawCards(state, events, actor, 1, card.key);
    }
    if (card.key === 'chay_nguoc' && actor.alive) {
      const shooter = playerById(state, pending.sourcePlayerId);
      if (shooter && shooter.alive) startBangEffect(state, actor, shooter, card);
    }
    return;
  }

  if (action.choice === 'use_barrel') {
    const available = barrelOptions(state, actor).filter((id) => !pending.barrelsUsed.includes(id));
    if (available.length === 0) {
      const anyBarrel = barrelOptions(state, actor).length > 0;
      throw new GameError(anyBarrel ? 'ALREADY_USED_BARREL' : 'NO_BARREL');
    }
    let chosen = action.cardId;
    if (!chosen) {
      if (available.length !== 1) throw new GameError('NO_BARREL');
      chosen = available[0]!;
    }
    if (!available.includes(chosen)) throw new GameError('NO_BARREL');
    pending.barrelsUsed.push(chosen);

    const result = drawForCheck(state, events, actor, 'barrel');
    addEvent(events, 'barrel_used', {
      playerId: actor.userId,
      barrelId: chosen,
      success: result.needsChoice ? null : result.success,
    });
    if (result.needsChoice) {
      pending.lucky = { cards: result.cards, outcomes: result.outcomes };
      state.pending = pending;
      return;
    }
    resolveBangAttempt(state, events, pending, result.success);
    return;
  }

  throw new GameError('INVALID_ACTION');
}

function handleLuckyChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'lucky_duke_choice' }>,
): void {
  const pending = state.pending;
  if (!pending) throw new GameError('INVALID_ACTION');

  if (pending.kind === 'bang_respond') {
    if (!pending.lucky) throw new GameError('INVALID_ACTION');
    const index = pending.lucky.cards.findIndex((c) => c.id === action.cardId);
    if (index < 0) throw new GameError('INVALID_CARD_ID');
    const success = pending.lucky.outcomes[index]!;
    pending.lucky = undefined;
    addEvent(events, 'barrel_used_chosen', {
      playerId: actor.userId,
      cardId: action.cardId,
      success,
    });
    resolveBangAttempt(state, events, pending, success);
    return;
  }

  if (pending.kind === 'draw_check_choice') {
    const index = pending.cards.findIndex((c) => c.id === action.cardId);
    if (index < 0) throw new GameError('INVALID_CARD_ID');
    const outcome = pending.outcomes[index]!;
    const player = playerById(state, pending.playerId);
    state.pending = null;
    if (!player) return;
    addEvent(events, 'lucky_duke_choice', {
      playerId: pending.playerId,
      check: pending.check,
      cardId: action.cardId,
      outcome,
    });
    if (pending.check === 'dynamite') {
      applyDynamiteOutcome(state, events, player, outcome);
    } else {
      applyJailOutcome(state, events, player, outcome);
    }
    return;
  }

  throw new GameError('INVALID_ACTION');
}

function handleDuel(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'duel_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'duel') throw new GameError('INVALID_ACTION');

  if (action.choice === 'discard_bang') {
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const index = actor.hand.findIndex((c) => c.id === action.cardId);
    if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    const card = actor.hand[index]!;
    if (!isBangLikeCard(actor, card)) throw new GameError('CARD_UNPLAYABLE');
    actor.hand.splice(index, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'bang',
      reason: 'duel',
    });
    const previous = pending.playerId;
    pending.playerId = pending.otherPlayerId;
    pending.otherPlayerId = previous;
    if (hasCharacter(actor, 'molly-stark') && !isPlayersTurn(state, actor)) {
      pending.deferredMollyDraws ??= {};
      pending.deferredMollyDraws[actor.userId] = (pending.deferredMollyDraws[actor.userId] ?? 0) + 1;
    }
    state.pending = pending;
    return;
  }

  if (action.choice === 'take_damage') {
    const deferredMollyDraws = pending.deferredMollyDraws;
    state.pending = null;
    if (deferredMollyDraws && Object.values(deferredMollyDraws).some((count) => count > 0)) {
      state.stack.push({ kind: 'molly_duel_draw', draws: deferredMollyDraws });
    }
    state.stack.push({
      kind: 'damage',
      targetId: pending.playerId,
      amount: 1,
      sourcePlayerId: pending.otherPlayerId,
      sourceCardId: pending.sourceCardId,
      reason: 'duel',
    });
    return;
  }

  throw new GameError('INVALID_ACTION');
}

function handleIndiansResponse(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'indians_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'indians_response') throw new GameError('INVALID_ACTION');

  if (action.choice === 'discard_bang') {
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const index = actor.hand.findIndex((c) => c.id === action.cardId);
    if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    const card = actor.hand[index]!;
    if (!isBangLikeCard(actor, card)) throw new GameError('CARD_UNPLAYABLE');
    actor.hand.splice(index, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'bang',
      reason: 'indians',
    });
    checkSuzyLafayette(state, events, actor);
    triggerMollyStarkOutOfTurn(state, events, actor, 'indians');
    state.pending = null;
    return;
  }

  if (action.choice === 'play_missed') {
    if (!hasCharacter(actor, 'mick-defender')) throw new GameError('INVALID_ACTION');
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const handIndex = actor.hand.findIndex((c) => c.id === action.cardId);
    const inPlayIndex = actor.inPlay.findIndex((c) => c.id === action.cardId);
    let card: CardInstance;
    let fromHand = false;
    if (handIndex >= 0) {
      card = actor.hand[handIndex]!;
      const allowed =
        !(card.key === 'missed' && hasCharacter(actor, 'big-spencer')) &&
        isMissedLikeCard(actor, card);
      if (!allowed) throw new GameError('CARD_UNPLAYABLE');
      actor.hand.splice(handIndex, 1);
      fromHand = true;
    } else if (inPlayIndex >= 0) {
      card = actor.inPlay[inPlayIndex]!;
      if (!GREEN_MISSED_KEYS.has(card.key) || !isGreenCardUsable(state, card) || !isInPlayEffectActive(state, actor)) {
        throw new GameError('CARD_UNPLAYABLE');
      }
      actor.inPlay.splice(inPlayIndex, 1);
      delete card.placedTurnId;
    } else {
      throw new GameError('CARD_NOT_IN_HAND');
    }
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'missed',
      reason: 'indians',
      ...(!fromHand ? { fromInPlay: true } : {}),
    });
    revealSacagawayHand(state, events, actor);
    addEvent(events, 'ability_used', { playerId: actor.userId, ability: 'mick-defender', reason: 'indians' });
    if (fromHand) checkSuzyLafayette(state, events, actor);
    triggerMollyStarkOutOfTurn(state, events, actor, 'indians');
    if (card.key === 'dodge' || card.key === 'bible') drawCards(state, events, actor, 1, card.key);
    state.pending = null;
    return;
  }

  if (action.choice === 'take_damage') {
    state.pending = null;
    state.stack.push({
      kind: 'damage',
      targetId: pending.playerId,
      amount: 1,
      sourcePlayerId: pending.sourcePlayerId,
      reason: 'indians',
    });
    return;
  }

  throw new GameError('INVALID_ACTION');
}

function afterLethalSaveAttempt(state: GameState, events: GameEvent[]): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'lethal_save') return;
  const player = playerById(state, pending.playerId);
  if (!player) {
    state.pending = null;
    return;
  }
  if (player.hp > 0) {
    state.pending = null;
    return;
  }
  if (lethalSaveAvailable(state, player)) {
    state.pending = pending;
    return;
  }
  state.pending = null;
  state.stack.push({
    kind: 'eliminate',
    victimId: pending.playerId,
    killerId: pending.sourcePlayerId,
    reason: pending.reason,
  });
}

function handleLethalRespond(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'lethal_respond' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'lethal_save') throw new GameError('INVALID_ACTION');

  if (action.choice === 'pass') {
    state.pending = null;
    state.stack.push({
      kind: 'eliminate',
      victimId: pending.playerId,
      killerId: pending.sourcePlayerId,
      reason: pending.reason,
    });
    return;
  }

  if (action.choice === 'play_beer') {
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const index = actor.hand.findIndex((c) => c.id === action.cardId);
    if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    const card = actor.hand[index]!;
    if (card.key !== 'beer') throw new GameError('CARD_UNPLAYABLE');
    if (!beerHealAllowed(state)) throw new GameError('CARD_UNPLAYABLE');
    actor.hand.splice(index, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'beer',
      reason: 'lethal_save',
    });
    revealSacagawayHand(state, events, actor);
    checkSuzyLafayette(state, events, actor);
    triggerMollyStarkOutOfTurn(state, events, actor, 'lethal_beer');
    addHeal(state, events, actor, beerHealAmount(actor), 'lethal_save');
    if (triggerLemonadeJim(state, events, actor.userId)) {
      state.stack.push({ kind: 'after_lethal_save', lethal: pending });
    } else {
      afterLethalSaveAttempt(state, events);
    }
    return;
  }

  if (action.choice === 'sid_heal') {
    if (!hasCharacter(actor, 'sid-ketchum')) throw new GameError('CANNOT_SID_HEAL');
    const cardIds = action.cardIds ?? (action.cardId ? [action.cardId] : []);
    if (cardIds.length !== 2 || new Set(cardIds).size !== 2) {
      throw new GameError('CANNOT_SID_HEAL');
    }
    for (const cardId of cardIds) {
      const index = actor.hand.findIndex((c) => c.id === cardId);
      if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    }
    for (const cardId of cardIds) {
      discardFromHand(state, events, actor, cardId, 'sid_heal');
    }
    checkSuzyLafayette(state, events, actor);
    for (let i = 0; i < cardIds.length; i += 1) {
      triggerMollyStarkOutOfTurn(state, events, actor, 'sid_heal');
    }
    actor.hp += 1;
    addEvent(events, 'heal', {
      playerId: actor.userId,
      amount: 1,
      hpAfter: actor.hp,
      reason: 'sid_heal',
    });
    afterLethalSaveAttempt(state, events);
    return;
  }

  throw new GameError('INVALID_ACTION');
}

function handleDiscardExcess(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'discard_cards' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'discard_excess') throw new GameError('INVALID_ACTION');
  if (
    !Array.isArray(action.cardIds) ||
    action.cardIds.length !== pending.count ||
    new Set(action.cardIds).size !== action.cardIds.length
  ) {
    throw new GameError('INVALID_CARDS');
  }
  for (const cardId of action.cardIds) {
    if (!actor.hand.some((c) => c.id === cardId)) throw new GameError('CARD_NOT_IN_HAND');
  }
  const gary = clockwiseAliveIds(state, actor.seat, true)
    .map((id) => playerById(state, id))
    .find((player) => Boolean(player && player.alive && hasCharacter(player, 'gary-looter')));
  let garyTaken = 0;
  for (const cardId of action.cardIds) {
    const index = actor.hand.findIndex((card) => card.id === cardId);
    if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    const [card] = actor.hand.splice(index, 1);
    if (!card) continue;
    delete card.placedTurnId;
    addEvent(events, 'card_discarded', { playerId: actor.userId, card, reason: 'hand_limit' });
    if (gary) {
      gary.hand.push(card);
      garyTaken += 1;
      addPrivateEvent(events, gary.userId, 'card_drawn', {
        playerId: gary.userId,
        card,
        reason: 'gary-looter',
      });
    } else if (eventActive(state, 'abandoned-mine')) {
      state.deck.unshift(card);
    } else {
      state.discard.push(card);
    }
  }
  if (gary && garyTaken > 0) {
    addEvent(events, 'ability_triggered', {
      playerId: gary.userId,
      ability: 'gary-looter',
      reason: 'hand_limit',
      count: garyTaken,
    });
  }
  checkSuzyLafayette(state, events, actor);
  state.pending = null;
  continueEndTurn(state, events, actor);
}

function handleDrawModifierChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'choose_draw_modifier' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'draw_modifier_choice') {
    throw new GameError('INVALID_ACTION');
  }
  if (!pending.modifiers.includes(action.modifier)) throw new GameError('INVALID_ACTION');
  state.pending = null;
  state.stack.push({
    kind: 'draw_phase_resolve',
    playerId: actor.userId,
    turnId: state.turnId,
    modifier: action.modifier,
  });
}

function handleKitChoose(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'kit_choose' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'kit_choose') throw new GameError('INVALID_ACTION');
  if (
    !Array.isArray(action.cardIds) ||
    action.cardIds.length !== pending.chooseCount ||
    new Set(action.cardIds).size !== action.cardIds.length
  ) {
    throw new GameError('INVALID_CARDS');
  }
  for (const cardId of action.cardIds) {
    if (!pending.cards.some((c) => c.id === cardId)) throw new GameError('INVALID_CARD_ID');
  }
  const chosen = pending.cards.filter((c) => action.cardIds.includes(c.id));
  const remaining = pending.cards.filter((c) => !action.cardIds.includes(c.id));
  for (const card of chosen) {
    giveCardToHand(state, events, actor, card, 'draw_phase');
  }
  if (eventActive(state, 'law-of-the-west') && chosen.length >= 2) {
    state.lawDrawCount = 2;
    state.lawOfTheWestCardId = chosen[1]!.id;
    addEvent(events, 'card_revealed', { playerId: actor.userId, card: chosen[1]!, reason: 'law-of-the-west' });
  }
  addEvent(events, 'cards_drawn', {
    playerId: actor.userId,
    count: chosen.length,
    reason: 'draw_phase',
  });
  state.deck.unshift(...remaining);
  state.pending = null;
  finishDrawPhase(state, events, actor);
}

function handleJesseSource(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'jesse_source' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'jesse_source') throw new GameError('INVALID_ACTION');
  if (action.source !== 'deck' && !pending.targets.includes(action.source)) {
    throw new GameError('INVALID_TARGET');
  }
  if (action.source === 'deck') {
    state.pending = null;
    drawCards(state, events, actor, 1, 'jesse-jones');
    drawCards(state, events, actor, 1, 'draw_phase');
    finishDrawPhase(state, events, actor);
    return;
  }
  const target = playerById(state, action.source);
  if (!target || target.hand.length === 0) throw new GameError('INVALID_TARGET');
  state.pending = null;
  if (
    tryHenryBlock(state, events, target, actor, {
      type: 'steal_hand',
      actorId: actor.userId,
      targetId: target.userId,
      reason: 'jesse-jones',
      after: 'jesse_draw',
    })
  ) {
    return;
  }
  transferStolenHandCard(state, events, target, actor, 'jesse-jones', false);
  drawCards(state, events, actor, 1, 'draw_phase');
  finishDrawPhase(state, events, actor);
}

function handlePedroSource(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'pedro_source' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'pedro_source') throw new GameError('INVALID_ACTION');
  if (action.source === 'discard') {
    if (state.discard.length === 0) throw new GameError('INVALID_ACTION');
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const index = state.discard.findIndex((c) => c.id === action.cardId);
    if (index < 0) throw new GameError('INVALID_CARD_ID');
    const [card] = state.discard.splice(index, 1);
    giveCardToHand(state, events, actor, card!, 'pedro-ramirez');
    addEvent(events, 'card_taken_from_discard', {
      playerId: actor.userId,
      card,
      reason: 'pedro-ramirez',
    });
  } else if (action.source === 'deck') {
    drawCards(state, events, actor, 2, 'draw_phase');
  } else {
    throw new GameError('INVALID_ACTION');
  }
  state.pending = null;
  finishDrawPhase(state, events, actor);
}

function handleVeraCusterCopy(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'choose_vera_copy' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'vera_custer_copy') throw new GameError('INVALID_ACTION');
  if (action.characterId && !pending.options.includes(action.characterId)) {
    throw new GameError('INVALID_TARGET');
  }
  actor.copiedCharacterId = action.characterId || null;
  state.pending = null;
  addEvent(events, 'ability_used', {
    playerId: actor.userId,
    ability: 'vera-custer',
    copiedCharacterId: actor.copiedCharacterId,
  });
  state.turnStep = 'play';
}

function handlePatBrennanChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'pat_brennan_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'pat_brennan_choice') throw new GameError('INVALID_ACTION');
  if (action.choice === 'deck') {
    state.pending = null;
    drawCards(state, events, actor, 2, 'pat-brennan');
    finishDrawPhase(state, events, actor);
    return;
  }
  if (action.choice === 'inPlay') {
    const entry = pending.cards.find(
      (item) => item.playerId === action.playerId && item.card.id === action.cardId,
    );
    if (!entry) throw new GameError('INVALID_CARD_ID');
    const owner = playerById(state, entry.playerId);
    if (!owner || !owner.alive) throw new GameError('INVALID_TARGET');
    state.pending = null;
    if (
      tryHenryBlock(state, events, owner, actor, {
        type: 'take_inplay',
        actorId: actor.userId,
        targetId: owner.userId,
        cardId: entry.card.id,
        reason: 'pat-brennan',
        after: 'pat_finish',
      })
    ) {
      return;
    }
    takeInPlayCardToHand(state, events, owner, actor, entry.card.id, 'pat-brennan');
    finishDrawPhase(state, events, actor);
    return;
  }
  throw new GameError('INVALID_ACTION');
}

function handleGeneralStorePick(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'general_store_pick' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'general_store_pick') throw new GameError('INVALID_ACTION');
  const index = pending.cards.findIndex((c) => c.id === action.cardId);
  if (index < 0) throw new GameError('INVALID_CARD_ID');
  const [card] = pending.cards.splice(index, 1);
  giveCardToHand(state, events, actor, card!, 'general_store');
  addPrivateEvent(events, actor.userId, 'card_gained', {
    playerId: actor.userId,
    card,
    reason: 'general_store',
  });

  if (pending.cards.length > 0 && pending.queue.length > 0) {
    pending.playerId = pending.queue.shift()!;
    state.pending = pending;
  } else {
    for (const leftover of pending.cards) {
      state.discard.push(leftover);
      addEvent(events, 'card_discarded', { card: leftover, reason: 'general_store_leftover' });
    }
    state.pending = null;
    state.turnStep = 'play';
  }
}

function handleBrawlChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'brawl_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'brawl_choice') throw new GameError('INVALID_ACTION');
  const target = playerById(state, pending.targetId);
  const remaining = [...pending.remaining];
  if (target && target.alive) {
    if (action.targetMode === 'hand') {
      if (target.hand.length === 0) throw new GameError('INVALID_TARGET');
      state.pending = null;
      if (tryHenryBlock(state, events, target, actor, { type: 'discard_hand', actorId: actor.userId, targetId: target.userId, reason: 'brawl', brawlRemaining: remaining })) return;
      if (mickDefenderPrompt(state, events, target, actor.userId, 'brawl', 'brawl', { type: 'brawl', targetMode: 'hand', remaining })) return;
      discardRandomHandCard(state, events, target, 'brawl');
    } else if (action.targetMode === 'inPlay') {
      if (!action.targetCardId) throw new GameError('INVALID_TARGET');
      const card = target.inPlay.find((c) => c.id === action.targetCardId);
      if (!card) throw new GameError('INVALID_TARGET');
      state.pending = null;
      if (tryHenryBlock(state, events, target, actor, { type: 'discard_inplay', actorId: actor.userId, targetId: target.userId, cardId: card.id, reason: 'brawl', brawlRemaining: remaining })) return;
      if (mickDefenderPrompt(state, events, target, actor.userId, 'brawl', 'brawl', { type: 'brawl', targetMode: 'inPlay', targetCardId: card.id, remaining })) return;
      discardFromInPlay(state, events, target, card, 'brawl');
    } else {
      throw new GameError('INVALID_ACTION');
    }
  }
  state.pending = null;
  startBrawlQueue(state, events, actor, remaining);
}

function tvosPendingKind(kind: string): boolean {
  return ['bandidos_choice', 'poker_discard', 'poker_take', 'saved_choice', 'shotgun_discard', 'fanning_target', 'salvo_offer'].includes(kind);
}

function findCardByIdLike(state: GameState, id: string): CardInstance | undefined {
  const card = findCardById(state, id);
  if (card) return card;
  return { id, key: 'bang', suit: 'clubs', rank: '2' };
}

function canRespondWithFuga(player: PlayerState, card: CardInstance): boolean {
  return card.key === 'fuga' && player.alive;
}

function handleRanchChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'ranch_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'ranch_choice') throw new GameError('INVALID_ACTION');
  const ids = action.cardIds ?? [];
  if (ids.length > 0) {
    if (new Set(ids).size !== ids.length) throw new GameError('INVALID_CARDS');
    for (const id of ids) if (!actor.hand.some((card) => card.id === id)) throw new GameError('CARD_NOT_IN_HAND');
    for (const id of ids) discardFromHand(state, events, actor, id, 'ranch');
    drawCards(state, events, actor, ids.length, 'ranch');
  }
  state.pending = null;
  state.turnStep = 'play';
}

function handlePeyoteGuess(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'peyote_guess' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'peyote_guess') throw new GameError('INVALID_ACTION');
  if (action.draw) {
    if (!pending.allowDraw) throw new GameError('INVALID_ACTION');
    state.pending = null;
    beginDrawPhaseFlow(state, events, actor);
    return;
  }
  if (action.color !== 'red' && action.color !== 'black') throw new GameError('INVALID_ACTION');
  const [card] = drawTopRaw(state, events, 1);
  if (!card) {
    state.pending = null;
    finishDrawPhase(state, events, actor);
    return;
  }
  addEvent(events, 'card_revealed', { playerId: actor.userId, card, reason: 'peyote' });
  const suit = effectiveSuit(state, card);
  const isRed = suit === 'hearts' || suit === 'diamonds';
  const correct = (action.color === 'red') === isRed;
  if (correct) {
    actor.hand.push(card);
    addPrivateEvent(events, actor.userId, 'card_drawn', { playerId: actor.userId, card, reason: 'peyote' });
    state.pending = { kind: 'peyote_guess', playerId: actor.userId };
  } else {
    state.discard.push(card);
    state.pending = null;
    finishDrawPhase(state, events, actor);
  }
}

function handleRussianRoulette(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'russian_roulette_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'russian_roulette') throw new GameError('INVALID_ACTION');
  if (action.choice === 'take_damage') {
    if (russianRouletteEligible(actor).length > 0) throw new GameError('INVALID_ACTION');
    state.pending = null;
    state.stack.push({ kind: 'damage', targetId: actor.userId, amount: 2, sourcePlayerId: null, reason: 'russian-roulette' });
    return;
  }
  if (action.choice !== 'play_missed' || !action.cardId) throw new GameError('INVALID_ACTION');
  const idx = actor.hand.findIndex((card) => card.id === action.cardId);
  if (idx < 0) throw new GameError('CARD_NOT_IN_HAND');
  const card = actor.hand[idx]!;
  if (!isMissedLikeCard(actor, card)) throw new GameError('CARD_UNPLAYABLE');
  actor.hand.splice(idx, 1);
  state.discard.push(card);
  addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'missed', reason: 'russian-roulette' });
  checkSuzyLafayette(state, events, actor);
  state.pending = null;
  advanceRussianRoulette(state, events, pending.queue);
}

function handleBloodBrothersChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'blood_brothers_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'blood_brothers') throw new GameError('INVALID_ACTION');
  if (!pending.targets.includes(action.targetId)) throw new GameError('INVALID_TARGET');
  const target = playerById(state, action.targetId);
  if (!target || !target.alive) throw new GameError('INVALID_TARGET');
  actor.hp = Math.max(0, actor.hp - 1);
  addEvent(events, 'life_lost', { playerId: actor.userId, amount: 1, reason: 'blood-brothers' });
  addHeal(state, events, target, 1, 'blood-brothers');
  addEvent(events, 'ability_triggered', { playerId: actor.userId, ability: 'blood-brothers', targetId: target.userId });
  state.pending = null;
}

function handleHardLiquorChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'hard_liquor_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'hard_liquor') throw new GameError('INVALID_ACTION');
  state.pending = null;
  if (action.choice === 'heal') {
    addHeal(state, events, actor, 1, 'hard-liquor');
    state.turnStep = 'play';
    return;
  }
  beginDrawPhaseFlow(state, events, actor);
}

function handleDaltonsDiscard(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'daltons_discard' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'daltons_discard') throw new GameError('INVALID_ACTION');
  const card = actor.inPlay.find((item) => item.id === action.cardId);
  if (!card) throw new GameError('INVALID_TARGET');
  discardFromInPlay(state, events, actor, card, 'the-daltons');
  state.pending = null;
  if (pending.queue.length > 0) {
    state.pending = { kind: 'daltons_discard', playerId: pending.queue[0]!, queue: pending.queue.slice(1) };
  }
}

function handleFugaRespond(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'fuga_respond' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'bang_respond') throw new GameError('INVALID_ACTION');
  if (!action.cardId) throw new GameError('INVALID_CARD_ID');
  const idx = actor.hand.findIndex((card) => card.id === action.cardId);
  if (idx < 0) throw new GameError('CARD_NOT_IN_HAND');
  const card = actor.hand[idx]!;
  if (card.key === 'salvo') {
    actor.hand.splice(idx, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'salvo', reason: 'salvo', targetId: pending.playerId });
    revealSacagawayHand(state, events, actor);
    state.pending = {
      kind: 'saved_choice',
      playerId: actor.userId,
      savedId: card.id,
      targetId: pending.playerId,
      sourcePlayerId: pending.sourcePlayerId,
      sourceCardId: pending.sourceCardId,
      reason: 'bang',
      remainingDamage: Math.max(0, (pending.damageAmount ?? 1) - 1),
    };
    return;
  }
  if (card.key !== 'fuga') throw new GameError('CARD_UNPLAYABLE');
  const sourceKey = pending.sourceCardKey ?? findCardById(state, pending.sourceCardId)?.key ?? '';
  const sourceColor = CARD_DEFINITIONS[sourceKey]?.color;
  if (sourceColor !== 'brown' || sourceKey === 'bang' || sourceKey === 'sventagliata' || sourceKey === 'mira' || sourceKey === 'tomahawk' || sourceKey === 'chay_nguoc') {
    throw new GameError('CARD_UNPLAYABLE');
  }
  actor.hand.splice(idx, 1);
  state.discard.push(card);
  addEvent(events, 'card_played', {
    playerId: actor.userId,
    card,
    as: 'fuga',
    reason: 'fuga',
    targetId: pending.sourcePlayerId,
  });
  revealSacagawayHand(state, events, actor);
  checkSuzyLafayette(state, events, actor);
  triggerMollyStarkOutOfTurn(state, events, actor, 'fuga');
  state.pending = null;
  if (pending.fanning) {
    state.stack.push({ kind: 'fanning_next', playerId: pending.sourcePlayerId, sourceCardId: pending.sourceCardId, firstTargetId: pending.playerId });
  }
}

function handleSalvoPlay(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'salvo_play' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'salvo_offer') throw new GameError('INVALID_ACTION');
  const cardIndex = actor.hand.findIndex((item) => item.id === action.cardId && item.key === 'salvo');
  if (cardIndex < 0) throw new GameError('CARD_NOT_IN_HAND');
  const [card] = actor.hand.splice(cardIndex, 1);
  state.discard.push(card!);
  addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'salvo', reason: 'salvo', targetId: pending.targetId });
  revealSacagawayHand(state, events, actor);
  checkSuzyLafayette(state, events, actor);
  triggerMollyStarkOutOfTurn(state, events, actor, 'salvo');
  state.pending = {
    kind: 'saved_choice',
    playerId: actor.userId,
    savedId: card!.id,
    targetId: pending.targetId,
    sourcePlayerId: pending.sourcePlayerId,
    ...(pending.sourceCardId ? { sourceCardId: pending.sourceCardId } : {}),
    reason: pending.reason,
    remainingDamage: Math.max(0, pending.remainingDamage - 1),
  };
}

function handleSalvoSkip(state: GameState, events: GameEvent[], actor: PlayerState): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'salvo_offer') throw new GameError('INVALID_ACTION');
  if (actor.userId !== pending.playerId) throw new GameError('NOT_YOUR_PENDING');
  if (pending.queue.length > 0) {
    state.pending = { ...pending, playerId: pending.queue[0]!, queue: pending.queue.slice(1) };
    return;
  }
  state.pending = null;
  const target = playerById(state, pending.targetId);
  if (target && target.alive) {
    applyDamage(state, events, target, pending.remainingDamage, pending.sourcePlayerId, pending.sourceCardId, pending.reason, false);
  }
}

function handleSavedChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'saved_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'saved_choice') throw new GameError('INVALID_ACTION');
  const target = playerById(state, pending.targetId);
  state.pending = null;
  if (!target || !target.alive) return;
  if (action.choice === 'hand') {
    for (let i = 0; i < Math.min(2, target.hand.length); i += 1) {
      const index = pickRandomIndex(state, target.hand.length);
      const [card] = target.hand.splice(index, 1);
      if (!card) continue;
      actor.hand.push(card);
      addPrivateEvent(events, actor.userId, 'card_stolen', { fromPlayerId: target.userId, toPlayerId: actor.userId, card, reason: 'salvo' });
    }
    checkSuzyLafayette(state, events, target);
  } else {
    drawCards(state, events, actor, 2, 'salvo');
  }
  if (pending.remainingDamage > 0 && target.alive) {
    applyDamage(state, events, target, pending.remainingDamage, pending.sourcePlayerId, pending.sourceCardId, pending.reason, false);
  }
}

function handleBandidosChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'bandidos_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'bandidos_choice') throw new GameError('INVALID_ACTION');
  if (action.choice === 'lose_life') {
    addEvent(events, 'life_lost', { playerId: actor.userId, amount: 1, reason: 'bandidos' });
    applyDamage(state, events, actor, 1, pending.actorId, undefined, 'bandidos');
  } else {
    const cardIds = action.cardIds ?? [];
    const required = Math.min(2, actor.hand.length);
    if (cardIds.length !== required) throw new GameError('INVALID_CARDS');
    if (new Set(cardIds).size !== cardIds.length) throw new GameError('INVALID_CARDS');
    for (const id of cardIds) if (!actor.hand.some((c) => c.id === id)) throw new GameError('CARD_NOT_IN_HAND');
    for (const id of cardIds) discardFromHand(state, events, actor, id, 'bandidos');
  }
  state.pending = null;
  if (pending.queue.length > 0) {
    state.pending = { ...pending, playerId: pending.queue[0]!, queue: pending.queue.slice(1) };
  }
}

function handleShotgunDiscard(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'shotgun_discard' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'shotgun_discard') throw new GameError('INVALID_ACTION');
  if (!actor.hand.some((c) => c.id === action.cardId)) throw new GameError('CARD_NOT_IN_HAND');
  discardFromHand(state, events, actor, action.cardId, 'shotgun');
  state.pending = pending.nextBang ?? null;
}

function handlePokerDiscard(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'poker_discard' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'poker_discard') throw new GameError('INVALID_ACTION');
  if (!actor.hand.some((c) => c.id === action.cardId)) throw new GameError('CARD_NOT_IN_HAND');
  const cardIndex = actor.hand.findIndex((c) => c.id === action.cardId);
  const [card] = actor.hand.splice(cardIndex, 1);
  pending.discarded.push(card!);
  addEvent(events, 'card_discarded', { playerId: actor.userId, card, reason: 'poker' });
  state.pending = null;
  if (pending.queue.length > 0) {
    state.pending = { ...pending, playerId: pending.queue[0]!, queue: pending.queue.slice(1) };
  } else {
    const hasAce = pending.discarded.some((c) => c.rank === 'A');
    if (!hasAce && pending.discarded.length > 0) {
      state.pending = { kind: 'poker_take', playerId: pending.pokerPlayerId, cards: pending.discarded, available: Math.min(2, pending.discarded.length) };
    }
  }
}

function handlePokerTake(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'poker_take' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'poker_take') throw new GameError('INVALID_ACTION');
  if (!Array.isArray(action.cardIds) || action.cardIds.length > pending.available) throw new GameError('INVALID_CARDS');
  for (const id of action.cardIds) if (!pending.cards.some((c) => c.id === id)) throw new GameError('INVALID_CARD_ID');
  for (const id of action.cardIds) {
    const idx = pending.cards.findIndex((c) => c.id === id);
    if (idx >= 0) {
      const [card] = pending.cards.splice(idx, 1);
      const discardIdx = state.discard.findIndex((c) => c.id === id);
      if (discardIdx >= 0) state.discard.splice(discardIdx, 1);
      actor.hand.push(card!);
      addPrivateEvent(events, actor.userId, 'card_gained', { playerId: actor.userId, card, reason: 'poker' });
    }
  }
  for (const leftover of pending.cards) {
    const i = state.discard.findIndex((c) => c.id === leftover.id);
    if (i < 0) state.discard.push(leftover);
  }
  state.pending = null;
}

function handleFanningTarget(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'fanning_target' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'fanning_target') throw new GameError('INVALID_ACTION');
  if (!pending.targets.includes(action.targetId)) throw new GameError('INVALID_TARGET');
  const target = playerById(state, action.targetId);
  if (!target || !target.alive) throw new GameError('INVALID_TARGET');
  state.pending = null;
  const card = findCardById(state, pending.sourceCardId) ?? { id: pending.sourceCardId, key: 'sventagliata', suit: 'spades', rank: '2' } as CardInstance;
  startBangEffect(state, actor, target, card, { sourceCardKey: 'sventagliata', fanning: { firstTargetId: pending.firstTargetId, sourceCardId: sourceCardIdForState(state, pending.sourceCardId) } });
}

function sourceCardIdForState(_state: GameState, id: string): string {
  return id;
}

function handlePendingAction(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: GameAction,
): void {
  const pending = state.pending;
  if (!pending) throw new GameError('INVALID_ACTION');
  if (pending.playerId !== actor.userId) throw new GameError('NOT_YOUR_PENDING');

  switch (action.type) {
    case 'bang_respond':
      if (pending.kind !== 'bang_respond') throw new GameError('INVALID_ACTION');
      handleBangRespond(state, events, actor, action);
      return;
    case 'lucky_duke_choice':
      handleLuckyChoice(state, events, actor, action);
      return;
    case 'duel_choice':
      if (pending.kind !== 'duel') throw new GameError('INVALID_ACTION');
      handleDuel(state, events, actor, action);
      return;
    case 'indians_choice':
      if (pending.kind !== 'indians_response') throw new GameError('INVALID_ACTION');
      handleIndiansResponse(state, events, actor, action);
      return;
    case 'lethal_respond':
      if (pending.kind !== 'lethal_save') throw new GameError('INVALID_ACTION');
      handleLethalRespond(state, events, actor, action);
      return;
    case 'discard_cards':
      if (pending.kind !== 'discard_excess') throw new GameError('INVALID_ACTION');
      handleDiscardExcess(state, events, actor, action);
      return;
    case 'choose_draw_modifier':
      if (pending.kind !== 'draw_modifier_choice') throw new GameError('INVALID_ACTION');
      handleDrawModifierChoice(state, events, actor, action);
      return;
    case 'kit_choose':
      if (pending.kind !== 'kit_choose') throw new GameError('INVALID_ACTION');
      handleKitChoose(state, events, actor, action);
      return;
    case 'jesse_source':
      if (pending.kind !== 'jesse_source') throw new GameError('INVALID_ACTION');
      handleJesseSource(state, events, actor, action);
      return;
    case 'pedro_source':
      if (pending.kind !== 'pedro_source') throw new GameError('INVALID_ACTION');
      handlePedroSource(state, events, actor, action);
      return;
    case 'general_store_pick':
      if (pending.kind !== 'general_store_pick') throw new GameError('INVALID_ACTION');
      handleGeneralStorePick(state, events, actor, action);
      return;
    case 'brawl_choice':
      if (pending.kind !== 'brawl_choice') throw new GameError('INVALID_ACTION');
      handleBrawlChoice(state, events, actor, action);
      return;
    case 'choose_vera_copy':
      if (pending.kind !== 'vera_custer_copy') throw new GameError('INVALID_ACTION');
      handleVeraCusterCopy(state, events, actor, action);
      return;
    case 'pat_brennan_choice':
      if (pending.kind !== 'pat_brennan_choice') throw new GameError('INVALID_ACTION');
      handlePatBrennanChoice(state, events, actor, action);
      return;
    case 'evelyn_draw_choice':
      handleEvelynDrawChoice(state, events, actor, action as Extract<GameAction, { type: 'evelyn_draw_choice' }>);
      return;
    case 'evelyn_target':
      handleEvelynTarget(state, events, actor, action as Extract<GameAction, { type: 'evelyn_target' }>);
      return;
    case 'lemonade_jim_choice':
      handleLemonadeJimChoice(state, events, actor, action as Extract<GameAction, { type: 'lemonade_jim_choice' }>);
      return;
    case 'youl_grinner_gift':
      handleYoulGrinnerGift(state, events, actor, action as Extract<GameAction, { type: 'youl_grinner_gift' }>);
      return;
    case 'mick_defender_choice':
      handleMickDefenderChoice(state, events, actor, action as Extract<GameAction, { type: 'mick_defender_choice' }>);
      return;
    case 'lee_van_kliff_choice':
      handleLeeVanKliffChoice(state, events, actor, action as Extract<GameAction, { type: 'lee_van_kliff_choice' }>);
      return;
    case 'bandidos_choice':
      handleBandidosChoice(state, events, actor, action as Extract<GameAction, { type: 'bandidos_choice' }>);
      return;
    case 'poker_discard':
      handlePokerDiscard(state, events, actor, action as Extract<GameAction, { type: 'poker_discard' }>);
      return;
    case 'poker_take':
      handlePokerTake(state, events, actor, action as Extract<GameAction, { type: 'poker_take' }>);
      return;
    case 'saved_choice':
      handleSavedChoice(state, events, actor, action as Extract<GameAction, { type: 'saved_choice' }>);
      return;
    case 'shotgun_discard':
      handleShotgunDiscard(state, events, actor, action as Extract<GameAction, { type: 'shotgun_discard' }>);
      return;
    case 'fanning_target':
      handleFanningTarget(state, events, actor, action as Extract<GameAction, { type: 'fanning_target' }>);
      return;
    case 'fuga_respond':
      handleFugaRespond(state, events, actor, action as Extract<GameAction, { type: 'fuga_respond' }>);
      return;
    case 'salvo_play':
      handleSalvoPlay(state, events, actor, action as Extract<GameAction, { type: 'salvo_play' }>);
      return;
    case 'salvo_skip':
      handleSalvoSkip(state, events, actor);
      return;
    case 'daltons_discard':
      handleDaltonsDiscard(state, events, actor, action as Extract<GameAction, { type: 'daltons_discard' }>);
      return;
    case 'blood_brothers_choice':
      handleBloodBrothersChoice(state, events, actor, action as Extract<GameAction, { type: 'blood_brothers_choice' }>);
      return;
    case 'hard_liquor_choice':
      handleHardLiquorChoice(state, events, actor, action as Extract<GameAction, { type: 'hard_liquor_choice' }>);
      return;
    case 'ranch_choice':
      handleRanchChoice(state, events, actor, action as Extract<GameAction, { type: 'ranch_choice' }>);
      return;
    case 'peyote_guess':
      handlePeyoteGuess(state, events, actor, action as Extract<GameAction, { type: 'peyote_guess' }>);
      return;
    case 'russian_roulette_choice':
      handleRussianRoulette(state, events, actor, action as Extract<GameAction, { type: 'russian_roulette_choice' }>);
      return;
    default:
      throw new GameError('INVALID_ACTION');
  }
}

function hasDuplicateInPlay(target: PlayerState, key: string): boolean {
  return target.inPlay.some((c) => c.key === key);
}

function isGreenCardUsable(state: GameState, card: CardInstance): boolean {
  return card.placedTurnId !== undefined && state.turnId > card.placedTurnId;
}

function startBangEffect(
  state: GameState,
  actor: PlayerState,
  target: PlayerState,
  card: CardInstance,
  options: { sourceCardKey?: string; damageAmount?: number; fanning?: { firstTargetId: string; sourceCardId: string } } = {},
): void {
  if (isApacheKidImmuneToCard(actor, target, card)) return;
  const bangPending: BangRespondPending = {
    kind: 'bang_respond',
    playerId: target.userId,
    sourcePlayerId: actor.userId,
    sourceCardId: card.id,
    sourceCardKey: options.sourceCardKey ?? card.key,
    ...(options.damageAmount ? { damageAmount: options.damageAmount } : {}),
    ...(options.fanning ? { fanning: options.fanning } : {}),
    requiresMisses: card.key === 'bang' && hasCharacter(actor, 'slab-the-killer') ? 2 : 1,
    missesSoFar: 0,
    barrelsUsed: [],
  };
  if (isInPlayEffectActive(state, actor) && actor.inPlay.some((c) => c.key === 'shotgun') && target.hand.length > 0) {
    state.pending = {
      kind: 'shotgun_discard',
      playerId: target.userId,
      sourcePlayerId: actor.userId,
      sourceCardId: card.id,
      nextBang: bangPending,
    };
    return;
  }
  state.pending = bangPending;
}

function discardRandomHandCard(
  state: GameState,
  events: GameEvent[],
  target: PlayerState,
  reason: string,
): CardInstance | null {
  if (target.hand.length === 0) return null;
  const index = pickRandomIndex(state, target.hand.length);
  const [card] = target.hand.splice(index, 1);
  if (!card) return null;
  state.discard.push(card);
  addEvent(events, 'card_discarded', { playerId: target.userId, card, reason });
  checkSuzyLafayette(state, events, target);
  return card;
}

function takeInPlayCardToHand(
  state: GameState,
  events: GameEvent[],
  from: PlayerState,
  to: PlayerState,
  cardId: string,
  reason: string,
): CardInstance {
  const index = from.inPlay.findIndex((c) => c.id === cardId);
  if (index < 0) throw new GameError('INVALID_TARGET');
  const [taken] = from.inPlay.splice(index, 1);
  if (!taken) throw new GameError('INVALID_TARGET');
  delete taken.placedTurnId;
  ejectGhostIfRemoved(state, events, from, taken);
  to.hand.push(taken);
  addPrivateEvent(events, to.userId, 'card_drawn', {
    playerId: to.userId,
    card: taken,
    reason,
  });
  addEvent(events, 'card_stolen', {
    fromPlayerId: from.userId,
    toPlayerId: to.userId,
    card: taken,
    hidden: false,
    reason,
  });
  return taken;
}

function startBrawlQueue(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  queue: string[],
): void {
  state.pending = null;
  while (queue.length > 0) {
    const targetId = queue.shift()!;
    const target = playerById(state, targetId);
    if (!target || !target.alive) continue;
    if (target.hand.length === 0 && target.inPlay.length === 0) continue;
    if (target.inPlay.length === 0) {
      state.pending = null;
      if (tryHenryBlock(state, events, target, actor, { type: 'discard_hand', actorId: actor.userId, targetId: target.userId, reason: 'brawl', brawlRemaining: [...queue] })) return;
      if (mickDefenderPrompt(state, events, target, actor.userId, 'brawl', 'brawl', { type: 'brawl', targetMode: 'hand', remaining: [...queue] })) return;
      discardRandomHandCard(state, events, target, 'brawl');
      continue;
    }
    state.pending = {
      kind: 'brawl_choice',
      playerId: actor.userId,
      targetId: target.userId,
      remaining: queue,
    };
    return;
  }
}

function handleUseGreenCard(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  card: CardInstance,
  action: Extract<GameAction, { type: 'play_card' }>,
): void {
  if (!GREEN_ACTIVE_KEYS.has(card.key) || !isGreenCardUsable(state, card) || !isInPlayEffectActive(state, actor)) {
    throw new GameError('CARD_UNPLAYABLE');
  }
  const index = actor.inPlay.findIndex((c) => c.id === card.id);
  if (index < 0) throw new GameError('CARD_UNPLAYABLE');
  actor.inPlay.splice(index, 1);
  delete card.placedTurnId;
  state.discard.push(card);
  const target = action.targetId ? playerById(state, action.targetId) : undefined;
  const requireOtherTarget = (): PlayerState => {
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    return target;
  };
  addEvent(events, 'card_played', {
    playerId: actor.userId,
    card,
    fromInPlay: true,
    ...(action.targetId ? { targetId: action.targetId } : {}),
  });
  switch (card.key) {
    case 'canteen':
      addHeal(state, events, actor, 1, 'canteen');
      return;
    case 'pony_express':
      drawCards(state, events, actor, 3, 'pony_express');
      return;
    case 'can_can': {
      if (!target || !target.alive) throw new GameError('INVALID_TARGET');
      if (isApacheKidImmuneToCard(actor, target, card)) return;
      const targetMode = action.targetMode ?? 'hand';
      if (targetMode === 'hand') {
        if (target.hand.length === 0) throw new GameError('INVALID_TARGET');
        if (tryHenryBlock(state, events, target, actor, { type: 'discard_hand', actorId: actor.userId, targetId: target.userId, reason: 'can_can' })) return;
        if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'can_can', { type: 'can_can', targetMode: 'hand' })) return;
        discardRandomHandCard(state, events, target, 'can_can');
        return;
      }
      if (targetMode === 'inPlay') {
        if (!action.targetCardId) throw new GameError('INVALID_TARGET');
        const chosen = target.inPlay.find((c) => c.id === action.targetCardId);
        if (!chosen) throw new GameError('INVALID_TARGET');
        if (tryHenryBlock(state, events, target, actor, { type: 'discard_inplay', actorId: actor.userId, targetId: target.userId, cardId: chosen.id, reason: 'can_can' })) return;
        if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'can_can', { type: 'can_can', targetMode: 'inPlay', targetCardId: chosen.id })) return;
        discardFromInPlay(state, events, target, chosen, 'can_can');
        return;
      }
      throw new GameError('INVALID_ACTION');
    }
    case 'conestoga': {
      if (!target || !target.alive) throw new GameError('INVALID_TARGET');
      if (isApacheKidImmuneToCard(actor, target, card)) return;
      const targetMode = action.targetMode ?? 'hand';
      if (targetMode === 'hand') {
        if (target.hand.length === 0) throw new GameError('INVALID_TARGET');
        if (tryHenryBlock(state, events, target, actor, { type: 'steal_hand', actorId: actor.userId, targetId: target.userId, reason: 'conestoga' })) return;
        if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'conestoga', { type: 'conestoga', targetMode: 'hand' })) return;
        transferStolenHandCard(state, events, target, actor, 'conestoga', false);
        return;
      }
      if (targetMode === 'inPlay') {
        if (!action.targetCardId) throw new GameError('INVALID_TARGET');
        if (!target.inPlay.some((c) => c.id === action.targetCardId)) throw new GameError('INVALID_TARGET');
        if (tryHenryBlock(state, events, target, actor, { type: 'take_inplay', actorId: actor.userId, targetId: target.userId, cardId: action.targetCardId, reason: 'conestoga' })) return;
        if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'conestoga', { type: 'conestoga', targetMode: 'inPlay', targetCardId: action.targetCardId })) return;
        takeInPlayCardToHand(state, events, target, actor, action.targetCardId, 'conestoga');
        return;
      }
      throw new GameError('INVALID_ACTION');
    }
    case 'knife': {
      const t = requireOtherTarget();
      if (distanceBetween(state, actor.seat, t.seat) > 1) throw new GameError('OUT_OF_RANGE');
      startBangEffect(state, actor, t, card);
      return;
    }
    case 'derringer': {
      const t = requireOtherTarget();
      if (distanceBetween(state, actor.seat, t.seat) > 1) throw new GameError('OUT_OF_RANGE');
      startBangEffect(state, actor, t, card);
      drawCards(state, events, actor, 1, 'derringer');
      return;
    }
    case 'pepperbox': {
      const t = requireOtherTarget();
      if (distanceBetween(state, actor.seat, t.seat) > weaponRange(state, actor)) {
        throw new GameError('OUT_OF_RANGE');
      }
      startBangEffect(state, actor, t, card);
      return;
    }
    case 'buffalo_rifle': {
      const t = requireOtherTarget();
      startBangEffect(state, actor, t, card);
      return;
    }
    case 'howitzer':
      state.stack.push({
        kind: 'gatling',
        sourcePlayerId: actor.userId,
        sourceCardId: card.id,
        queue: clockwiseAliveIds(state, actor.seat, true),
        index: 0,
      });
      return;
    default:
      throw new GameError('CARD_UNPLAYABLE');
  }
}

function payExtraCardCost(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  card: CardInstance,
  action: Extract<GameAction, { type: 'play_card' }>,
): void {
  const extraId = action.discardCardId;
  if (!extraId || extraId === card.id) throw new GameError('INVALID_CARDS');
  const handIndex = actor.hand.findIndex((c) => c.id === card.id);
  if (handIndex < 0) throw new GameError('CARD_NOT_IN_HAND');
  if (!actor.hand.some((c) => c.id === extraId)) throw new GameError('CARD_NOT_IN_HAND');
  actor.hand.splice(handIndex, 1);
  state.discard.push(card);
  addEvent(events, 'card_played', {
    playerId: actor.userId,
    card,
    costCardId: extraId,
  });
  discardFromHand(state, events, actor, extraId, 'cost');
  checkSuzyLafayette(state, events, actor);
}

function handlePlayCard(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'play_card' }>,
  modeConfig: (typeof MODE_CONFIGS)[keyof typeof MODE_CONFIGS],
): void {
  const handIndex = actor.hand.findIndex((c) => c.id === action.cardId);
  const inPlayIndex = actor.inPlay.findIndex((c) => c.id === action.cardId);
  let card: CardInstance;
  let fromInPlay = false;
  if (handIndex >= 0) {
    card = actor.hand[handIndex]!;
  } else if (inPlayIndex >= 0) {
    card = actor.inPlay[inPlayIndex]!;
    fromInPlay = true;
  } else {
    throw new GameError('CARD_NOT_IN_HAND');
  }
  const def = CARD_DEFINITIONS[card.key];
  if (!def) throw new GameError('CARD_UNPLAYABLE');
  if (state.lawOfTheWestCardId === card.id) state.lawOfTheWestCardId = null;
  if (!fromInPlay) actor.cardsPlayedThisTurn += 1;
  const target = action.targetId ? playerById(state, action.targetId) : undefined;
  if (action.asBang) {
    if (!eventActive(state, 'showdown') || fromInPlay || eventActive(state, 'the-sermon')) {
      throw new GameError('CARD_UNPLAYABLE');
    }
    if (!target || !target.alive || target.userId === actor.userId) throw new GameError('INVALID_TARGET');
    if (distanceBetween(state, actor.seat, target.seat) > weaponRange(state, actor)) throw new GameError('OUT_OF_RANGE');
    if (!isUnlimitedBang(state, actor) && actor.bangUsedThisTurn >= bangLimitForState(state)) throw new GameError('BANG_LIMIT');
    if (eventActive(state, 'sacagaway')) {
      addEvent(events, 'hand_revealed', { playerId: actor.userId, cards: actor.hand.filter((c) => c.id !== card.id) });
    }
    actor.bangUsedThisTurn += 1;
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'bang', targetId: target.userId, reason: 'showdown' });
    checkSuzyLafayette(state, events, actor);
    startBangEffect(state, actor, target, card, { sourceCardKey: 'bang' });
    return;
  }
  if (eventActive(state, 'the-judge') && (def.color === 'green' || def.equippable || card.key === 'fantasma')) {
    throw new GameError('CARD_UNPLAYABLE');
  }
  if (eventActive(state, 'the-reverend') && (card.key === 'beer' || card.key === 'ultimo_giro')) {
    throw new GameError('CARD_UNPLAYABLE');
  }
  if (eventActive(state, 'the-sermon') && (card.key === 'bang' || card.key === 'sventagliata' || card.key === 'tomahawk' || card.key === 'mira' || (card.key === 'missed' && isCalamityJanet(actor)))) {
    throw new GameError('CARD_UNPLAYABLE');
  }
  const lematBang = !fromInPlay && action.useLeMat === true && hasLeMat(state, actor) && Boolean(action.targetId);
  if (eventActive(state, 'the-sermon') && lematBang) throw new GameError('CARD_UNPLAYABLE');
  if (eventActive(state, 'sacagaway')) {
    addEvent(events, 'hand_revealed', { playerId: actor.userId, cards: actor.hand.filter((c) => c.id !== card.id) });
  }
  if (lematBang) {
    if (!target || !target.alive || target.userId === actor.userId) throw new GameError('INVALID_TARGET');
    if (distanceBetween(state, actor.seat, target.seat) > weaponRange(state, actor)) throw new GameError('OUT_OF_RANGE');
    if (!isUnlimitedBang(state, actor) && actor.bangUsedThisTurn >= bangLimitForState(state)) throw new GameError('BANG_LIMIT');
    actor.bangUsedThisTurn += 1;
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'bang', reason: 'lemat', targetId: target.userId });
    checkSuzyLafayette(state, events, actor);
    startBangEffect(state, actor, target, card, { sourceCardKey: 'bang', damageAmount: 1 });
    return;
  }
  if (
    def.color === 'brown' &&
    card.key !== 'missed' &&
    card.key !== 'dodge' &&
    hasCharacter(actor, 'lee-van-kliff')
  ) {
    state.stack.push({
      kind: 'lee_van_kliff_prompt',
      playerId: actor.userId,
      cardId: card.id,
      cardKey: card.key,
      targetId: action.targetId,
      targetMode: action.targetMode,
      targetCardId: action.targetCardId,
    });
  }

  if (fromInPlay) {
    handleUseGreenCard(state, events, actor, card, action);
    return;
  }

  if (def.color === 'green') {
    if (!GREEN_ALL_KEYS.has(card.key)) throw new GameError('CARD_UNPLAYABLE');
    if (action.targetId) throw new GameError('INVALID_TARGET');
    if (hasDuplicateInPlay(actor, card.key)) throw new GameError('DUPLICATE_CARD_IN_PLAY');
    actor.hand.splice(handIndex, 1);
    card.placedTurnId = state.turnId;
    actor.inPlay.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'green' });
    checkSuzyLafayette(state, events, actor);
    return;
  }

  if (def.equippable) {
    if (card.key === 'ran_duoi_chuong' || card.key === 'taglia') {
      if (!target || !target.alive) throw new GameError('INVALID_TARGET');
      if (hasDuplicateInPlay(target, card.key)) throw new GameError('DUPLICATE_CARD_IN_PLAY');
      actor.hand.splice(handIndex, 1);
      target.inPlay.push(card);
      addEvent(events, 'card_played', { playerId: actor.userId, card, targetId: target.userId });
      checkSuzyLafayette(state, events, actor);
      return;
    }
    if (card.key === 'jail') {
      if (!isJailUnlocked(state)) throw new GameError('CARD_UNPLAYABLE');
      if (!target || !target.alive) throw new GameError('INVALID_TARGET');
      if (modeConfig.hasRoles && target.role === 'sheriff') {
        throw new GameError('CARD_UNPLAYABLE');
      }
      if (hasDuplicateInPlay(target, 'jail')) throw new GameError('DUPLICATE_CARD_IN_PLAY');
      actor.hand.splice(handIndex, 1);
      target.inPlay.push(card);
      addEvent(events, 'card_played', {
        playerId: actor.userId,
        card,
        targetId: target.userId,
      });
      checkSuzyLafayette(state, events, actor);
      return;
    }

    if (action.targetId && action.targetId !== actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    const slot = blueSlotForCard(card.key);
    if (slot !== null) {
      const replaced = actor.inPlay.filter((c) => blueSlotForCard(c.key) === slot);
      for (const old of replaced) {
        discardFromInPlay(state, events, actor, old, 'replaced_blue_slot');
      }
    } else if (hasDuplicateInPlay(actor, card.key)) {
      throw new GameError('DUPLICATE_CARD_IN_PLAY');
    }
    actor.hand.splice(handIndex, 1);
    actor.inPlay.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card });
    checkSuzyLafayette(state, events, actor);
    return;
  }

  if (card.key === 'bang' || (card.key === 'missed' && isCalamityJanet(actor))) {
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    if (distanceBetween(state, actor.seat, target.seat) > weaponRange(state, actor)) {
      throw new GameError('OUT_OF_RANGE');
    }
    if (!isUnlimitedBang(state, actor)) {
      if (actor.bangUsedThisTurn >= bangLimitForState(state)) throw new GameError('BANG_LIMIT');
    }
    actor.bangUsedThisTurn += 1;
    let aimExtra: CardInstance | undefined;
    if (action.discardCardId) {
      const aimIdx = actor.hand.findIndex((c) => c.id === action.discardCardId && c.key === 'mira');
      if (aimIdx < 0) throw new GameError('INVALID_CARDS');
      aimExtra = actor.hand[aimIdx]!;
    }
    actor.hand = actor.hand.filter((c) => c.id !== card.id && c.id !== aimExtra?.id);
    state.discard.push(card);
    if (aimExtra) state.discard.push(aimExtra);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'bang',
      targetId: target.userId,
      ...(aimExtra ? { aimCardId: aimExtra.id } : {}),
    });
    checkSuzyLafayette(state, events, actor);
    if (card.key === 'bang' && hasCharacter(actor, 'colorado-bill') && !aimExtra) {
      const [drawn] = drawCards(state, events, actor, 1, 'colorado-bill');
      if (drawn) {
        addPrivateEvent(events, actor.userId, 'card_revealed', {
          playerId: actor.userId,
          card: drawn,
          reason: 'colorado-bill',
        });
      }
      if (drawn && effectiveSuit(state, drawn) === 'spades') {
        addEvent(events, 'ability_triggered', {
          playerId: actor.userId,
          ability: 'colorado-bill',
          reason: 'spade',
        });
        if (!isApacheKidImmuneToCard(actor, target, card)) {
          state.stack.push({
            kind: 'damage',
            targetId: target.userId,
            amount: 1,
            sourcePlayerId: actor.userId,
            sourceCardId: card.id,
            reason: 'bang',
          });
        }
        return;
      }
    }
    if (action.sniper) {
      if (!eventActive(state, 'sniper') || !isBangLikeCard(actor, card)) throw new GameError('CARD_UNPLAYABLE');
      const extraIndex = actor.hand.findIndex((c) => c.id !== card.id && c.id !== aimExtra?.id && isBangLikeCard(actor, c));
      if (extraIndex < 0) throw new GameError('CARD_UNPLAYABLE');
      const [extra] = actor.hand.splice(extraIndex, 1);
      if (extra) {
        state.discard.push(extra);
        addEvent(events, 'card_played', { playerId: actor.userId, card: extra, as: 'bang', reason: 'sniper' });
      }
      startBangEffect(state, actor, target, card, { sourceCardKey: 'bang' });
      if (state.pending?.kind === 'bang_respond') state.pending.requiresMisses = 2;
      else if (state.pending?.kind === 'shotgun_discard' && state.pending.nextBang) state.pending.nextBang.requiresMisses = 2;
      return;
    }
    startBangEffect(state, actor, target, card, aimExtra ? { damageAmount: 2, sourceCardKey: 'mira' } : {});
    return;
  }

  if (card.key === 'fantasma') {
    if (!target || target.alive || target.leftTable) throw new GameError('INVALID_TARGET');
    actor.hand.splice(handIndex, 1);
    target.alive = true;
    target.ghost = true;
    target.hp = 0;
    target.maxHp = 0;
    target.inPlay.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, targetId: target.userId });
    addEvent(events, 'ghost_entered', { playerId: target.userId });
    checkSuzyLafayette(state, events, actor);
    return;
  }

  if (card.key === 'missed') {
    throw new GameError('CARD_UNPLAYABLE');
  }

  if (card.key === 'beer' || card.key === 'ultimo_giro') {
    if (card.key === 'ultimo_giro' && alivePlayers(state).length !== 2) throw new GameError('CARD_UNPLAYABLE');
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'beer' });
    if (beerHealAllowed(state) || card.key === 'ultimo_giro') {
      addHeal(state, events, actor, beerHealAmount(actor), card.key);
    }
    checkSuzyLafayette(state, events, actor);
    triggerLemonadeJim(state, events, actor.userId);
    return;
  }

  if (card.key === 'bandidos' || card.key === 'poker' || card.key === 'tornado') {
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card });
    checkSuzyLafayette(state, events, actor);
    if (card.key === 'bandidos') {
      const queue = clockwiseAliveIds(state, actor.seat, true);
      if (queue.length > 0) state.pending = { kind: 'bandidos_choice', playerId: queue[0]!, actorId: actor.userId, queue: queue.slice(1) };
      return;
    }
    if (card.key === 'poker') {
      const queue = clockwiseAliveIds(state, actor.seat, true);
      if (queue.length > 0) state.pending = { kind: 'poker_discard', playerId: queue[0]!, pokerPlayerId: actor.userId, queue: queue.slice(1), discarded: [] };
      return;
    }
    for (const player of alivePlayers(state)) {
      if (player.hand.length > 0) discardRandomHandCard(state, events, player, 'tornado');
    }
    for (const player of alivePlayers(state)) drawCards(state, events, player, 2, 'tornado');
    return;
  }

  if (card.key === 'sventagliata') {
    if (!target || !target.alive || target.userId === actor.userId) throw new GameError('INVALID_TARGET');
    if (distanceBetween(state, actor.seat, target.seat) > weaponRange(state, actor)) throw new GameError('OUT_OF_RANGE');
    if (!isUnlimitedBang(state, actor) && actor.bangUsedThisTurn >= bangLimitForState(state)) throw new GameError('BANG_LIMIT');
    actor.bangUsedThisTurn += 1;
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'bang', targetId: target.userId });
    checkSuzyLafayette(state, events, actor);
    startBangEffect(state, actor, target, card, { sourceCardKey: 'sventagliata', fanning: { firstTargetId: target.userId, sourceCardId: card.id } });
    return;
  }

  if (card.key === 'tomahawk') {
    if (!target || !target.alive || target.userId === actor.userId) throw new GameError('INVALID_TARGET');
    if (distanceBetween(state, actor.seat, target.seat) > 2) throw new GameError('OUT_OF_RANGE');
    if (!isUnlimitedBang(state, actor) && actor.bangUsedThisTurn >= bangLimitForState(state)) throw new GameError('BANG_LIMIT');
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card, as: 'bang', targetId: target.userId });
    checkSuzyLafayette(state, events, actor);
    startBangEffect(state, actor, target, card, { sourceCardKey: 'tomahawk' });
    return;
  }

  if (card.key === 'mira') {
    if (!target || !target.alive || target.userId === actor.userId) throw new GameError('INVALID_TARGET');
    const aimCardId = action.discardCardId;
    if (!aimCardId || aimCardId === card.id) throw new GameError('INVALID_CARDS');
    const bangIdx = actor.hand.findIndex((c) => c.id === aimCardId);
    if (bangIdx < 0) throw new GameError('CARD_NOT_IN_HAND');
    const bangCard = actor.hand[bangIdx]!;
    if (!isBangLikeCard(actor, bangCard)) throw new GameError('CARD_UNPLAYABLE');
    if (distanceBetween(state, actor.seat, target.seat) > weaponRange(state, actor)) throw new GameError('OUT_OF_RANGE');
    if (!isUnlimitedBang(state, actor) && actor.bangUsedThisTurn >= bangLimitForState(state)) throw new GameError('BANG_LIMIT');
    actor.bangUsedThisTurn += 1;
    actor.hand = actor.hand.filter((c) => c.id !== card.id && c.id !== aimCardId);
    state.discard.push(card, bangCard);
    addEvent(events, 'card_played', { playerId: actor.userId, card: bangCard, as: 'bang', targetId: target.userId, aimCardId: card.id });
    checkSuzyLafayette(state, events, actor);
    startBangEffect(state, actor, target, bangCard, { sourceCardKey: 'mira', damageAmount: 2 });
    return;
  }

  if (card.key === 'saloon') {
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card });
    for (const player of alivePlayers(state)) {
      addHeal(state, events, player, 1, 'saloon');
    }
    checkSuzyLafayette(state, events, actor);
    return;
  }

  if (card.key === 'stagecoach' || card.key === 'wells_fargo') {
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card });
    checkSuzyLafayette(state, events, actor);
    revealWwsCard(state, events, actor);
    drawCards(state, events, actor, card.key === 'stagecoach' ? 2 : 3, card.key);
    return;
  }

  if (card.key === 'general_store') {
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card });
    const n = alivePlayers(state).length;
    const revealed = drawTopRaw(state, events, n);
    addPrivateEvent(events, actor.userId, 'cards_revealed', { reason: 'general_store', cards: revealed });
    checkSuzyLafayette(state, events, actor);
    if (revealed.length === 0) return;
    const queue = clockwiseAliveIds(state, actor.seat, false);
    const firstPlayerId = queue.shift() ?? actor.userId;
    state.pending = {
      kind: 'general_store_pick',
      playerId: firstPlayerId,
      cards: revealed,
      queue,
    };
    return;
  }

  if (card.key === 'panic') {
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    if (distanceBetween(state, actor.seat, target.seat) > 1) {
      throw new GameError('OUT_OF_RANGE');
    }
    if (isApacheKidImmuneToCard(actor, target, card)) {
      actor.hand.splice(handIndex, 1);
      state.discard.push(card);
      addEvent(events, 'card_played', {
        playerId: actor.userId,
        card,
        targetId: target.userId,
      });
      checkSuzyLafayette(state, events, actor);
      return;
    }
    const targetMode = action.targetMode ?? 'hand';
    if (targetMode === 'hand') {
      if (target.hand.length === 0) throw new GameError('INVALID_TARGET');
      actor.hand.splice(handIndex, 1);
      state.discard.push(card);
      addEvent(events, 'card_played', {
        playerId: actor.userId,
        card,
        targetId: target.userId,
        targetMode: 'hand',
      });
      checkSuzyLafayette(state, events, actor);
      if (tryHenryBlock(state, events, target, actor, { type: 'steal_hand', actorId: actor.userId, targetId: target.userId, reason: 'panic' })) return;
      if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'panic', { type: 'panic', targetMode: 'hand' })) return;
      transferStolenHandCard(state, events, target, actor, 'panic', false);
      return;
    }
    if (targetMode === 'inPlay') {
      if (!action.targetCardId) throw new GameError('INVALID_TARGET');
      const targetCardIndex = target.inPlay.findIndex((c) => c.id === action.targetCardId);
      if (targetCardIndex < 0) throw new GameError('INVALID_TARGET');
      actor.hand.splice(handIndex, 1);
      state.discard.push(card);
      addEvent(events, 'card_played', {
        playerId: actor.userId,
        card,
        targetId: target.userId,
        targetMode: 'inPlay',
        targetCardId: action.targetCardId,
      });
      checkSuzyLafayette(state, events, actor);
      if (tryHenryBlock(state, events, target, actor, { type: 'take_inplay', actorId: actor.userId, targetId: target.userId, cardId: action.targetCardId, reason: 'panic' })) return;
      if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'panic', { type: 'panic', targetMode: 'inPlay', targetCardId: action.targetCardId })) return;
      const [stolenCard] = target.inPlay.splice(targetCardIndex, 1);
      if (!stolenCard) throw new GameError('INVALID_TARGET');
      delete stolenCard.placedTurnId;
      ejectGhostIfRemoved(state, events, target, stolenCard);
      actor.hand.push(stolenCard);
      addEvent(events, 'card_stolen', {
        fromPlayerId: target.userId,
        toPlayerId: actor.userId,
        card: stolenCard,
        hidden: false,
        reason: 'panic',
      });
      return;
    }
    throw new GameError('INVALID_ACTION');
  }

  if (card.key === 'cat_balou') {
    if (!target || !target.alive) throw new GameError('INVALID_TARGET');
    if (isApacheKidImmuneToCard(actor, target, card)) {
      actor.hand.splice(handIndex, 1);
      state.discard.push(card);
      addEvent(events, 'card_played', {
        playerId: actor.userId,
        card,
        targetId: target.userId,
      });
      checkSuzyLafayette(state, events, actor);
      return;
    }
    const targetMode = action.targetMode ?? 'hand';
    if (targetMode === 'hand') {
      if (target.hand.length === 0) throw new GameError('INVALID_TARGET');
      actor.hand.splice(handIndex, 1);
      state.discard.push(card);
      addEvent(events, 'card_played', {
        playerId: actor.userId,
        card,
        targetId: target.userId,
        targetMode: 'hand',
      });
      checkSuzyLafayette(state, events, actor);
      if (tryHenryBlock(state, events, target, actor, { type: 'discard_hand', actorId: actor.userId, targetId: target.userId, reason: 'cat_balou' })) return;
      if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'cat_balou', { type: 'cat_balou', targetMode: 'hand' })) return;
      const randomIndex = pickRandomIndex(state, target.hand.length);
      const [discarded] = target.hand.splice(randomIndex, 1);
      state.discard.push(discarded!);
      addEvent(events, 'card_discarded', {
        playerId: target.userId,
        card: discarded,
        reason: 'cat_balou',
      });
      checkSuzyLafayette(state, events, target);
      return;
    }
    if (targetMode === 'inPlay') {
      if (!action.targetCardId) throw new GameError('INVALID_TARGET');
      const targetCardIndex = target.inPlay.findIndex((c) => c.id === action.targetCardId);
      if (targetCardIndex < 0) throw new GameError('INVALID_TARGET');
      actor.hand.splice(handIndex, 1);
      state.discard.push(card);
      addEvent(events, 'card_played', {
        playerId: actor.userId,
        card,
        targetId: target.userId,
        targetMode: 'inPlay',
        targetCardId: action.targetCardId,
      });
      checkSuzyLafayette(state, events, actor);
      if (tryHenryBlock(state, events, target, actor, { type: 'discard_inplay', actorId: actor.userId, targetId: target.userId, cardId: action.targetCardId, reason: 'cat_balou' })) return;
      if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'cat_balou', { type: 'cat_balou', targetMode: 'inPlay', targetCardId: action.targetCardId })) return;
      const [discarded] = target.inPlay.splice(targetCardIndex, 1);
      if (!discarded) throw new GameError('INVALID_TARGET');
      delete discarded.placedTurnId;
      ejectGhostIfRemoved(state, events, target, discarded);
      state.discard.push(discarded);
      addEvent(events, 'card_discarded', {
        playerId: target.userId,
        card: discarded,
        reason: 'cat_balou',
      });
      return;
    }
    throw new GameError('INVALID_ACTION');
  }

  if (card.key === 'duel') {
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      targetId: target.userId,
    });
    if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'duel', { type: 'duel' })) return;
    state.pending = {
      kind: 'duel',
      playerId: target.userId,
      otherPlayerId: actor.userId,
      sourceCardId: card.id,
    };
    return;
  }

  if (card.key === 'indians') {
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card });
    checkSuzyLafayette(state, events, actor);
    state.stack.push({
      kind: 'indians',
      sourcePlayerId: actor.userId,
      sourceCardId: card.id,
      queue: clockwiseAliveIds(state, actor.seat, true),
      index: 0,
    });
    return;
  }

  if (card.key === 'gatling') {
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', { playerId: actor.userId, card });
    checkSuzyLafayette(state, events, actor);
    state.stack.push({
      kind: 'gatling',
      sourcePlayerId: actor.userId,
      sourceCardId: card.id,
      queue: clockwiseAliveIds(state, actor.seat, true),
      index: 0,
    });
    return;
  }

  if (card.key === 'punch') {
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    if (distanceBetween(state, actor.seat, target.seat) > 1) {
      throw new GameError('OUT_OF_RANGE');
    }
    actor.hand.splice(handIndex, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'bang',
      targetId: target.userId,
    });
    checkSuzyLafayette(state, events, actor);
    startBangEffect(state, actor, target, card);
    return;
  }

  if (COST_CARD_KEYS.has(card.key)) {
    if (card.key === 'brawl') {
      payExtraCardCost(state, events, actor, card, action);
      const targets = clockwiseAliveIds(state, actor.seat, true).filter((targetId) => {
        const target = playerById(state, targetId);
        return Boolean(target && !isApacheKidImmuneToCard(actor, target, card));
      });
      startBrawlQueue(state, events, actor, targets);
      return;
    }
    if (card.key === 'tequila') {
      if (!target || !target.alive) throw new GameError('INVALID_TARGET');
      const immune = isApacheKidImmuneToCard(actor, target, card);
      payExtraCardCost(state, events, actor, card, action);
      if (!immune) addHeal(state, events, target, 1, 'tequila');
      return;
    }
    if (card.key === 'whisky') {
      payExtraCardCost(state, events, actor, card, action);
      addHeal(state, events, actor, 2, 'whisky');
      return;
    }
    if (card.key === 'rag_time') {
      if (!target || !target.alive) throw new GameError('INVALID_TARGET');
      if (isApacheKidImmuneToCard(actor, target, card)) {
        payExtraCardCost(state, events, actor, card, action);
        return;
      }
      const targetMode = action.targetMode ?? 'hand';
      if (targetMode === 'hand') {
        if (target.hand.length === 0) throw new GameError('INVALID_TARGET');
      } else if (targetMode === 'inPlay') {
        if (!action.targetCardId || !target.inPlay.some((c) => c.id === action.targetCardId)) {
          throw new GameError('INVALID_TARGET');
        }
      } else {
        throw new GameError('INVALID_ACTION');
      }
      payExtraCardCost(state, events, actor, card, action);
      if (targetMode === 'hand') {
        if (tryHenryBlock(state, events, target, actor, { type: 'steal_hand', actorId: actor.userId, targetId: target.userId, reason: 'rag_time' })) return;
        if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'rag_time', { type: 'rag_time', targetMode: 'hand' })) return;
        transferStolenHandCard(state, events, target, actor, 'rag_time', false);
      } else {
        if (tryHenryBlock(state, events, target, actor, { type: 'take_inplay', actorId: actor.userId, targetId: target.userId, cardId: action.targetCardId!, reason: 'rag_time' })) return;
        if (mickDefenderPrompt(state, events, target, actor.userId, card.id, 'rag_time', { type: 'rag_time', targetMode: 'inPlay', targetCardId: action.targetCardId! })) return;
        takeInPlayCardToHand(state, events, target, actor, action.targetCardId!, 'rag_time');
      }
      return;
    }
    if (card.key === 'springfield') {
      if (!target || !target.alive || target.userId === actor.userId) {
        throw new GameError('INVALID_TARGET');
      }
      payExtraCardCost(state, events, actor, card, action);
      startBangEffect(state, actor, target, card);
      return;
    }
  }

  throw new GameError('CARD_UNPLAYABLE');
}

function handleSidHealPlay(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'sid_heal' }>,
): void {
  if (!hasCharacter(actor, 'sid-ketchum')) throw new GameError('CANNOT_SID_HEAL');
  if (actor.hp <= 0 || actor.hp >= actor.maxHp) throw new GameError('CANNOT_SID_HEAL');
  if (
    !Array.isArray(action.cardIds) ||
    action.cardIds.length !== 2 ||
    new Set(action.cardIds).size !== 2
  ) {
    throw new GameError('CANNOT_SID_HEAL');
  }
  for (const cardId of action.cardIds) {
    if (!actor.hand.some((c) => c.id === cardId)) throw new GameError('CARD_NOT_IN_HAND');
  }
  for (const cardId of action.cardIds) {
    discardFromHand(state, events, actor, cardId, 'sid_heal');
  }
  actor.hp += 1;
  addEvent(events, 'heal', {
    playerId: actor.userId,
    amount: 1,
    hpAfter: actor.hp,
    reason: 'sid_heal',
  });
  checkSuzyLafayette(state, events, actor);
}

function handleCharacterAbility(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'character_ability' }>,
): void {
  if (action.ability === 'chuck-wengam') {
    if (!hasCharacter(actor, 'chuck-wengam')) throw new GameError('INVALID_ACTION');
    if (actor.hp <= 1) throw new GameError('INVALID_ACTION');
    actor.hp -= 1;
    addEvent(events, 'life_lost', {
      playerId: actor.userId,
      amount: 1,
      hpAfter: actor.hp,
      reason: 'chuck-wengam',
    });
    if (hasCharacter(actor, 'bart-cassidy')) {
      drawCards(state, events, actor, 1, 'bart-cassidy');
    }
    addEvent(events, 'ability_used', {
      playerId: actor.userId,
      ability: 'chuck-wengam',
    });
    drawCards(state, events, actor, 2, 'chuck-wengam');
    return;
  }

  if (action.ability === 'jose-delgado') {
    if (!hasCharacter(actor, 'jose-delgado')) throw new GameError('INVALID_ACTION');
    if (actor.joseDelgadoUsedThisTurn >= 1) throw new GameError('INVALID_ACTION');
    if (
      !Array.isArray(action.cardIds) ||
      action.cardIds.length !== 2 ||
      new Set(action.cardIds).size !== 2
    ) {
      throw new GameError('INVALID_CARDS');
    }
    const cards = action.cardIds.map((id) => actor.hand.find((c) => c.id === id));
    if (cards.some((card) => !card)) throw new GameError('CARD_NOT_IN_HAND');
    if (cards.some((card) => CARD_DEFINITIONS[card!.key]?.color !== 'blue')) {
      throw new GameError('CARD_UNPLAYABLE');
    }
    for (const cardId of action.cardIds) {
      discardFromHand(state, events, actor, cardId, 'jose-delgado');
    }
    actor.joseDelgadoUsedThisTurn += 1;
    addEvent(events, 'ability_used', {
      playerId: actor.userId,
      ability: 'jose-delgado',
      cardIds: [...action.cardIds],
    });
    checkSuzyLafayette(state, events, actor);
    drawCards(state, events, actor, 2, 'jose-delgado');
    return;
  }

  if (action.ability === 'doc-holiday') {
    if (!hasCharacter(actor, 'doc-holiday')) throw new GameError('INVALID_ACTION');
    if (
      !Array.isArray(action.cardIds) ||
      action.cardIds.length !== 2 ||
      new Set(action.cardIds).size !== 2
    ) {
      throw new GameError('INVALID_CARDS');
    }
    const cards = action.cardIds.map((id) => actor.hand.find((c) => c.id === id));
    if (cards.some((card) => !card)) throw new GameError('CARD_NOT_IN_HAND');
    const target = action.targetId ? playerById(state, action.targetId) : undefined;
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    if (
      hasCharacter(target, 'apache-kid') &&
      cards.every((card) => card!.suit === 'diamonds')
    ) {
      throw new GameError('INVALID_TARGET');
    }
    for (const cardId of action.cardIds) {
      discardFromHand(state, events, actor, cardId, 'doc-holiday');
    }
    addEvent(events, 'ability_used', {
      playerId: actor.userId,
      ability: 'doc-holiday',
      targetId: target.userId,
      cardIds: [...action.cardIds],
    });
    checkSuzyLafayette(state, events, actor);
    state.pending = {
      kind: 'bang_respond',
      playerId: target.userId,
      sourcePlayerId: actor.userId,
      sourceCardId: 'doc-holiday',
      requiresMisses: 1,
      missesSoFar: 0,
      barrelsUsed: [],
    };
    return;
  }

  if (action.ability === 'flint-westwood') {
    if (!hasCharacter(actor, 'flint-westwood')) throw new GameError('INVALID_ACTION');
    if (actor.flintWestwoodUsedThisTurn) throw new GameError('INVALID_ACTION');
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const ownIndex = actor.hand.findIndex((c) => c.id === action.cardId);
    if (ownIndex < 0) throw new GameError('CARD_NOT_IN_HAND');
    const target = action.targetId ? playerById(state, action.targetId) : undefined;
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    if (target.hand.length === 0) throw new GameError('INVALID_TARGET');
    if (tryHenryBlock(state, events, target, actor, { type: 'flint_exchange', actorId: actor.userId, targetId: target.userId, cardId: action.cardId })) return;
    performFlintExchange(state, events, actor, target, action.cardId);
    return;
  }

  if (action.ability === 'black-flower') {
    if (!hasCharacter(actor, 'black-flower')) throw new GameError('INVALID_ACTION');
    if (actor.blackFlowerUsedThisTurn) throw new GameError('INVALID_ACTION');
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const index = actor.hand.findIndex((card) => card.id === action.cardId);
    if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    const card = actor.hand[index]!;
    if (effectiveSuit(state, card) !== 'spades') throw new GameError('CARD_UNPLAYABLE');
    const target = action.targetId ? playerById(state, action.targetId) : undefined;
    if (!target || !target.alive || target.userId === actor.userId) {
      throw new GameError('INVALID_TARGET');
    }
    if (distanceBetween(state, actor.seat, target.seat) > weaponRange(state, actor)) {
      throw new GameError('OUT_OF_RANGE');
    }
    discardFromHand(state, events, actor, card.id, 'black-flower');
    actor.blackFlowerUsedThisTurn = true;
    addEvent(events, 'ability_used', {
      playerId: actor.userId,
      ability: 'black-flower',
      targetId: target.userId,
      cardId: card.id,
    });
    checkSuzyLafayette(state, events, actor);
    state.pending = {
      kind: 'bang_respond',
      playerId: target.userId,
      sourcePlayerId: actor.userId,
      sourceCardId: 'black-flower',
      requiresMisses: 1,
      missesSoFar: 0,
      barrelsUsed: [],
    };
    return;
  }

  if (action.ability === 'der-spot-burst-ringer') {
    if (!hasCharacter(actor, 'der-spot-burst-ringer')) throw new GameError('INVALID_ACTION');
    if (actor.derSpotUsedThisTurn) throw new GameError('INVALID_ACTION');
    if (!action.cardId) throw new GameError('INVALID_CARD_ID');
    const index = actor.hand.findIndex((card) => card.id === action.cardId);
    if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    const card = actor.hand[index]!;
    if (card.key !== 'bang' && !(isCalamityJanet(actor) && card.key === 'missed')) {
      throw new GameError('CARD_UNPLAYABLE');
    }
    actor.derSpotUsedThisTurn = true;
    actor.hand.splice(index, 1);
    state.discard.push(card);
    addEvent(events, 'card_played', {
      playerId: actor.userId,
      card,
      as: 'bang',
      reason: 'der-spot-burst-ringer',
    });
    addEvent(events, 'ability_used', {
      playerId: actor.userId,
      ability: 'der-spot-burst-ringer',
    });
    checkSuzyLafayette(state, events, actor);
    state.stack.push({
      kind: 'gatling',
      sourcePlayerId: actor.userId,
      sourceCardId: card.id,
      queue: clockwiseAliveIds(state, actor.seat, true),
      index: 0,
    });
    return;
  }

  throw new GameError('INVALID_ACTION');
}

function handleEvelynDrawChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'evelyn_draw_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'evelyn_draw_choice') throw new GameError('INVALID_ACTION');
  if (action.choice !== 0 && action.choice !== 1 && action.choice !== 2) throw new GameError('INVALID_ACTION');
  state.pending = null;
  if (action.choice === 2) {
    proceedDrawPhase(state, events, actor);
    return;
  }
  if (action.choice > 0) drawCards(state, events, actor, action.choice, 'draw_phase');
  const skipped = 2 - action.choice;
  if (skipped === 0) {
    finishDrawPhase(state, events, actor);
    return;
  }
  const targets = evelynTargetIds(state, actor);
  if (targets.length === 0) {
    addEvent(events, 'ability_used', {
      playerId: actor.userId,
      ability: 'evelyn-shebang',
      reason: 'no_targets',
    });
    finishDrawPhase(state, events, actor);
    return;
  }
  addEvent(events, 'ability_used', {
    playerId: actor.userId,
    ability: 'evelyn-shebang',
    reason: 'skip_draw',
    skipped,
  });
  state.pending = {
    kind: 'evelyn_target',
    playerId: actor.userId,
    remaining: skipped,
    usedTargets: [],
    targets,
  };
}

function handleEvelynTarget(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'evelyn_target' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'evelyn_target') throw new GameError('INVALID_ACTION');
  if (!pending.targets.includes(action.targetId)) throw new GameError('INVALID_TARGET');
  const target = playerById(state, action.targetId);
  if (!target || !target.alive) throw new GameError('INVALID_TARGET');
  state.pending = null;
  const usedTargets = [...pending.usedTargets, target.userId];
  const remaining = pending.remaining - 1;
  state.stack.push({ kind: 'evelyn_next_shot', playerId: actor.userId, remaining, usedTargets });
  const virtualCard: CardInstance = {
    id: 'evelyn-shebang',
    key: 'bang',
    suit: 'spades',
    rank: 'A',
  };
  startBangEffect(state, actor, target, virtualCard);
}

function handleLemonadeJimChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'lemonade_jim_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'lemonade_jim') throw new GameError('INVALID_ACTION');
  if (action.cardId) {
    const index = actor.hand.findIndex((card) => card.id === action.cardId);
    if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
    discardFromHand(state, events, actor, action.cardId, 'lemonade-jim');
    checkSuzyLafayette(state, events, actor);
    addEvent(events, 'ability_triggered', {
      playerId: actor.userId,
      ability: 'lemonade-jim',
      reason: 'beer',
    });
    addHeal(state, events, actor, 1, 'lemonade-jim');
  }
  if (pending.queue.length > 0) {
    pending.playerId = pending.queue.shift()!;
    state.pending = pending;
  } else {
    state.pending = null;
  }
}

function handleYoulGrinnerGift(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'youl_grinner_gift' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'youl_grinner_gift') throw new GameError('INVALID_ACTION');
  if (!action.cardId) throw new GameError('INVALID_CARD_ID');
  const youl = playerById(state, pending.youlId);
  if (!youl || !youl.alive) throw new GameError('INVALID_TARGET');
  const index = actor.hand.findIndex((card) => card.id === action.cardId);
  if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
  const [card] = actor.hand.splice(index, 1);
  delete card!.placedTurnId;
  youl.hand.push(card!);
  addPrivateEvent(events, youl.userId, 'card_drawn', {
    playerId: youl.userId,
    card,
    reason: 'youl-grinner',
  });
  addEvent(events, 'card_stolen', {
    fromPlayerId: actor.userId,
    toPlayerId: youl.userId,
    hidden: true,
    reason: 'youl-grinner',
  });
  checkSuzyLafayette(state, events, actor);
  if (pending.queue.length > 0) {
    pending.playerId = pending.queue.shift()!;
    state.pending = pending;
    return;
  }
  state.pending = null;
  beginDrawPhaseFlow(state, events, youl);
}

function handleLeeVanKliffChoice(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'lee_van_kliff_choice' }>,
): void {
  const pending = state.pending;
  if (!pending || pending.kind !== 'lee_van_kliff') throw new GameError('INVALID_ACTION');
  if (!action.cardId) {
    state.pending = null;
    return;
  }
  const index = actor.hand.findIndex((card) => card.id === action.cardId);
  if (index < 0) throw new GameError('CARD_NOT_IN_HAND');
  const card = actor.hand[index]!;
  if (!isBangLikeCard(actor, card)) throw new GameError('CARD_UNPLAYABLE');
  discardFromHand(state, events, actor, action.cardId, 'lee-van-kliff');
  checkSuzyLafayette(state, events, actor);
  addEvent(events, 'ability_used', {
    playerId: actor.userId,
    ability: 'lee-van-kliff',
    repeatedCardKey: pending.cardKey,
  });
  state.pending = null;
  repeatBrownCardEffect(state, events, actor, pending);
}

function repeatBrownCardEffect(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  pending: Extract<PendingState, { kind: 'lee_van_kliff' }>,
): void {
  if (!actor.alive) return;
  const card = findCardById(state, pending.cardId) ?? ({
    id: pending.cardId,
    key: pending.cardKey,
    suit: 'clubs',
    rank: '2',
  } as CardInstance);
  const target = pending.targetId ? playerById(state, pending.targetId) : undefined;
  switch (pending.cardKey) {
    case 'beer':
      if (beerHealAllowed(state)) addHeal(state, events, actor, beerHealAmount(actor), 'beer');
      return;
    case 'saloon':
      for (const player of alivePlayers(state)) addHeal(state, events, player, 1, 'saloon');
      return;
    case 'stagecoach':
      drawCards(state, events, actor, 2, 'lee-van-kliff');
      return;
    case 'wells_fargo':
      drawCards(state, events, actor, 3, 'lee-van-kliff');
      return;
    case 'gatling':
      state.stack.push({
        kind: 'gatling',
        sourcePlayerId: actor.userId,
        sourceCardId: card.id,
        queue: clockwiseAliveIds(state, actor.seat, true),
        index: 0,
      });
      return;
    case 'indians':
      state.stack.push({
        kind: 'indians',
        sourcePlayerId: actor.userId,
        sourceCardId: card.id,
        queue: clockwiseAliveIds(state, actor.seat, true),
        index: 0,
      });
      return;
    case 'general_store': {
      const n = alivePlayers(state).length;
      const revealed = drawTopRaw(state, events, n);
      addPrivateEvent(events, actor.userId, 'cards_revealed', { reason: 'general_store', cards: revealed });
      if (revealed.length === 0) return;
      const queue = clockwiseAliveIds(state, actor.seat, false);
      const firstPlayerId = queue.shift() ?? actor.userId;
      state.pending = { kind: 'general_store_pick', playerId: firstPlayerId, cards: revealed, queue };
      return;
    }
    case 'bang':
    case 'punch':
    case 'springfield':
      if (target && target.alive && target.userId !== actor.userId) {
        startBangEffect(state, actor, target, card);
      }
      return;
    case 'duel':
      if (target && target.alive && target.userId !== actor.userId) {
        state.pending = {
          kind: 'duel',
          playerId: target.userId,
          otherPlayerId: actor.userId,
          sourceCardId: card.id,
        };
      }
      return;
    case 'panic':
      if (target && target.alive && target.userId !== actor.userId) {
        if (pending.targetMode === 'inPlay' && pending.targetCardId) {
          if (target.inPlay.some((item) => item.id === pending.targetCardId)) {
            takeInPlayCardToHand(state, events, target, actor, pending.targetCardId, 'panic');
          }
        } else if (target.hand.length > 0) {
          transferStolenHandCard(state, events, target, actor, 'panic', false);
        }
      }
      return;
    case 'cat_balou': {
      if (!target || !target.alive) return;
      if (pending.targetMode === 'inPlay' && pending.targetCardId) {
        const chosen = target.inPlay.find((item) => item.id === pending.targetCardId);
        if (chosen) discardFromInPlay(state, events, target, chosen, 'cat_balou');
      } else if (target.hand.length > 0) {
        const randomIndex = pickRandomIndex(state, target.hand.length);
        const [discarded] = target.hand.splice(randomIndex, 1);
        state.discard.push(discarded!);
        addEvent(events, 'card_discarded', { playerId: target.userId, card: discarded, reason: 'cat_balou' });
        checkSuzyLafayette(state, events, target);
      }
      return;
    }
    case 'rag_time':
      if (target && target.alive) {
        if (pending.targetMode === 'inPlay' && pending.targetCardId) {
          if (target.inPlay.some((item) => item.id === pending.targetCardId)) {
            takeInPlayCardToHand(state, events, target, actor, pending.targetCardId, 'rag_time');
          }
        } else if (target.hand.length > 0) {
          transferStolenHandCard(state, events, target, actor, 'rag_time', false);
        }
      }
      return;
    case 'tequila':
      if (target && target.alive && !isApacheKidImmuneToCard(actor, target, card)) {
        addHeal(state, events, target, 1, 'tequila');
      }
      return;
    case 'whisky':
      addHeal(state, events, actor, 2, 'whisky');
      return;
    case 'brawl': {
      const targets = clockwiseAliveIds(state, actor.seat, true).filter((targetId) => {
        const candidate = playerById(state, targetId);
        return Boolean(candidate && !isApacheKidImmuneToCard(actor, candidate, card));
      });
      startBrawlQueue(state, events, actor, targets);
      return;
    }
    default:
      return;
  }
}

const UNPLAYABLE_AS_ACTION_KEYS = new Set(['missed', 'dodge', 'chay_nguoc', 'fuga', 'salvo']);

function lawOfTheWestMustPlay(state: GameState, player: PlayerState): boolean {
  if (!state.lawOfTheWestCardId) return false;
  const card = player.hand.find((item) => item.id === state.lawOfTheWestCardId);
  if (!card) {
    state.lawOfTheWestCardId = null;
    return false;
  }
  const def = CARD_DEFINITIONS[card.key];
  if (!def) return false;
  const others = alivePlayers(state).filter((other) => other.userId !== player.userId);
  const bangLimitReached = !isUnlimitedBang(state, player) && player.bangUsedThisTurn >= bangLimitForState(state);
  const range = weaponRange(state, player);
  const otherInRange = (maxRange: number) => others.some((other) => distanceBetween(state, player.seat, other.seat) <= maxRange);
  if (eventActive(state, 'showdown') && !bangLimitReached && !eventActive(state, 'the-sermon') && otherInRange(range)) return true;
  if (UNPLAYABLE_AS_ACTION_KEYS.has(card.key)) return false;
  if (eventActive(state, 'the-judge') && (def.color === 'green' || def.equippable || card.key === 'fantasma')) return false;
  if (eventActive(state, 'the-reverend') && (card.key === 'beer' || card.key === 'ultimo_giro')) return false;
  if (eventActive(state, 'the-sermon') && (card.key === 'bang' || card.key === 'sventagliata' || card.key === 'tomahawk' || card.key === 'mira' || (card.key === 'missed' && isCalamityJanet(player)))) return false;
  if (card.key === 'bang' || (card.key === 'missed' && isCalamityJanet(player)) || card.key === 'sventagliata') {
    if (bangLimitReached) return false;
    if (card.key === 'sventagliata') return otherInRange(range);
    return otherInRange(range);
  }
  if (card.key === 'tomahawk') return !bangLimitReached && otherInRange(2);
  if (card.key === 'mira') {
    return !bangLimitReached && player.hand.some((item) => item.id !== card.id && isBangLikeCard(player, item)) && otherInRange(range);
  }
  if (card.key === 'ultimo_giro') return alivePlayers(state).length === 2;
  if (card.key === 'jail') {
    if (!isJailUnlocked(state)) return false;
    return others.some((other) => !(MODE_CONFIGS[state.mode].hasRoles && other.role === 'sheriff') && !other.inPlay.some((item) => item.key === 'jail'));
  }
  if (card.key === 'duel') return others.length > 0;
  if (card.key === 'panic') {
    return others.some((other) => distanceBetween(state, player.seat, other.seat) <= 1 && (other.hand.length > 0 || other.inPlay.length > 0));
  }
  if (['cat_balou', 'rag_time', 'conestoga', 'can_can', 'springfield', 'brawl'].includes(card.key)) {
    return others.some((other) => other.hand.length > 0 || other.inPlay.length > 0);
  }
  if (['punch', 'knife', 'derringer'].includes(card.key)) return otherInRange(1);
  if (card.key === 'pepperbox') return otherInRange(range);
  if (card.key === 'buffalo_rifle') return others.length > 0;
  if (card.key === 'tequila') return state.players.some((other) => other.alive);
  if (card.key === 'fantasma') return state.players.some((other) => !other.alive && !other.leftTable);
  return true;
}

function continueEndTurn(state: GameState, events: GameEvent[], actor: PlayerState): void {
  if (eventActive(state, 'vendetta')) {
    if (state.vendettaSkipNextEnd && state.vendettaExtraSeat === actor.seat) {
      state.vendettaSkipNextEnd = false;
      state.vendettaExtraSeat = null;
      state.stack.push({ kind: 'start_turn', fromSeat: actor.seat });
      return;
    }
    if (state.vendettaSkipNextEnd) {
      state.vendettaSkipNextEnd = false;
      state.vendettaExtraSeat = null;
    }
    const [revealed] = drawTopRaw(state, events, 1);
    if (!revealed) {
      state.stack.push({ kind: 'start_turn', fromSeat: actor.seat });
      return;
    }
    state.discard.push(revealed);
    addEvent(events, 'card_revealed', { playerId: actor.userId, card: revealed, reason: 'vendetta' });
    if (effectiveSuit(state, revealed) === 'hearts') {
      state.vendettaSkipNextEnd = true;
      state.vendettaExtraSeat = actor.seat;
      state.stack.push({ kind: 'start_turn', seat: actor.seat });
    } else {
      state.stack.push({ kind: 'start_turn', fromSeat: actor.seat });
    }
    return;
  }
  state.stack.push({ kind: 'start_turn', fromSeat: actor.seat });
}

function discardExcessForEndTurn(state: GameState, events: GameEvent[], actor: PlayerState): void {
  const handLimit = hasCharacter(actor, 'sean-mallory') ? Math.max(10, actor.hp) : actor.hp;
  const count = actor.hand.length - handLimit;
  if (count > 0) {
    state.pending = { kind: 'discard_excess', playerId: actor.userId, count };
    return;
  }
  continueEndTurn(state, events, actor);
}

function handleEndTurn(state: GameState, events: GameEvent[], actor: PlayerState): void {
  state.turnStep = 'discard';
  if (!actor.ghost && lawOfTheWestMustPlay(state, actor)) throw new GameError('MUST_PLAY_CARD');
  if (actor.ghost) {
    for (const card of [...actor.hand]) {
      actor.hand.splice(actor.hand.indexOf(card), 1);
      state.discard.push(card);
      addEvent(events, 'card_discarded', { playerId: actor.userId, card, reason: 'ghost' });
    }
    if (actor.ghostTownGhost) {
      for (const card of [...actor.inPlay]) {
        actor.inPlay.splice(actor.inPlay.indexOf(card), 1);
        state.discard.push(card);
        addEvent(events, 'card_discarded', { playerId: actor.userId, card, reason: 'ghost-town' });
      }
      actor.alive = false;
      actor.ghost = false;
      actor.ghostTownGhost = false;
      actor.hp = 0;
      actor.maxHp = 0;
    }
    state.stack.push({ kind: 'start_turn', fromSeat: actor.seat });
    return;
  }
  if (eventActive(state, 'miss-susanna') && actor.alive && actor.cardsPlayedThisTurn < 3) {
    const lethal = actor.hp <= 1 && lethalSaveAvailable(state, actor);
    applyDamage(state, events, actor, 1, null, undefined, 'miss-susanna');
    if (state.phase === 'finished') return;
    if (actor.hp <= 0) {
      if (lethal && state.pending?.kind === 'lethal_save') {
        state.stack.push({ kind: 'end_turn_resume', playerId: actor.userId });
      }
      return;
    }
  }
  discardExcessForEndTurn(state, events, actor);
}

function processFrame(state: GameState, events: GameEvent[], frame: Frame): void {
  switch (frame.kind) {
    case 'end_turn_resume': {
      if (state.phase === 'finished') return;
      const actor = playerById(state, frame.playerId);
      if (!actor || !actor.alive || actor.ghost) return;
      discardExcessForEndTurn(state, events, actor);
      return;
    }

    case 'start_turn': {
      if (state.phase === 'finished') return;
      let seat: number | null;
      if (frame.seat !== undefined) {
        seat = frame.seat;
      } else {
        seat = nextTurnSeat(state, frame.fromSeat ?? state.currentSeat);
      }
      if (seat === null) return;
      const player = state.players[seat];
      if (!player) return;
      if (!player.alive) {
        if (eventActive(state, 'bone-orchard') && !player.leftTable) {
          reviveWithBoneOrchard(state, events, player);
        } else {
          if (!eventActive(state, 'ghost-town') || player.leftTable) return;
          player.alive = true;
          player.ghost = true;
          player.ghostTownGhost = true;
          player.hp = 0;
          player.maxHp = 0;
          addEvent(events, 'ghost_entered', { playerId: player.userId, reason: 'ghost-town' });
        }
      }
      if (player.skipNextTurn) {
        player.skipNextTurn = false;
        state.stack.push({ kind: 'start_turn', fromSeat: seat });
        return;
      }
      state.currentSeat = seat;
      state.turnId += 1;
      state.seatTurnCounts = state.seatTurnCounts ?? [];
      state.seatTurnCounts[seat] = (state.seatTurnCounts[seat] ?? 0) + 1;
      state.turnStep = 'start';
      state.skipTurn = false;
      state.lawDrawCount = 0;
      state.lawOfTheWestCardId = null;
      for (const p of state.players) {
        p.bangUsedThisTurn = 0;
        p.joseDelgadoUsedThisTurn = 0;
        p.flintWestwoodUsedThisTurn = false;
        p.blackFlowerUsedThisTurn = false;
        p.derSpotUsedThisTurn = false;
        p.cardsPlayedThisTurn = 0;
      }
      if (seat === state.eventControllerSeat) {
        state.eventControllerTurns += 1;
        if (state.eventControllerTurns >= 2 && state.eventDeck.length > 0) revealNextEvent(state, events);
      }
      const turnId = state.turnId;
      addEvent(events, 'turn_started', { playerId: player.userId, seat });
      if (hasCharacter(player, 'greygory-deck')) {
        grantGreygoryCharacters(state, events, player);
      }
      if (eventActive(state, 'darling-valentine') && player.alive && !player.ghost && player.hand.length > 0) {
        const count = player.hand.length;
        for (const card of [...player.hand]) {
          state.discard.push(card);
          addEvent(events, 'card_discarded', { playerId: player.userId, card, reason: 'darling-valentine' });
        }
        player.hand = [];
        drawCards(state, events, player, count, 'darling-valentine');
      }
      if (eventActive(state, 'high-noon') && player.alive && !player.ghost) {
        applyDamage(state, events, player, 1, null, undefined, 'high-noon');
      }
      if (eventActive(state, 'a-fistful-of-cards') && player.alive && !player.ghost && player.hand.length > 0) {
        const bangCard: CardInstance = { id: 'event-fistful', key: 'bang', suit: 'clubs', rank: '2' };
        startBangEffect(state, player, player, bangCard, { sourceCardKey: 'bang' });
        if (state.pending?.kind === 'bang_respond') state.pending.fistfulRemaining = player.hand.length;
      }
      if (eventActive(state, 'blood-brothers') && player.alive && !player.ghost && player.hp > 1 && state.pending === null) {
        const targets = alivePlayers(state).map((other) => other.userId);
        state.pending = { kind: 'blood_brothers', playerId: player.userId, targets };
      }
      state.stack.push({ kind: 'draw_phase', playerId: player.userId, turnId });
      state.stack.push({ kind: 'rattlesnake_check', playerId: player.userId, turnId });
      state.stack.push({ kind: 'jail_check', playerId: player.userId, turnId });
      state.stack.push({ kind: 'dynamite_check', playerId: player.userId, turnId });
      return;
    }

    case 'rattlesnake_check': {
      if (frame.turnId !== state.turnId) return;
      const player = playerById(state, frame.playerId);
      if (!player || !player.alive) return;
      if (!isInPlayEffectActive(state, player) || !player.inPlay.some((c) => c.key === 'ran_duoi_chuong')) return;
      const [card] = drawTopRaw(state, events, 1);
      if (!card) return;
      state.discard.push(card);
      addEvent(events, 'card_revealed', { playerId: player.userId, card, reason: 'rattlesnake' });
      if (effectiveSuit(state, card) === 'spades') {
        addEvent(events, 'life_lost', { playerId: player.userId, amount: 1, reason: 'rattlesnake' });
        applyDamage(state, events, player, 1, null, undefined, 'rattlesnake');
      }
      return;
    }

    case 'fistful_next': {
      if (state.phase === 'finished') return;
      const target = playerById(state, frame.playerId);
      if (!target || !target.alive || target.ghost) return;
      const bangCard: CardInstance = { id: `event-bang-${frame.remaining}`, key: 'bang', suit: 'clubs', rank: '2' };
      startBangEffect(state, target, target, bangCard, { sourceCardKey: 'bang' });
      if (state.pending?.kind === 'bang_respond') state.pending.fistfulRemaining = frame.remaining;
      return;
    }

    case 'fanning_next': {
      if (state.phase === 'finished') return;
      const actor = playerById(state, frame.playerId);
      const first = playerById(state, frame.firstTargetId);
      if (!actor || !actor.alive || !first) return;
      const targets = state.players.filter((candidate) =>
        candidate.alive &&
        candidate.userId !== actor.userId &&
        candidate.userId !== frame.firstTargetId &&
        distanceBetween(state, actor.seat, candidate.seat) <= weaponRange(state, actor) &&
        distanceBetween(state, first.seat, candidate.seat) <= 1,
      ).map((candidate) => candidate.userId);
      if (targets.length === 0) return;
      const sourceCard = findCardById(state, frame.sourceCardId) ?? ({ id: frame.sourceCardId, key: 'sventagliata', suit: 'spades', rank: '2' } as CardInstance);
      if (targets.length === 1) {
        const target = playerById(state, targets[0]!);
        if (target) startBangEffect(state, actor, target, sourceCard, { sourceCardKey: 'sventagliata' });
        return;
      }
      state.pending = { kind: 'fanning_target', playerId: actor.userId, sourceCardId: frame.sourceCardId, firstTargetId: frame.firstTargetId, targets };
      return;
    }

    case 'dynamite_check': {
      if (frame.turnId !== state.turnId) return;
      const player = playerById(state, frame.playerId);
      if (!player || !player.alive) return;
      if (!isInPlayEffectActive(state, player) || !player.inPlay.some((c) => c.key === 'dynamite')) return;
      const result = drawForCheck(state, events, player, 'dynamite');
      if (result.needsChoice) {
        state.pending = {
          kind: 'draw_check_choice',
          playerId: player.userId,
          check: 'dynamite',
          cards: result.cards,
          outcomes: result.outcomes,
        };
        return;
      }
      applyDynamiteOutcome(state, events, player, result.success);
      return;
    }

    case 'jail_check': {
      if (frame.turnId !== state.turnId) return;
      const player = playerById(state, frame.playerId);
      if (!player || !player.alive) return;
      if (!isInPlayEffectActive(state, player) || !player.inPlay.some((c) => c.key === 'jail')) return;
      const result = drawForCheck(state, events, player, 'jail');
      if (result.needsChoice) {
        state.pending = {
          kind: 'draw_check_choice',
          playerId: player.userId,
          check: 'jail',
          cards: result.cards,
          outcomes: result.outcomes,
        };
        return;
      }
      applyJailOutcome(state, events, player, result.success);
      return;
    }

    case 'draw_phase': {
      if (frame.turnId !== state.turnId) return;
      const player = playerById(state, frame.playerId);
      if (!player || !player.alive) return;
      if (state.skipTurn) {
        state.skipTurn = false;
        state.stack.push({ kind: 'start_turn', fromSeat: player.seat });
        return;
      }
      state.turnStep = 'draw';
      player.copiedCharacterId = null;
      const givers = hasCharacter(player, 'youl-grinner')
        ? clockwiseAliveIds(state, player.seat, true).filter((id) => {
            const other = playerById(state, id);
            return Boolean(other && other.alive && other.hand.length > player.hand.length);
          })
        : [];
      if (givers.length > 0) {
        state.pending = {
          kind: 'youl_grinner_gift',
          playerId: givers[0]!,
          youlId: player.userId,
          queue: givers.slice(1),
        };
        return;
      }
      if (eventActive(state, 'hard-liquor')) {
        state.pending = { kind: 'hard_liquor', playerId: player.userId };
        return;
      }
      if (eventActive(state, 'peyote')) {
        state.pending = { kind: 'peyote_guess', playerId: player.userId, allowDraw: true };
        return;
      }
      beginDrawPhaseFlow(state, events, player);
      return;
    }

    case 'draw_phase_resolve': {
      if (frame.turnId !== state.turnId) return;
      const player = playerById(state, frame.playerId);
      if (!player || !player.alive) return;
      state.turnStep = 'draw';
      startDrawModifier(state, events, player, frame.modifier);
      return;
    }

    case 'molly_duel_draw': {
      for (const [playerId, count] of Object.entries(frame.draws)) {
        if (count <= 0) continue;
        const player = playerById(state, playerId);
        if (!player?.alive || player.hp <= 0) continue;
        drawCards(state, events, player, count, 'molly-stark');
        addEvent(events, 'ability_triggered', {
          playerId: player.userId,
          ability: 'molly-stark',
          reason: 'duel',
          count,
        });
      }
      return;
    }

    case 'lee_van_kliff_prompt': {
      if (state.phase === 'finished') return;
      const player = playerById(state, frame.playerId);
      if (!player || !player.alive || !hasCharacter(player, 'lee-van-kliff')) return;
      if (!player.hand.some((card) => isBangLikeCard(player, card))) return;
      state.pending = {
        kind: 'lee_van_kliff',
        playerId: player.userId,
        cardId: frame.cardId,
        cardKey: frame.cardKey,
        ...(frame.targetId ? { targetId: frame.targetId } : {}),
        ...(frame.targetMode ? { targetMode: frame.targetMode } : {}),
        ...(frame.targetCardId ? { targetCardId: frame.targetCardId } : {}),
      };
      return;
    }

    case 'henry_resume': {
      executeHenryResume(state, events, frame.op);
      return;
    }

    case 'after_lethal_save': {
      state.pending = frame.lethal;
      afterLethalSaveAttempt(state, events);
      return;
    }

    case 'evelyn_next_shot': {
      if (state.phase === 'finished') return;
      const player = playerById(state, frame.playerId);
      if (!player || !player.alive) return;
      if (frame.remaining <= 0) {
        finishDrawPhase(state, events, player);
        return;
      }
      const targets = evelynTargetIds(state, player).filter((id) => !frame.usedTargets.includes(id));
      if (targets.length === 0) {
        finishDrawPhase(state, events, player);
        return;
      }
      state.pending = {
        kind: 'evelyn_target',
        playerId: player.userId,
        remaining: frame.remaining,
        usedTargets: frame.usedTargets,
        targets,
      };
      return;
    }

    case 'damage': {
      if (state.phase === 'finished') return;
      const target = playerById(state, frame.targetId);
      if (!target || !target.alive) return;
      applyDamage(
        state,
        events,
        target,
        frame.amount,
        frame.sourcePlayerId,
        frame.sourceCardId,
        frame.reason,
      );
      if (frame.reason === 'duel') {
        const duelists = new Set([frame.targetId, frame.sourcePlayerId]);
        for (const playerId of duelists) {
          const player = playerId ? playerById(state, playerId) : undefined;
          if (player?.alive && player.hp > 0) checkSuzyLafayette(state, events, player);
        }
      }
      return;
    }

    case 'eliminate': {
      if (state.phase === 'finished') return;
      const victim = playerById(state, frame.victimId);
      if (!victim || !victim.alive) return;
      if (hasCharacter(victim, 'teren-kill')) {
        const [checkCard] = drawTopRaw(state, events, 1);
        if (checkCard) {
          addEvent(events, 'card_revealed', {
            playerId: victim.userId,
            card: checkCard,
            reason: 'teren-kill',
          });
          if (checkCard.suit !== 'spades') {
            victim.hp = 1;
            giveCardToHand(state, events, victim, checkCard, 'teren-kill');
            addEvent(events, 'ability_triggered', {
              playerId: victim.userId,
              ability: 'teren-kill',
              reason: 'eliminated',
            });
            triggerJohnPainDraw(state, events, victim, 1, 'teren-kill');
            return;
          }
          state.discard.push(checkCard);
          addEvent(events, 'card_discarded', {
            playerId: victim.userId,
            card: checkCard,
            reason: 'teren-kill',
          });
        }
      }
      applyElimination(state, events, victim, frame.killerId, frame.reason);
      return;
    }

    case 'indians': {
      if (state.phase === 'finished') return;
      while (frame.index < frame.queue.length) {
        const target = playerById(state, frame.queue[frame.index]!);
        frame.index += 1;
        if (!target || !target.alive) continue;
        const source = playerById(state, frame.sourcePlayerId);
        if (source && isApacheKidImmuneToSourceCard(state, source, target, frame.sourceCardId)) {
          continue;
        }
        state.stack.push(frame);
        if (hasValidBangCard(target) || (hasCharacter(target, 'mick-defender') && mickDefenderOptions(state, target).length > 0)) {
          state.pending = {
            kind: 'indians_response',
            playerId: target.userId,
            sourcePlayerId: frame.sourcePlayerId,
          };
          return;
        }
        state.stack.push({
          kind: 'damage',
          targetId: target.userId,
          amount: 1,
          sourcePlayerId: frame.sourcePlayerId,
          sourceCardId: frame.sourceCardId,
          reason: 'indians',
        });
        return;
      }
      return;
    }

    case 'gatling': {
      if (state.phase === 'finished') return;
      while (frame.index < frame.queue.length) {
        const target = playerById(state, frame.queue[frame.index]!);
        frame.index += 1;
        if (!target || !target.alive) continue;
        const source = playerById(state, frame.sourcePlayerId);
        if (source && isApacheKidImmuneToSourceCard(state, source, target, frame.sourceCardId)) {
          continue;
        }
        state.stack.push(frame);
        state.pending = {
          kind: 'bang_respond',
          playerId: target.userId,
          sourcePlayerId: frame.sourcePlayerId,
          sourceCardId: frame.sourceCardId,
          requiresMisses: 1,
          missesSoFar: 0,
          barrelsUsed: [],
        };
        return;
      }
      return;
    }
  }
}

export function advance(state: GameState, events: GameEvent[]): void {
  while (state.phase !== 'finished' && state.pending === null && state.stack.length > 0) {
    const frame = state.stack.pop()!;
    processFrame(state, events, frame);
  }
  if (state.phase !== 'finished' && state.pending === null) {
    reshuffleDiscardUnderDeck(state, events);
  }
}

function handleRicochetAttack(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'ricochet_attack' }>,
): void {
  if (!eventActive(state, 'ricochet') || state.pending || state.turnStep !== 'play' || state.currentSeat !== actor.seat) {
    throw new GameError('INVALID_ACTION');
  }
  const bangIndex = actor.hand.findIndex((card) => card.id === action.cardId);
  if (bangIndex < 0) throw new GameError('CARD_NOT_IN_HAND');
  const bang = actor.hand[bangIndex]!;
  if (bang.key !== 'bang' && !(bang.key === 'missed' && isCalamityJanet(actor))) throw new GameError('CARD_UNPLAYABLE');
  const owner = playerById(state, action.targetPlayerId);
  if (!owner || !owner.alive || owner.leftTable) throw new GameError('INVALID_TARGET');
  const targetCard = owner.inPlay.find((card) => card.id === action.targetCardId);
  if (!targetCard) throw new GameError('INVALID_TARGET');
  actor.hand.splice(bangIndex, 1);
  state.discard.push(bang);
  addEvent(events, 'ricochet_attack', {
    playerId: actor.userId,
    card: bang,
    targetId: owner.userId,
    targetCardId: targetCard.id,
    targetCard,
  });
  state.pending = {
    kind: 'bang_respond',
    playerId: owner.userId,
    sourcePlayerId: actor.userId,
    sourceCardId: bang.id,
    sourceCardKey: 'ricochet',
    requiresMisses: 1,
    missesSoFar: 0,
    barrelsUsed: [],
    ricochetCardId: targetCard.id,
    ricochetOwnerId: owner.userId,
  };
}

function handleDorothyRage(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: Extract<GameAction, { type: 'dorothy_rage' }>,
  modeConfig: (typeof MODE_CONFIGS)[keyof typeof MODE_CONFIGS],
): void {
  if (!eventActive(state, 'dorothy-rage')) throw new GameError('INVALID_ACTION');
  if (state.pending || state.turnStep !== 'play' || state.currentSeat !== actor.seat) throw new GameError('INVALID_ACTION');
  const targetPlayer = playerById(state, action.targetPlayerId);
  if (!targetPlayer || !targetPlayer.alive || targetPlayer.leftTable || targetPlayer.userId === actor.userId) {
    throw new GameError('INVALID_TARGET');
  }
  if (!CARD_DEFINITIONS[action.cardKey]) throw new GameError('INVALID_CARD_ID');
  const forced = targetPlayer.hand.find((card) => card.key === action.cardKey);
  addEvent(events, 'ability_triggered', {
    playerId: actor.userId,
    ability: 'dorothy-rage',
    targetId: targetPlayer.userId,
    cardKey: action.cardKey,
  });
  if (!forced) {
    addEvent(events, 'hand_revealed', {
      playerId: targetPlayer.userId,
      cards: [...targetPlayer.hand],
      reason: 'dorothy-rage',
    });
    return;
  }
  handlePlayCard(
    state,
    events,
    targetPlayer,
    {
      type: 'play_card',
      cardId: forced.id,
      ...(action.targetId ? { targetId: action.targetId } : {}),
      ...(action.targetMode ? { targetMode: action.targetMode } : {}),
      ...(action.targetCardId ? { targetCardId: action.targetCardId } : {}),
      ...(action.discardCardId ? { discardCardId: action.discardCardId } : {}),
      ...(action.asBang ? { asBang: true } : {}),
    },
    modeConfig,
  );
}

function handleMainAction(
  state: GameState,
  events: GameEvent[],
  actor: PlayerState,
  action: GameAction,
  modeConfig: (typeof MODE_CONFIGS)[keyof typeof MODE_CONFIGS],
): void {
  if (state.stack.length > 0) advance(state, events);

  if (action.type === 'end_turn') {
    handleEndTurn(state, events, actor);
    return;
  }
  if (action.type === 'sid_heal') {
    handleSidHealPlay(state, events, actor, action);
    return;
  }
  if (action.type === 'play_card') {
    handlePlayCard(state, events, actor, action, modeConfig);
    return;
  }
  if (action.type === 'dorothy_rage') {
    handleDorothyRage(state, events, actor, action, modeConfig);
    return;
  }
  if (action.type === 'ricochet_attack') {
    handleRicochetAttack(state, events, actor, action);
    return;
  }
  if (action.type === 'character_ability') {
    handleCharacterAbility(state, events, actor, action);
    return;
  }
  if (action.type === 'lady_rose_swap') {
    if (!eventActive(state, 'lady-rose-of-texas')) throw new GameError('INVALID_ACTION');
    const n = state.players.length;
    const rightSeat = (actor.seat - 1 + n) % n;
    const other = state.players[rightSeat];
    if (!other || !other.alive || other.userId === actor.userId) throw new GameError('INVALID_TARGET');
    const actorSeat = actor.seat;
    actor.seat = other.seat;
    other.seat = actorSeat;
    state.currentSeat = actor.seat;
    other.skipNextTurn = true;
    addEvent(events, 'ability_triggered', { playerId: actor.userId, ability: 'lady-rose-of-texas', targetId: other.userId });
    return;
  }
  throw new GameError('INVALID_ACTION');
}

export function forfeitPlayer(input: GameState, userId: string): ActionResult {
  if (input.phase !== 'playing') throw new GameError('INVALID_ACTION');
  const state = cloneJson(input);
  const events: GameEvent[] = [];
  const player = playerById(state, userId);
  if (!player || !player.alive) return { state, events };

  const pending = state.pending;
  const heldCards: CardInstance[] = [];
  if (pending?.kind === 'kit_choose' || pending?.kind === 'general_store_pick') {
    heldCards.push(...pending.cards);
  }
  const fromSeat = state.currentSeat;
  state.pending = null;
  state.stack = [];

  player.leftTable = true;
  applyElimination(state, events, player, null, 'forfeit');
  for (const card of heldCards) {
    state.discard.push(card);
    addEvent(events, 'card_discarded', { playerId: userId, card, reason: 'forfeit' });
  }
  // Clearing an interrupted lethal-save choice must not leave a 0-hp player alive.
  for (const candidate of [...alivePlayers(state)]) {
    if (state.phase === 'finished') break;
    if (candidate.hp <= 0) applyElimination(state, events, candidate, null, 'forfeit');
  }
  if (state.phase !== 'finished') {
    state.stack = [{ kind: 'start_turn', fromSeat }];
    state.skipTurn = false;
    advance(state, events);
  }
  state.version = input.version + 1;
  return { state, events };
}

export function applyAction(
  input: GameState,
  userId: string,
  action: GameAction,
): ActionResult {
  if (
    !action ||
    typeof action !== 'object' ||
    typeof (action as { type?: unknown }).type !== 'string'
  ) {
    throw new GameError('INVALID_ACTION');
  }
  if (input.phase === 'finished') throw new GameError('GAME_OVER');

  const state = cloneJson(input);
  const events: GameEvent[] = [];
  const actor = playerById(state, userId);
  if (!actor) throw new GameError('INVALID_ACTION');
  const config = MODE_CONFIGS[state.mode];

  if (state.phase === 'draft') {
    if (action.type !== 'draft_choose') throw new GameError('INVALID_ACTION');
    if (actor.draftChosen) throw new GameError('DRAFT_ALREADY_CHOSEN');
    if (
      !Array.isArray(action.characterIds) ||
      action.characterIds.length !== config.draftPick ||
      new Set(action.characterIds).size !== action.characterIds.length ||
      action.characterIds.some((id) => !actor.draftOptions.includes(id))
    ) {
      throw new GameError('INVALID_DRAFT_PICK');
    }
    actor.draftChosen = [...action.characterIds];
    addEvent(events, 'draft_chosen', { playerId: actor.userId });
    if (state.players.every((p) => p.draftChosen !== null)) {
      finishDraft(state, events);
      advance(state, events);
    }
    state.version = input.version + 1;
    return { state, events };
  }

  if (state.phase === 'playing') {
    if (state.pending) {
      handlePendingAction(state, events, actor, action);
      advance(state, events);
      state.version = input.version + 1;
      return { state, events };
    }

    if (state.stack.length > 0) {
      advance(state, events);
      if (state.pending) {
        handlePendingAction(state, events, actor, action);
        advance(state, events);
        state.version = input.version + 1;
        return { state, events };
      }
    }

    if (state.turnStep !== 'play') throw new GameError('INVALID_ACTION');
    if (state.currentSeat !== actor.seat) throw new GameError('NOT_YOUR_TURN');
    handleMainAction(state, events, actor, action, config);
    advance(state, events);
    state.version = input.version + 1;
    return { state, events };
  }

  throw new GameError('INVALID_ACTION');
}
