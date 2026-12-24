import type { ModeId, PackId } from './modes';
import type { GameEvent, GamePhase, GameView, GameWinner } from './core/types';

export interface AuthUser {
  id: string;
  username: string;
  role: 'admin' | 'player';
}

export type RoomStatus = 'waiting' | 'playing';

export interface RoomPlayerView {
  userId: string;
  username: string;
  ready: boolean;
  connected: boolean;
}

export interface MatchSummary {
  mode: ModeId;
  phase: GamePhase;
  version: number;
  winner: GameWinner | null;
}

export interface RoomView {
  id: string;
  code: string;
  hostId: string;
  mode: ModeId;
  selectedPacks: PackId[];
  status: RoomStatus;
  createdAt: string;
  players: RoomPlayerView[];
  match: MatchSummary | null;
}

export interface RoomSummaryView {
  id: string;
  code: string;
  hostUsername: string;
  mode: ModeId;
  selectedPacks: PackId[];
  playerCount: number;
  maxPlayers: number;
}

export type Ack<T> = ({ ok: true } & T) | { ok: false; error: string };

export interface GameUpdatePayload {
  view: GameView;
  events: GameEvent[];
}
