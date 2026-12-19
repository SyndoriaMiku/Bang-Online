import type { MatchState } from './match';
import type { ModeId } from './modes';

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

export interface RoomView {
  id: string;
  code: string;
  hostId: string;
  mode: ModeId;
  status: RoomStatus;
  createdAt: string;
  players: RoomPlayerView[];
  match: MatchState | null;
}

export interface RoomSummaryView {
  id: string;
  code: string;
  hostUsername: string;
  mode: ModeId;
  playerCount: number;
  maxPlayers: number;
}

export type Ack<T> = ({ ok: true } & T) | { ok: false; error: string };
