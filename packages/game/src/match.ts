import { canStartMode, type ModeId } from './modes';

export interface MatchPlayer {
  userId: string;
  username: string;
  seat: number;
}

export interface MatchState {
  mode: ModeId;
  players: MatchPlayer[];
  turnSeat: number;
  status: 'playing' | 'finished';
  version: number;
}

export function createInitialMatch(
  mode: ModeId,
  players: { userId: string; username: string }[],
): MatchState {
  if (!canStartMode(mode, players.length)) {
    throw new Error('INVALID_PLAYER_COUNT');
  }

  return {
    mode,
    players: players.map((player, seat) => ({
      userId: player.userId,
      username: player.username,
      seat,
    })),
    turnSeat: 0,
    status: 'playing',
    version: 1,
  };
}
