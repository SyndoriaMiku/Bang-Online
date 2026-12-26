import { describe, expect, it } from 'vitest';
import {
  ALL_CHARACTERS_BY_ID,
  CARD_DEFINITIONS,
  EVENT_DEFINITIONS,
  type BangRespondPending,
  type CardInstance,
} from '@bang/game';
import { createAdminUiTestFixture } from './adminUiTestFixture';

const USER_IDS = ['ui-admin', 'ui-player-2', 'ui-player-3'];

function expectValidCards(cards: CardInstance[]) {
  for (const card of cards) {
    expect(CARD_DEFINITIONS[card.key], `unknown card key ${card.key}`).toBeDefined();
  }
}

describe('createAdminUiTestFixture', () => {
  it('creates three distinct seats and keeps the viewer hand private', () => {
    const { room, payload, userId } = createAdminUiTestFixture('table');
    const view = payload.view;

    expect(userId).toBe('ui-admin');
    expect(room.players.map((player) => player.userId)).toEqual(USER_IDS);
    expect(new Set(room.players.map((player) => player.userId)).size).toBe(3);
    expect(view.players.map((player) => player.userId)).toEqual(USER_IDS);
    expect(new Set(view.players.map((player) => player.userId)).size).toBe(3);
    expect(view.players.map((player) => player.seat)).toEqual([0, 1, 2]);
    expect(view.you.userId).toBe(userId);

    expect(view.you.hand.length).toBeGreaterThanOrEqual(4);
    expectValidCards(view.you.hand);
    expect(view.players[0]).not.toHaveProperty('hand');
    for (const player of view.players) {
      expect(player).not.toHaveProperty('hand');
    }
    for (const player of view.players.slice(1)) {
      expect(player.handCount).toBeGreaterThan(0);
    }

    const publicJson = JSON.stringify({ players: view.players, events: payload.events });
    for (const card of view.you.hand) {
      expect(publicJson).not.toContain(`"${card.id}"`);
    }
  });

  it('populates the table fixture with varied seats, board, discard and counts', () => {
    const { payload } = createAdminUiTestFixture('table');
    const view = payload.view;

    expect(view.pending).toBeNull();
    expect(new Set(view.players.map((player) => player.hp)).size).toBeGreaterThan(1);
    for (const player of view.players) {
      expect(player.characterIds.length).toBeGreaterThan(0);
      for (const id of player.characterIds) {
        expect(ALL_CHARACTERS_BY_ID[id], `unknown character ${id}`).toBeDefined();
      }
      expect(player.maxHp).toBeGreaterThanOrEqual(player.hp);
      expectValidCards(player.inPlay);
    }
    expect(view.you.role).not.toBeNull();

    const inPlayCards = view.players.flatMap((player) => player.inPlay);
    expect(inPlayCards.length).toBeGreaterThanOrEqual(4);
    expect(new Set(inPlayCards.map((card) => card.id)).size).toBe(inPlayCards.length);
    expect(new Set(inPlayCards.map((card) => card.key)).size).toBeGreaterThan(1);

    expect(view.discard.length).toBeGreaterThanOrEqual(5);
    expectValidCards(view.discard);
    expect(view.deckCount).toBeGreaterThan(0);
    expect(view.eventDeckCount).toBeGreaterThan(0);
    expect(view.activeEvent).toBeTruthy();
    expect(EVENT_DEFINITIONS[view.activeEvent!]).toBeDefined();
  });

  it('reuses the three seats in pending mode with a viewer bang response', () => {
    const table = createAdminUiTestFixture('table');
    const pending = createAdminUiTestFixture('pending');
    const view = pending.payload.view;

    expect(pending.userId).toBe(table.userId);
    expect(pending.room.players.map((player) => player.userId)).toEqual(
      table.room.players.map((player) => player.userId),
    );
    expect(view.players.map((player) => player.userId)).toEqual(USER_IDS);
    expect(view.players.map((player) => player.seat)).toEqual([0, 1, 2]);

    const state = view.pending as BangRespondPending;
    expect(state).not.toBeNull();
    expect(state.kind).toBe('bang_respond');
    expect(state.playerId).toBe(pending.userId);
    expect(state.playerId).toBe(view.you.userId);
    expect(USER_IDS).toContain(state.sourcePlayerId);
    expect(state.sourcePlayerId).not.toBe(pending.userId);
    expect(state.sourceCardKey).toBe('bang');
    expect(view.discard.some((card) => card.id === state.sourceCardId && card.key === 'bang')).toBe(true);
    expect(state.requiresMisses).toBeGreaterThan(0);
    expect(state.missesSoFar).toBeGreaterThanOrEqual(0);
    expect(state.missesSoFar).toBeLessThanOrEqual(state.requiresMisses);
    expect(Array.isArray(state.barrelsUsed)).toBe(true);
  });

  it('expands to seven and eight seats with unique ids and valid in-play cards', () => {
    for (const count of [7, 8] as const) {
      const { room, payload } = createAdminUiTestFixture('table', count);
      const view = payload.view;
      expect(room.players).toHaveLength(count);
      expect(view.players).toHaveLength(count);
      expect(view.players.map((player) => player.seat)).toEqual(Array.from({ length: count }, (_, index) => index));
      expect(new Set(view.players.map((player) => player.userId)).size).toBe(count);
      expect(new Set(view.players.map((player) => player.characterIds[0])).size).toBe(count);
      for (const player of view.players) {
        expectValidCards(player.inPlay);
      }
      const inPlayCards = view.players.flatMap((player) => player.inPlay);
      expect(new Set(inPlayCards.map((card) => card.id)).size).toBe(inPlayCards.length);
    }
  });

  it('is deterministic across calls', () => {
    expect(createAdminUiTestFixture('table')).toEqual(createAdminUiTestFixture('table'));
    expect(createAdminUiTestFixture('pending')).toEqual(createAdminUiTestFixture('pending'));
  });
});
