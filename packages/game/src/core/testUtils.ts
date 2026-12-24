import {
  ALL_CHARACTERS_BY_ID,
  MODE_CONFIGS,
  applyAction,
  createBaseDeck,
  createGame,
  type CardInstance,
  type CharacterDefinition,
  type GameAction,
  type GameState,
  type ModeId,
  type Rank,
  type Suit,
} from '../index';

let counter = 0;

export function card(
  key: string,
  rank: Rank = '2',
  suit: Suit = 'hearts',
  id?: string,
): CardInstance {
  counter += 1;
  return { id: id ?? `tc-${counter}`, key, rank, suit };
}

export interface CreatePlayOptions {
  mode?: ModeId;
  playerCount?: number;
  chars?: string[][];
  seed?: number;
  deck?: CardInstance[];
  topAfterDeal?: CardInstance[];
}

function baseDef(id: string): CharacterDefinition {
  return ALL_CHARACTERS_BY_ID[id] ?? { id, name: id, hp: 4 };
}

export function createPlayState(options: CreatePlayOptions = {}): GameState {
  const mode = options.mode ?? 'ffa';
  const config = MODE_CONFIGS[mode];
  const count = options.playerCount ?? (mode === 'bang-classic' ? 4 : 2);
  const charsBySeat = Array.from({ length: count }, (_, seat) => {
    const picked = [
      ...(options.chars?.[seat] ??
        Array.from({ length: config.draftPick }, (_, k) => `plain-${seat}-${k}`)),
    ];
    while (picked.length < config.draftPick) {
      picked.push(`plain-${seat}-pick-${picked.length}`);
    }
    return picked.slice(0, config.draftPick);
  });

  const pool: CharacterDefinition[] = [];
  for (let seat = 0; seat < count; seat += 1) {
    const picks = charsBySeat[seat]!;
    for (const id of picks) pool.push({ ...baseDef(id) });
    for (let k = picks.length; k < config.draftOptions; k += 1) {
      pool.push({ id: `filler-${seat}-${k}`, name: `Filler ${seat}-${k}`, hp: 4 });
    }
  }

  let deck: CardInstance[];
  if (options.deck) {
    deck = options.deck;
  } else if (options.topAfterDeal) {
    let initialTotal = 0;
    for (let seat = 0; seat < count; seat += 1) {
      const defs = charsBySeat[seat]!.map(baseDef);
      const hps = defs.map((d) => d.hp);
      if (mode === 'bang-classic') initialTotal += hps[0]!;
      else if (mode === 'ffa') initialTotal += hps[0]! + 1;
      else initialTotal += Math.min(...hps) + 1;
    }
    const initial = Array.from({ length: initialTotal }, (_, i) =>
      card('missed', '2', 'clubs', `init-${i}`),
    );
    const rest = Array.from({ length: 20 }, (_, i) =>
      card('missed', '3', 'clubs', `rest-${i}`),
    );
    deck = [...initial, ...options.topAfterDeal, ...rest];
  } else {
    deck = createBaseDeck();
  }

  const players = Array.from({ length: count }, (_, i) => ({
    userId: `u${i + 1}`,
    username: `player${i + 1}`,
  }));

  let state = createGame({
    mode,
    players,
    seed: options.seed ?? 1,
    characterPool: pool,
    preserveCharacterOrder: true,
    preserveDeckOrder: true,
    deck,
  });

  for (let seat = 0; seat < count; seat += 1) {
    const player = state.players[seat]!;
    const result = applyAction(state, player.userId, {
      type: 'draft_choose',
      characterIds: charsBySeat[seat]!,
    });
    state = result.state;
  }
  return state;
}

export function resetTurn(state: GameState, seat = 0): void {
  state.phase = 'playing';
  state.turnStep = 'play';
  state.currentSeat = seat;
  state.pending = null;
  state.stack = [];
  state.skipTurn = false;
  state.winner = null;
  for (const p of state.players) {
    p.bangUsedThisTurn = 0;
    p.joseDelgadoUsedThisTurn = 0;
    p.flintWestwoodUsedThisTurn = false;
    p.blackFlowerUsedThisTurn = false;
    p.derSpotUsedThisTurn = false;
  }
}

export function execute(state: GameState, userId: string, action: GameAction): GameState {
  return applyAction(state, userId, action).state;
}
