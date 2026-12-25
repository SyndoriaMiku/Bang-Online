import { describe, expect, it } from 'vitest';
import type { GameView, PublicPlayerView } from '@bang/game';
import { card } from './testUtils';
import { buildPlayAction } from './playActions';

const player: PublicPlayerView = {
  userId: 'u1', username: 'an', seat: 0, alive: true, hp: 4, maxHp: 4,
  characterIds: [], role: null, handCount: 2, inPlay: [], bangUsedThisTurn: 0, copiedCharacterId: null, drawnCharacterIds: [], ghost: false, leftTable: false, hasDrafted: true,
};
const game: GameView = {
  mode: 'ffa', phase: 'playing', version: 1,
  you: { ...player, hand: [], flintWestwoodUsedThisTurn: false, blackFlowerUsedThisTurn: false, derSpotUsedThisTurn: false, joseDelgadoUsedThisTurn: 0, draftOptions: [], draftChosen: [] },
  players: [player], deckCount: 20, discard: [], currentSeat: 0, turnStep: 'play', pending: null, winner: null,
};

describe('buildPlayAction', () => {
  it('requires and includes player targets for Bang, Duel and Jail', () => {
    const bang = card('bang');
    expect(buildPlayAction(game, bang, {})).toBeNull();
    expect(buildPlayAction(game, bang, { targetId: 'u2' })).toEqual({ type: 'play_card', cardId: bang.id, targetId: 'u2' });
    const duel = card('duel');
    expect(buildPlayAction(game, duel, { targetId: 'u2' })).toEqual({ type: 'play_card', cardId: duel.id, targetId: 'u2' });
  });

  it('requires target mode and target card for Panic/Cat Balou in-play action', () => {
    const panic = card('panic');
    expect(buildPlayAction(game, panic, { targetId: 'u2' })).toBeNull();
    expect(buildPlayAction(game, panic, { targetId: 'u2', targetMode: 'inPlay' })).toBeNull();
    expect(buildPlayAction(game, panic, { targetId: 'u2', targetMode: 'inPlay', targetCardId: 'gear' })).toEqual({
      type: 'play_card', cardId: panic.id, targetId: 'u2', targetMode: 'inPlay', targetCardId: 'gear',
    });
    const cat = card('cat_balou');
    expect(buildPlayAction(game, cat, { targetId: 'u2', targetMode: 'hand' })).toEqual({
      type: 'play_card', cardId: cat.id, targetId: 'u2', targetMode: 'hand',
    });
  });

  it('places target-capable green cards from hand without a target', () => {
    const viewWithGreen: GameView = {
      ...game,
      you: { ...game.you, hand: [card('derringer', 'spades', '7', 'green-derringer')] },
    };
    const green = viewWithGreen.you.hand[0]!;
    expect(buildPlayAction(viewWithGreen, green, {})).toEqual({ type: 'play_card', cardId: green.id });
  });

  it('does not require targets for self/effect cards', () => {
    for (const key of ['barrel', 'beer', 'saloon', 'stagecoach', 'wells_fargo', 'general_store', 'gatling', 'indians']) {
      const item = card(key);
      expect(buildPlayAction(game, item, {})).toEqual({ type: 'play_card', cardId: item.id });
    }
  });
});
