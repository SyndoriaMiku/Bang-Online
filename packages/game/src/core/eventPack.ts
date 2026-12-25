import type { PackId } from '../modes';

export type EventKey =
  | 'blessing' | 'curse' | 'ghost-town' | 'gold-rush' | 'hangover'
  | 'high-noon' | 'shootout' | 'the-daltons' | 'the-doctor'
  | 'the-reverend' | 'the-sermon' | 'thirst' | 'train-arrival';

export interface EventDefinition {
  key: EventKey;
  pack: PackId;
  name: string;
  final?: boolean;
}

export const HIGH_NOON_EVENTS: EventDefinition[] = [
  { key: 'blessing', pack: 'high-noon', name: 'Blessing' },
  { key: 'curse', pack: 'high-noon', name: 'Curse' },
  { key: 'ghost-town', pack: 'high-noon', name: 'Ghost Town' },
  { key: 'gold-rush', pack: 'high-noon', name: 'Gold Rush' },
  { key: 'hangover', pack: 'high-noon', name: 'Hangover' },
  { key: 'shootout', pack: 'high-noon', name: 'Shootout' },
  { key: 'the-daltons', pack: 'high-noon', name: 'The Daltons' },
  { key: 'the-doctor', pack: 'high-noon', name: 'The Doctor' },
  { key: 'the-reverend', pack: 'high-noon', name: 'The Reverend' },
  { key: 'the-sermon', pack: 'high-noon', name: 'The Sermon' },
  { key: 'thirst', pack: 'high-noon', name: 'Thirst' },
  { key: 'train-arrival', pack: 'high-noon', name: 'Train Arrival' },
  { key: 'high-noon', pack: 'high-noon', name: 'High Noon', final: true },
];

export const EVENT_DEFINITIONS: Record<string, EventDefinition> = Object.fromEntries(
  HIGH_NOON_EVENTS.map((event) => [event.key, event]),
);

export function createEventDeckForPacks(selectedPacks: readonly string[]): EventKey[] {
  const keys: EventKey[] = [];
  if (selectedPacks.includes('high-noon')) {
    keys.push(...HIGH_NOON_EVENTS.map((event) => event.key));
  }
  return keys;
}
