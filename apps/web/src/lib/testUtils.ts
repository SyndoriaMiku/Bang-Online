import type { CardInstance, Rank, Suit } from '@bang/game';

let seq = 0;
export function card(key: string, suit: Suit = 'hearts', rank: Rank = '2', id?: string): CardInstance {
  seq += 1;
  return { id: id ?? `test-card-${seq}`, key, suit, rank };
}
