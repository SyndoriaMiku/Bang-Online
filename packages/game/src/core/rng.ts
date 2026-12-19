export interface RngHolder {
  rngState: number;
}

export function nextRng(holder: RngHolder): number {
  holder.rngState = (holder.rngState + 0x6d2b79f5) >>> 0;
  let value = holder.rngState;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

export function shuffleInPlace<T>(holder: RngHolder, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRng(holder) * (i + 1));
    const temp = items[i]!;
    items[i] = items[j]!;
    items[j] = temp;
  }
  return items;
}

export function pickRandom<T>(holder: RngHolder, items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(nextRng(holder) * items.length)];
}

export function pickRandomIndex(holder: RngHolder, length: number): number {
  if (length <= 0) return -1;
  return Math.floor(nextRng(holder) * length);
}
