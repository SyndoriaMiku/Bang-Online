import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS_BY_ID, GameError, advance, applyAction, getGameView, type GameEvent } from '../index';
import { card, createPlayState, resetTurn } from './testUtils';

function expectGameError(fn: () => unknown, code?: string): void {
  try {
    fn();
    expect.unreachable('expected GameError');
  } catch (error) {
    expect(error).toBeInstanceOf(GameError);
    if (code) expect((error as GameError).code).toBe(code);
  }
}

function startTurnDraw(state: ReturnType<typeof createPlayState>) {
  resetTurn(state);
  const player = state.players[0]!;
  player.hand = [];
  state.deck = Array.from({ length: 8 }, (_, i) =>
    card('missed', '4', 'spades', `later-draw-${i}`),
  );
  state.stack.push({ kind: 'start_turn', seat: 0 });
  const events: GameEvent[] = [];
  advance(state, events);
  return { player: state.players[0]!, events };
}

describe('later expansion characters', () => {
  it('Herb Hunter draws 1 on another elimination and 1 extra in every draw phase', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['herb-hunter'], ['plain-1']],
    });
    const { player } = startTurnDraw(state);
    expect(player.hand.map((c) => c.id)).toEqual(['later-draw-0', 'later-draw-1', 'later-draw-2']);
  });

  it('Tuco Franziskaner draws 2 extra only when he has no blue card in play', () => {
    const noBlue = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['tuco-franziskaner'], ['plain-1']],
    });
    const drawnNoBlue = startTurnDraw(noBlue);
    expect(drawnNoBlue.player.hand).toHaveLength(4);
    expect(drawnNoBlue.player.hand.map((c) => c.id)).toEqual([
      'later-draw-0', 'later-draw-1', 'later-draw-2', 'later-draw-3',
    ]);

    const withBlue = createPlayState({
      mode: 'ffa',
      playerCount: 2,
      chars: [['tuco-franziskaner'], ['plain-1']],
    });
    resetTurn(withBlue);
    withBlue.players[0]!.hand = [];
    withBlue.players[0]!.inPlay = [card('scope', 'A', 'spades', 'tuco-scope')];
    withBlue.deck = Array.from({ length: 6 }, (_, i) =>
      card('missed', '4', 'spades', `tuco-blue-${i}`),
    );
    withBlue.stack.push({ kind: 'start_turn', seat: 0 });
    advance(withBlue, []);
    expect(withBlue.players[0]!.hand).toHaveLength(2);
  });

  it('Herb Hunter and Tuco Franziskaner stack their draw-phase bonuses', () => {
    const state = createPlayState({
      mode: 'ffa-turbo',
      playerCount: 2,
      chars: [['herb-hunter', 'tuco-franziskaner'], ['plain-1', 'plain-1b']],
    });
    const { player } = startTurnDraw(state);
    expect(player.hand).toHaveLength(5);
  });

  it('Greygory Deck draws 2 unused characters at turn start and gains all their abilities', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['greygory-deck'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [grey, usedPlayer, other] = state.players;
    usedPlayer!.characterIds = ['jose-delgado'];
    other!.characterIds = ['plain-2'];
    state.characters = {
      'greygory-deck': { ...ALL_CHARACTERS_BY_ID['greygory-deck']! },
      'chuck-wengam': { ...ALL_CHARACTERS_BY_ID['chuck-wengam']! },
      'herb-hunter': { ...ALL_CHARACTERS_BY_ID['herb-hunter']! },
      'jose-delgado': { ...ALL_CHARACTERS_BY_ID['jose-delgado']! },
    };
    grey!.hand = [];
    grey!.hp = 4;
    grey!.maxHp = 5;
    state.deck = Array.from({ length: 10 }, (_, i) =>
      card('missed', '5', 'spades', `grey-${i}`),
    );
    const events: GameEvent[] = [];
    state.stack.push({ kind: 'start_turn', seat: 0 });
    advance(state, events);
    expect(grey!.drawnCharacterIds.sort()).toEqual(['chuck-wengam', 'herb-hunter']);
    expect(grey!.drawnCharacterIds).not.toContain('jose-delgado');
    expect(events.some((e) => e.type === 'ability_triggered' && e.ability === 'greygory-deck')).toBe(true);
    expect(grey!.hand).toHaveLength(3);
    const view = getGameView(state, grey!.userId);
    expect(view.players[0]!.drawnCharacterIds.sort()).toEqual(['chuck-wengam', 'herb-hunter']);
    expect(view.you.drawnCharacterIds).toHaveLength(2);

    const usedState = applyAction(state, grey!.userId, {
      type: 'character_ability',
      ability: 'chuck-wengam',
    }).state;
    expect(usedState.players[0]!.hp).toBe(3);
    expect(usedState.players[0]!.hand).toHaveLength(5);
  });

  it('Flint Westwood exchanges 1 hand card for up to 2 random cards, once per turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['flint-westwood'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [flint, target] = state.players;
    flint!.hand = [card('beer', '6', 'hearts', 'fw-give')];
    target!.hand = [
      card('missed', '2', 'spades', 'fw-t1'),
      card('beer', '7', 'hearts', 'fw-t2'),
      card('bang', '2', 'clubs', 'fw-t3'),
    ];
    const result = applyAction(state, flint!.userId, {
      type: 'character_ability',
      ability: 'flint-westwood',
      cardId: 'fw-give',
      targetId: target!.userId,
    });
    expect(result.state.players[0]!.flintWestwoodUsedThisTurn).toBe(true);
    expect(result.state.players[0]!.hand).toHaveLength(2);
    expect(result.state.players[0]!.hand.every((c) => ['fw-t1', 'fw-t2', 'fw-t3'].includes(c.id))).toBe(true);
    expect(result.state.players[1]!.hand).toHaveLength(2);
    expect(result.state.players[1]!.hand.map((c) => c.id)).toContain('fw-give');
    expectGameError(
      () =>
        applyAction(result.state, flint!.userId, {
          type: 'character_ability',
          ability: 'flint-westwood',
          cardId: result.state.players[0]!.hand[0]!.id,
          targetId: target!.userId,
        }),
      'INVALID_ACTION',
    );
  });

  it('Flint Westwood can exchange with a target holding only 1 card and rejects an empty hand', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['flint-westwood'], ['plain-1'], ['plain-2']],
    });
    resetTurn(state);
    const [flint, target, empty] = state.players;
    flint!.hand = [card('beer', '6', 'hearts', 'fw-own')];
    target!.hand = [card('missed', '2', 'spades', 'fw-only')];
    empty!.hand = [];
    expectGameError(
      () =>
        applyAction(state, flint!.userId, {
          type: 'character_ability',
          ability: 'flint-westwood',
          cardId: 'fw-own',
          targetId: empty!.userId,
        }),
      'INVALID_TARGET',
    );
    const result = applyAction(state, flint!.userId, {
      type: 'character_ability',
      ability: 'flint-westwood',
      cardId: 'fw-own',
      targetId: target!.userId,
    });
    expect(result.state.players[0]!.hand.map((c) => c.id)).toEqual(['fw-only']);
    expect(result.state.players[1]!.hand.map((c) => c.id)).toEqual(['fw-own']);
  });

  it('Molly Stark draws for using a green Missed! card from the table out of turn', () => {
    const state = createPlayState({
      mode: 'ffa',
      playerCount: 3,
      chars: [['plain-0'], ['molly-stark'], ['plain-2']],
    });
    resetTurn(state);
    const [shooter, molly] = state.players;
    shooter!.hand = [card('bang', '2', 'clubs', 'molly-green-shot')];
    molly!.hand = [];
    molly!.inPlay = [{ ...card('bible', '10', 'hearts', 'molly-bible'), placedTurnId: 0 }];
    state.deck = [
      card('missed', '3', 'spades', 'molly-green-1'),
      card('missed', '4', 'spades', 'molly-green-2'),
    ];
    const shot = applyAction(state, shooter!.userId, {
      type: 'play_card',
      cardId: 'molly-green-shot',
      targetId: molly!.userId,
    });
    const responded = applyAction(shot.state, molly!.userId, {
      type: 'bang_respond',
      choice: 'play_missed',
      cardId: 'molly-bible',
    });
    expect(responded.state.pending).toBeNull();
    expect(responded.state.players[1]!.hand.map((c) => c.id).sort()).toEqual([
      'molly-green-1', 'molly-green-2',
    ]);
  });
});
