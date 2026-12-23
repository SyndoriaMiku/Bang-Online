import { describe, expect, it } from 'vitest';
import { CARD_FACE_ASSETS, getCardFaceAsset } from './assets';
import { card } from './testUtils';

const SAMPLE_FACE_IDS = [
  'bang-A-hearts',
  'beer-7-hearts',
  'beer-8-hearts',
  'duel-8-clubs',
  'duel-J-spades',
  'indians-K-diamonds',
  'missed-Q-clubs',
  'stagecoach-9-spades',
  'wells_fargo-3-hearts',
].sort();

describe('scanned card faces', () => {
  it('exposes exactly the nine sample faces keyed by card id', () => {
    expect(Object.keys(CARD_FACE_ASSETS).sort()).toEqual(SAMPLE_FACE_IDS);
    for (const id of SAMPLE_FACE_IDS) {
      expect(CARD_FACE_ASSETS[id]).toMatch(/\.webp/);
    }
  });

  it('selects the scanned face by key, rank and suit and falls back otherwise', () => {
    expect(getCardFaceAsset(card('bang', 'hearts', 'A'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('duel', 'clubs', '8'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('bang', 'spades', 'K'))).toBeUndefined();
    expect(getCardFaceAsset(card('saloon', 'hearts', '5'))).toBeUndefined();
  });
});
