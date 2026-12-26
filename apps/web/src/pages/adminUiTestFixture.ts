import {
  ALL_CHARACTERS_BY_ID,
  CARD_DEFINITIONS,
  EVENT_DEFINITIONS,
  type BangRespondPending,
  type CardInstance,
  type CardKey,
  type GameEvent,
  type GameUpdatePayload,
  type GameView,
  type PublicPlayerView,
  type Rank,
  type RoomView,
  type SelfPlayerView,
  type Suit,
} from '@bang/game';

export type AdminUiTestFixtureMode = 'table' | 'pending';
export const ADMIN_UI_TEST_PLAYER_COUNTS = [3, 7, 8] as const;
export type AdminUiTestPlayerCount = (typeof ADMIN_UI_TEST_PLAYER_COUNTS)[number];

export interface AdminUiTestFixture {
  room: RoomView;
  payload: GameUpdatePayload;
  userId: string;
}

const VIEWER_ID = 'ui-admin';
const PLAYER_2_ID = 'ui-player-2';
const PLAYER_3_ID = 'ui-player-3';
const ROOM_ID = 'ui-room';
const FIXTURE_VERSION = 12;

const EXTRA_CHARACTERS = ['bart-cassidy', 'black-jack', 'jesse-jones', 'rose-doolan', 'sid-ketchum'] as const;
const EXTRA_IN_PLAY: Array<[CardKey, Suit, Rank]> = [
  ['barrel', 'spades', 'Q'],
  ['remington', 'clubs', 'K'],
  ['mustang', 'hearts', '8'],
  ['schofield', 'spades', 'J'],
  ['scope', 'spades', 'A'],
];

function requireCharacter(id: string) {
  const character = ALL_CHARACTERS_BY_ID[id];
  if (!character) throw new Error(`Unknown character fixture id: ${id}`);
  return character;
}

function card(id: string, key: CardKey, suit: Suit, rank: Rank): CardInstance {
  if (!CARD_DEFINITIONS[key]) throw new Error(`Unknown card fixture key: ${key}`);
  return { id, key, suit, rank };
}

export function createAdminUiTestFixture(mode: AdminUiTestFixtureMode, playerCount: AdminUiTestPlayerCount = 3): AdminUiTestFixture {
  const viewerCharacter = requireCharacter('willy-the-kid');
  const player2Character = requireCharacter('el-gringo');
  const player3Character = requireCharacter('calamity-janet');
  const activeEvent = EVENT_DEFINITIONS['blessing'];
  if (!activeEvent) throw new Error('Missing blessing event definition');

  const viewerHand = [
    card('ui-hand-bang', 'bang', 'spades', 'K'),
    card('ui-hand-missed-1', 'missed', 'clubs', 'A'),
    card('ui-hand-missed-2', 'missed', 'diamonds', '7'),
    card('ui-hand-beer', 'beer', 'hearts', '9'),
    card('ui-hand-stagecoach', 'stagecoach', 'spades', '9'),
    card('ui-hand-duel', 'duel', 'diamonds', 'Q'),
  ];
  const viewerInPlay = [
    card('ui-inplay-barrel-1', 'barrel', 'spades', 'Q'),
    card('ui-inplay-remington', 'remington', 'clubs', 'K'),
  ];
  const player2InPlay = [
    card('ui-inplay-mustang-1', 'mustang', 'hearts', '8'),
    card('ui-inplay-schofield', 'schofield', 'spades', 'J'),
  ];
  const player3InPlay = [
    card('ui-inplay-scope-1', 'scope', 'spades', 'A'),
    card('ui-inplay-barrel-2', 'barrel', 'hearts', 'Q'),
  ];
  const discard = [
    card('ui-discard-bang-1', 'bang', 'hearts', 'A'),
    card('ui-discard-missed-1', 'missed', 'spades', '5'),
    card('ui-discard-beer-1', 'beer', 'hearts', '6'),
    card('ui-discard-cat-balou', 'cat_balou', 'clubs', '8'),
    card('ui-discard-panic', 'panic', 'diamonds', 'J'),
    card('ui-discard-bang-2', 'bang', 'clubs', '4'),
  ];

  const viewer: PublicPlayerView = {
    userId: VIEWER_ID,
    username: 'Admin',
    seat: 0,
    alive: true,
    hp: 4,
    maxHp: viewerCharacter.hp + 1,
    characterIds: [viewerCharacter.id],
    role: 'sheriff',
    handCount: viewerHand.length,
    inPlay: viewerInPlay,
    bangUsedThisTurn: 0,
    copiedCharacterId: null,
    drawnCharacterIds: [],
    ghost: false,
    leftTable: false,
    hasDrafted: true,
  };
  const player2: PublicPlayerView = {
    userId: PLAYER_2_ID,
    username: 'Player 2',
    seat: 1,
    alive: true,
    hp: 2,
    maxHp: player2Character.hp,
    characterIds: [player2Character.id],
    role: null,
    handCount: 4,
    inPlay: player2InPlay,
    bangUsedThisTurn: 0,
    copiedCharacterId: null,
    drawnCharacterIds: [],
    ghost: false,
    leftTable: false,
    hasDrafted: true,
  };
  const player3: PublicPlayerView = {
    userId: PLAYER_3_ID,
    username: 'Player 3',
    seat: 2,
    alive: true,
    hp: 3,
    maxHp: player3Character.hp,
    characterIds: [player3Character.id],
    role: null,
    handCount: 3,
    inPlay: player3InPlay,
    bangUsedThisTurn: 0,
    copiedCharacterId: null,
    drawnCharacterIds: [],
    ghost: false,
    leftTable: false,
    hasDrafted: true,
  };
  const extraPlayers: PublicPlayerView[] = Array.from({ length: playerCount - 3 }, (_, index) => {
    const seat = index + 3;
    const character = requireCharacter(EXTRA_CHARACTERS[index % EXTRA_CHARACTERS.length]!);
    const first = EXTRA_IN_PLAY[index % EXTRA_IN_PLAY.length]!;
    const second = EXTRA_IN_PLAY[(index + 1) % EXTRA_IN_PLAY.length]!;
    return {
      userId: `ui-player-${seat + 1}`,
      username: `Player ${seat + 1}`,
      seat,
      alive: true,
      hp: Math.min(character.hp, 2 + (seat % 3)),
      maxHp: character.hp,
      characterIds: [character.id],
      role: null,
      handCount: 2 + (seat % 4),
      inPlay: [
        card(`ui-inplay-${seat}-1`, first[0], first[1], first[2]),
        card(`ui-inplay-${seat}-2`, second[0], second[1], second[2]),
      ],
      bangUsedThisTurn: 0,
      copiedCharacterId: null,
      drawnCharacterIds: [],
      ghost: false,
      leftTable: false,
      hasDrafted: true,
    };
  });
  const players = [viewer, player2, player3, ...extraPlayers];
  const you: SelfPlayerView = {
    ...viewer,
    inPlay: viewerInPlay.map((item) => ({ ...item })),
    hand: viewerHand,
    joseDelgadoUsedThisTurn: 0,
    flintWestwoodUsedThisTurn: false,
    blackFlowerUsedThisTurn: false,
    derSpotUsedThisTurn: false,
    draftOptions: [],
    draftChosen: null,
  };

  const pending: BangRespondPending | null =
    mode === 'pending'
      ? {
          kind: 'bang_respond',
          playerId: VIEWER_ID,
          sourcePlayerId: PLAYER_2_ID,
          sourceCardId: 'ui-discard-bang-1',
          sourceCardKey: 'bang',
          requiresMisses: 1,
          missesSoFar: 0,
          barrelsUsed: [],
        }
      : null;

  const view: GameView = {
    mode: 'bang-classic',
    turnId: 7,
    phase: 'playing',
    version: FIXTURE_VERSION,
    you,
    players,
    deckCount: 42,
    discard,
    currentSeat: 0,
    turnStep: 'play',
    pending,
    winner: null,
    activeEvent: activeEvent.key,
    eventDeckCount: 3,
    eventControllerSeat: 0,
    wwsActiveEvent: null,
    wwsDeckCount: 0,
    mustPlayCardId: null,
  };
  const events: GameEvent[] = [
    { type: 'turn_started', visibility: 'public', playerId: VIEWER_ID },
  ];
  const room: RoomView = {
    id: ROOM_ID,
    code: 'UITEST',
    hostId: VIEWER_ID,
    mode: 'bang-classic',
    selectedPacks: ['basic', 'high-noon'],
    status: 'playing',
    createdAt: '2026-01-01T00:00:00.000Z',
    players: players.map((player) => ({ userId: player.userId, username: player.username, ready: true, connected: true })),
    match: {
      mode: 'bang-classic',
      phase: 'playing',
      version: FIXTURE_VERSION,
      winner: null,
    },
  };

  return { room, payload: { view, events }, userId: VIEWER_ID };
}
