import { describe, expect, it } from 'vitest';
import { applyAction, filterEventsForUser, getGameView } from '../index';
import { card, createPlayState, execute, resetTurn } from './testUtils';

function fillDeck(prefix: string, count = 8) {
  return Array.from({ length: count }, (_, i) =>
    card('beer', '6', 'hearts', `${prefix}-${i}`),
  );
}

describe('elimination, rewards and victory', () => {
  it('FFA: killer draws 3 per eliminated player; victim cards discarded', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state);
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'ffa-shot')];
    p1!.hp = 1;
    p1!.hand = [card('missed', '3', 'spades', 'victim-hand')];
    p1!.inPlay = [card('barrel', 'Q', 'spades', 'victim-play')];
    p2!.hand = [];
    state.deck = fillDeck('ffa-reward');

    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'ffa-shot',
      targetId: p1!.userId,
    });
    const res = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(res.state.players[1]!.alive).toBe(false);
    expect(res.state.players[0]!.hand).toHaveLength(3);
    expect(res.state.players[0]!.hand.every((c) => c.id.startsWith('ffa-reward'))).toBe(true);
    expect(res.state.players[1]!.hand).toHaveLength(0);
    expect(res.state.players[1]!.inPlay).toHaveLength(0);
    expect(res.state.discard.map((c) => c.id)).toEqual(
      expect.arrayContaining(['victim-hand', 'victim-play']),
    );
    expect(res.state.phase).toBe('playing');
    void p2;
  });

  it('FFA: final elimination ends game immediately without reward draw', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(state);
    const [p0, p1] = state.players;
    p0!.hand = [card('bang', '2', 'clubs', 'final-shot')];
    p1!.hp = 1;
    p1!.hand = [];
    state.deck = fillDeck('final-reward');
    const shot = applyAction(state, p0!.userId, {
      type: 'play_card',
      cardId: 'final-shot',
      targetId: p1!.userId,
    });
    const res = applyAction(shot.state, p1!.userId, { type: 'bang_respond', choice: 'pass' });
    expect(res.state.phase).toBe('finished');
    expect(res.state.winner).toEqual({ winnerUserIds: [p0!.userId], winningSide: 'ffa' });
    expect(res.state.players[0]!.hand).toHaveLength(0);
    expect(res.events.some((e) => e.type === 'game_finished')).toBe(true);
  });

  it('FFA: Gatling multi-kill draws 3 for first kill only if last kill ends game', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state);
    const [p0, p1, p2] = state.players;
    p0!.hand = [card('gatling', '10', 'hearts', 'multi-gat')];
    p1!.hp = 1;
    p1!.hand = [];
    p2!.hp = 1;
    p2!.hand = [];
    state.deck = fillDeck('multi-reward');

    const played = applyAction(state, p0!.userId, { type: 'play_card', cardId: 'multi-gat' });
    const firstDown = applyAction(played.state, p1!.userId, {
      type: 'bang_respond',
      choice: 'pass',
    });
    expect(firstDown.state.players[1]!.alive).toBe(false);
    expect(firstDown.state.pending).toMatchObject({ kind: 'bang_respond', playerId: p2!.userId });
    const secondDown = applyAction(firstDown.state, p2!.userId, {
      type: 'bang_respond',
      choice: 'pass',
    });
    expect(secondDown.state.phase).toBe('finished');
    expect(secondDown.state.winner).toEqual({ winnerUserIds: [p0!.userId], winningSide: 'ffa' });
    // reward for first kill (3), none for final kill
    expect(secondDown.state.players[0]!.hand).toHaveLength(3);
  });

  it('classic: eliminating an Outlaw draws 3 and reveals role', () => {
    const state = createPlayState({ mode: 'bang-classic', playerCount: 5 });
    const outlaw = state.players.find((p) => p.role === 'outlaw')!;
    const killer = state.players.find((p) => p.userId !== outlaw.userId)!;
    resetTurn(state, killer.seat);
    killer.inPlay = [card('winchester', '8', 'spades', 'c-win')];
    killer.hand = [card('bang', '2', 'clubs', 'c-shot')];
    outlaw.hp = 1;
    outlaw.hand = [];
    state.deck = fillDeck('outlaw-reward');

    const shot = applyAction(state, killer.userId, {
      type: 'play_card',
      cardId: 'c-shot',
      targetId: outlaw.userId,
    });
    const res = applyAction(shot.state, outlaw.userId, { type: 'bang_respond', choice: 'pass' });
    expect(res.state.players.find((p) => p.userId === outlaw.userId)!.alive).toBe(false);
    expect(res.state.players.find((p) => p.userId === killer.userId)!.hand).toHaveLength(3);
    expect(res.events.find((e) => e.type === 'role_revealed')).toMatchObject({
      playerId: outlaw.userId,
      role: 'outlaw',
    });
    expect(res.state.phase).toBe('playing');
  });

  it('classic: Sheriff killing Deputy discards all Sheriff cards', () => {
    const state = createPlayState({ mode: 'bang-classic', playerCount: 5 });
    const sheriff = state.players.find((p) => p.role === 'sheriff')!;
    const deputy = state.players.find((p) => p.role === 'deputy')!;
    resetTurn(state, sheriff.seat);
    sheriff.inPlay = [
      card('winchester', '8', 'spades', 's-win'),
      card('barrel', 'Q', 'spades', 's-barrel'),
    ];
    sheriff.hand = [
      card('bang', '2', 'clubs', 's-shot'),
      card('missed', '3', 'spades', 's-extra'),
    ];
    deputy.hp = 1;
    deputy.hand = [];
    state.deck = fillDeck('sheriff-deck');

    const shot = applyAction(state, sheriff.userId, {
      type: 'play_card',
      cardId: 's-shot',
      targetId: deputy.userId,
    });
    const res = applyAction(shot.state, deputy.userId, { type: 'bang_respond', choice: 'pass' });
    expect(res.state.players.find((p) => p.userId === deputy.userId)!.alive).toBe(false);
    const sheriffAfter = res.state.players.find((p) => p.userId === sheriff.userId)!;
    expect(sheriffAfter.hand).toHaveLength(0);
    expect(sheriffAfter.inPlay).toHaveLength(0);
    expect(res.state.discard.map((c) => c.id)).toEqual(
      expect.arrayContaining(['s-win', 's-barrel', 's-extra']),
    );
    expect(res.state.phase).toBe('playing');
  });

  it('classic: Sheriff death gives Outlaws the win (unless only Renegade lives)', () => {
    const state = createPlayState({ mode: 'bang-classic', playerCount: 5 });
    const sheriff = state.players.find((p) => p.role === 'sheriff')!;
    const outlaw = state.players.find((p) => p.role === 'outlaw')!;
    resetTurn(state, outlaw.seat);
    outlaw.inPlay = [card('winchester', '8', 'spades', 'o-win')];
    outlaw.hand = [card('bang', '2', 'clubs', 'o-shot')];
    sheriff.hp = 1;
    sheriff.hand = [];
    const shot = applyAction(state, outlaw.userId, {
      type: 'play_card',
      cardId: 'o-shot',
      targetId: sheriff.userId,
    });
    const res = applyAction(shot.state, sheriff.userId, { type: 'bang_respond', choice: 'pass' });
    expect(res.state.phase).toBe('finished');
    expect(res.state.winner).toMatchObject({ winningSide: 'outlaws' });
    const outlaws = state.players.filter((p) => p.role === 'outlaw').map((p) => p.userId);
    expect(res.state.winner!.winnerUserIds.sort()).toEqual(outlaws.sort());
  });

  it('classic: Renegade wins when Sheriff dies and Renegade is sole survivor', () => {
    const state = createPlayState({ mode: 'bang-classic', playerCount: 4 });
    const sheriff = state.players.find((p) => p.role === 'sheriff')!;
    const renegade = state.players.find((p) => p.role === 'renegade')!;
    state.players.forEach((p) => {
      if (p.role === 'outlaw') p.alive = false;
    });
    resetTurn(state, renegade.seat);
    renegade.inPlay = [card('winchester', '8', 'spades', 'r-win')];
    renegade.hand = [card('bang', '2', 'clubs', 'r-shot')];
    sheriff.hp = 1;
    sheriff.hand = [];
    const shot = applyAction(state, renegade.userId, {
      type: 'play_card',
      cardId: 'r-shot',
      targetId: sheriff.userId,
    });
    const res = applyAction(shot.state, sheriff.userId, { type: 'bang_respond', choice: 'pass' });
    expect(res.state.phase).toBe('finished');
    expect(res.state.winner).toEqual({
      winnerUserIds: [renegade.userId],
      winningSide: 'renegade',
    });
  });

  it('classic: killing all Outlaws and Renegade wins for Sheriff and Deputies', () => {
    const state = createPlayState({ mode: 'bang-classic', playerCount: 5 });
    const sheriff = state.players.find((p) => p.role === 'sheriff')!;
    const renegade = state.players.find((p) => p.role === 'renegade')!;
    state.players.forEach((p) => {
      if (p.role === 'outlaw') p.alive = false;
    });
    resetTurn(state, sheriff.seat);
    sheriff.inPlay = [card('winchester', '8', 'spades', 'sv-win')];
    sheriff.hand = [card('bang', '2', 'clubs', 'sv-shot')];
    renegade.hp = 1;
    renegade.hand = [];
    const shot = applyAction(state, sheriff.userId, {
      type: 'play_card',
      cardId: 'sv-shot',
      targetId: renegade.userId,
    });
    const res = applyAction(shot.state, renegade.userId, { type: 'bang_respond', choice: 'pass' });
    expect(res.state.phase).toBe('finished');
    expect(res.state.winner).toMatchObject({ winningSide: 'sheriff' });
    const good = state.players
      .filter((p) => p.role === 'sheriff' || p.role === 'deputy')
      .map((p) => p.userId);
    expect(res.state.winner!.winnerUserIds.sort()).toEqual(good.sort());
  });

  it('multi-Beer lethal save from negative HP works and stays pending until positive', () => {
    const state = createPlayState({ mode: 'ffa', playerCount: 3 });
    resetTurn(state);
    const [p0, p1, p2] = state.players;
    p0!.hand = [];
    p1!.hp = 2;
    p1!.maxHp = 5;
    p1!.inPlay = [card('dynamite', '2', 'hearts', 'neg-dyn')];
    p1!.hand = [card('beer', '6', 'hearts', 'neg-b1'), card('beer', '7', 'hearts', 'neg-b2')];
    p2!.hand = [];
    state.deck = [card('missed', '5', 'spades', 'neg-boom'), ...fillDeck('neg-after')];

    const afterEnd = applyAction(state, p0!.userId, { type: 'end_turn' }).state;
    expect(afterEnd.players[1]!.hp).toBe(-1);
    expect(afterEnd.pending).toMatchObject({ kind: 'lethal_save', playerId: p1!.userId });
    const first = applyAction(afterEnd, p1!.userId, {
      type: 'lethal_respond',
      choice: 'play_beer',
      cardId: 'neg-b1',
    });
    expect(first.state.players[1]!.hp).toBe(0);
    expect(first.state.pending).toMatchObject({ kind: 'lethal_save', playerId: p1!.userId });
    const second = applyAction(first.state, p1!.userId, {
      type: 'lethal_respond',
      choice: 'play_beer',
      cardId: 'neg-b2',
    });
    expect(second.state.players[1]!.hp).toBe(1);
    expect(second.state.players[1]!.alive).toBe(true);
    expect(second.state.pending).toBeNull();
    expect(second.state.currentSeat).toBe(1);
    expect(second.state.turnStep).toBe('play');
  });

  it('hides roles except Sheriff during play and reveals all at game end; filters private events', () => {
    const state = createPlayState({ mode: 'bang-classic', playerCount: 4 });
    const sheriff = state.players.find((p) => p.role === 'sheriff')!;
    const other = state.players.find((p) => p.role !== 'sheriff')!;
    const view = getGameView(state, other.userId);
    expect(view.you.role).toBe(other.role);
    expect(view.players.find((p) => p.userId === sheriff.userId)!.role).toBe('sheriff');
    expect(view.players.find((p) => p.userId === other.userId)!.role).toBeNull();

    const finished = createPlayState({ mode: 'bang-classic', playerCount: 4 });
    const sheriff2 = finished.players.find((p) => p.role === 'sheriff')!;
    const outlaw = finished.players.find((p) => p.role === 'outlaw')!;
    finished.players.forEach((p) => {
      if (p.role === 'outlaw' && p.userId !== outlaw.userId) p.alive = false;
    });
    finished.players.forEach((p) => {
      if (p.role === 'renegade') p.alive = false;
    });
    resetTurn(finished, outlaw.seat);
    outlaw.inPlay = [card('winchester', '8', 'spades', 'fin-win')];
    outlaw.hand = [card('bang', '2', 'clubs', 'fin-shot')];
    sheriff2.hp = 1;
    sheriff2.hand = [];
    const shot = execute(finished, outlaw.userId, {
      type: 'play_card',
      cardId: 'fin-shot',
      targetId: sheriff2.userId,
    });
    const ended = applyAction(shot, sheriff2.userId, { type: 'bang_respond', choice: 'pass' }).state;
    expect(ended.phase).toBe('finished');
    const endedView = getGameView(ended, sheriff2.userId);
    for (const player of ended.players) {
      expect(endedView.players.find((p) => p.userId === player.userId)!.role).toBe(player.role);
    }

    // private draw events filtered
    const drawState = createPlayState({ mode: 'ffa', playerCount: 2 });
    resetTurn(drawState);
    const [d0, d1] = drawState.players;
    d0!.hand = [card('stagecoach', '9', 'spades', 'ev-sc')];
    drawState.deck = fillDeck('ev-deck', 4);
    const drawRes = applyAction(drawState, d0!.userId, {
      type: 'play_card',
      cardId: 'ev-sc',
    });
    const p1Events = filterEventsForUser(drawRes.events, d1!.userId);
    expect(p1Events.some((e) => e.type === 'card_drawn')).toBe(false);
    expect(p1Events.some((e) => e.type === 'cards_drawn')).toBe(true);
    const p0Events = filterEventsForUser(drawRes.events, d0!.userId);
    expect(p0Events.filter((e) => e.type === 'card_drawn')).toHaveLength(2);
  });
});
