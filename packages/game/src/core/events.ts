import type { EventVisibility, GameEvent } from './types';

export function addEvent(
  events: GameEvent[],
  type: string,
  data: Record<string, unknown> = {},
  visibility: EventVisibility = 'public',
): void {
  events.push({ type, visibility, ...data });
}

export function addPrivateEvent(
  events: GameEvent[],
  userId: string,
  type: string,
  data: Record<string, unknown> = {},
): void {
  addEvent(events, type, data, { to: userId });
}
