import { describe, expect, it } from 'vitest';
import type { GameView, PublicPlayerView } from '@bang/game';
import { getSeatViewForPlayer } from './seatView';

const sheriff: PublicPlayerView = {
  userId: 'sheriff', username: 'sheriff', seat: 0, alive: true, hp: 5, maxHp: 5,
  characterIds: ['bart-cassidy'], role: 'sheriff', handCount: 3, inPlay: [], bangUsedThisTurn: 0, copiedCharacterId: null, drawnCharacterIds: [], ghost: false, leftTable: false, hasDrafted: true,
};
const outlaw: PublicPlayerView = {
  userId: 'outlaw', username: 'outlaw', seat: 1, alive: true, hp: 4, maxHp: 4,
  characterIds: ['willy-the-kid'], role: null, handCount: 4, inPlay: [], bangUsedThisTurn: 0, copiedCharacterId: null, drawnCharacterIds: [], ghost: false, leftTable: false, hasDrafted: true,
};
const view: GameView = {
  mode: 'bang-classic', phase: 'playing', version: 3,
  you: { ...outlaw, role: 'outlaw', hand: [], flintWestwoodUsedThisTurn: false, blackFlowerUsedThisTurn: false, derSpotUsedThisTurn: false, joseDelgadoUsedThisTurn: 0, draftOptions: [], draftChosen: ['willy-the-kid'] },
  players: [sheriff, outlaw], deckCount: 40, discard: [], currentSeat: 0, turnStep: 'play', pending: null, winner: null,
};

describe('getSeatViewForPlayer', () => {
  it('shows the viewer own secret role but does not reveal other players roles', () => {
    expect(getSeatViewForPlayer(view, 'outlaw').role).toBe('outlaw');
    expect(getSeatViewForPlayer(view, 'sheriff').role).toBe('sheriff');
  });

  it('uses the public character and seat state for opponents', () => {
    expect(getSeatViewForPlayer(view, 'sheriff')).toMatchObject({
      userId: 'sheriff',
      characterIds: ['bart-cassidy'],
      hp: 5,
      handCount: 3,
    });
  });
});
