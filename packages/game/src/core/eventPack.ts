import type { PackId } from '../modes';

export type EventKey =
  | 'bone-orchard' | 'darling-valentine' | 'dorothy-rage' | 'gag' | 'helena-zontero' | 'lady-rose-of-texas' | 'miss-susanna' | 'sacagaway' | 'showdown' | 'wild-west-show'
  | 'ranch' | 'a-fistful-of-cards' | 'dead-man' | 'vendetta' | 'lasso' | 'blood-brothers'
  | 'ambush' | 'sniper' | 'abandoned-mine' | 'russian-roulette' | 'ricochet' | 'law-of-the-west'
  | 'the-judge' | 'peyote' | 'hard-liquor'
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

export const FISTFUL_EVENTS: EventDefinition[] = [
  { key: 'ranch', pack: 'fistful-of-cards', name: 'Ranch' },
  { key: 'dead-man', pack: 'fistful-of-cards', name: 'Dead Man' },
  { key: 'vendetta', pack: 'fistful-of-cards', name: 'Vendetta' },
  { key: 'lasso', pack: 'fistful-of-cards', name: 'Lasso' },
  { key: 'blood-brothers', pack: 'fistful-of-cards', name: 'Blood Brothers' },
  { key: 'ambush', pack: 'fistful-of-cards', name: 'Ambush' },
  { key: 'sniper', pack: 'fistful-of-cards', name: 'Sniper' },
  { key: 'abandoned-mine', pack: 'fistful-of-cards', name: 'Abandoned Mine' },
  { key: 'russian-roulette', pack: 'fistful-of-cards', name: 'Russian Roulette' },
  { key: 'ricochet', pack: 'fistful-of-cards', name: 'Ricochet' },
  { key: 'law-of-the-west', pack: 'fistful-of-cards', name: 'Law of the West' },
  { key: 'the-judge', pack: 'fistful-of-cards', name: 'The Judge' },
  { key: 'peyote', pack: 'fistful-of-cards', name: 'Peyote' },
  { key: 'hard-liquor', pack: 'fistful-of-cards', name: 'Hard Liquor' },
  { key: 'a-fistful-of-cards', pack: 'fistful-of-cards', name: 'A Fistful of Cards', final: true },
];

export const WWS_EVENTS: EventDefinition[] = [
  { key: 'bone-orchard', pack: 'wws', name: 'Bone Orchard' },
  { key: 'darling-valentine', pack: 'wws', name: 'Darling Valentine' },
  { key: 'dorothy-rage', pack: 'wws', name: 'Dorothy Rage' },
  { key: 'gag', pack: 'wws', name: 'Gag' },
  { key: 'helena-zontero', pack: 'wws', name: 'Helena Zontero' },
  { key: 'lady-rose-of-texas', pack: 'wws', name: 'Lady Rose of Texas' },
  { key: 'miss-susanna', pack: 'wws', name: 'Miss Susanna' },
  { key: 'sacagaway', pack: 'wws', name: 'Sacagaway' },
  { key: 'showdown', pack: 'wws', name: 'Showdown' },
  { key: 'wild-west-show', pack: 'wws', name: 'Wild West Show', final: true },
];

export const EVENT_DEFINITIONS: Record<string, EventDefinition> = Object.fromEntries(
  [...HIGH_NOON_EVENTS, ...FISTFUL_EVENTS, ...WWS_EVENTS].map((event) => [event.key, event]),
);

/**
 * Events currently allowed in the online pool: assessed green (✅) or green/yellow (✅🟡).
 * Yellow (🟡) and red (🔴) events stay implemented but excluded from new event decks.
 */
export const ONLINE_EVENT_POOL = new Set<EventKey>([
  'blessing', 'curse', 'hangover', 'shootout', 'the-doctor', 'the-reverend', 'the-sermon',
  'thirst', 'train-arrival', 'high-noon',
  'vendetta', 'ambush', 'the-judge', 'hard-liquor',
  'darling-valentine', 'helena-zontero', 'wild-west-show',
]);

function poolKeysFor(events: readonly EventDefinition[]): EventKey[] {
  const ready = events.filter((event) => ONLINE_EVENT_POOL.has(event.key));
  return [...ready.filter((event) => !event.final), ...ready.filter((event) => event.final)].map((event) => event.key);
}

export function createWwsDeckForPacks(selectedPacks: readonly string[]): EventKey[] {
  if (!selectedPacks.includes('wws')) return [];
  return poolKeysFor(WWS_EVENTS);
}

export function createEventDeckForPacks(selectedPacks: readonly string[]): EventKey[] {
  const keys: EventKey[] = [];
  if (selectedPacks.includes('high-noon')) keys.push(...poolKeysFor(HIGH_NOON_EVENTS));
  if (selectedPacks.includes('fistful-of-cards')) keys.push(...poolKeysFor(FISTFUL_EVENTS));
  // Keep final cards (High Noon / Wild West Show) after all regular cards; setup places only a true final card last.
  const finals = keys.filter((key) => EVENT_DEFINITIONS[key]?.final);
  return [...keys.filter((key) => !EVENT_DEFINITIONS[key]?.final), ...finals];
}
