import type { GameView, PublicPlayerView } from '@bang/game';

export function getSeatViewForPlayer(view: GameView, userId: string): PublicPlayerView {
  if (userId === view.you.userId) return view.you;
  return view.players.find((player) => player.userId === userId) ?? view.players[0]!;
}
