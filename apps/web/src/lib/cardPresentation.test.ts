import { describe, expect, it } from 'vitest';
import { BASE_CHARACTERS, CARD_DEFINITIONS, MODE_CONFIGS, canStartMode } from '@bang/game';
import { CARD_LABELS, SUIT_SYMBOLS, basicStartRange, canJoinWithBasicPool, canStartWithBasicPool } from './cardPresentation';
import { CHARACTER_ASSETS, ROLE_ASSETS } from './assets';

describe('cardPresentation', () => {
  it('has a Vietnamese display name for every base card key', () => {
    for (const key of Object.keys(CARD_DEFINITIONS)) {
      expect(CARD_LABELS[key], key).toBeTruthy();
      expect(CARD_LABELS[key]!.length).toBeGreaterThan(1);
    }
    expect(SUIT_SYMBOLS).toEqual({ spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' });
    expect(CARD_LABELS.bang).toBe('Bắn!');
    expect(CARD_LABELS.beer).toBe('Bia');
    expect(CARD_LABELS.missed).toBe('Né!');
  });

  it('records the supported Basic-only player ranges', () => {
    expect(basicStartRange('bang-classic')).toEqual({ min: 4, max: 5 });
    expect(basicStartRange('ffa')).toEqual({ min: 2, max: 3 });
    expect(basicStartRange('ffa-turbo')).toEqual({ min: 2, max: 3 });
    expect(canStartWithBasicPool('bang-classic', 4)).toBe(true);
    expect(canStartWithBasicPool('bang-classic', 3)).toBe(false);
    expect(canStartWithBasicPool('bang-classic', 6)).toBe(false);
    expect(canStartWithBasicPool('ffa', 3)).toBe(true);
    expect(canStartWithBasicPool('ffa', 4)).toBe(false);
    expect(canStartWithBasicPool('ffa-turbo', 2)).toBe(true);
    expect(canJoinWithBasicPool('bang-classic', 4)).toBe(true);
    expect(canJoinWithBasicPool('bang-classic', 5)).toBe(false);
    expect(canJoinWithBasicPool('ffa', 2)).toBe(true);
    expect(canJoinWithBasicPool('ffa', 3)).toBe(false);
  });

  it('maps each Basic character and role to a bundled art file', () => {
    for (const character of BASE_CHARACTERS) {
      expect(CHARACTER_ASSETS[character.id], character.id).toBeTruthy();
      expect(CHARACTER_ASSETS[character.id]).toMatch(/\.(png|webp)$/);
    }
    expect(Object.keys(ROLE_ASSETS).sort()).toEqual(['deputy', 'outlaw', 'renegade', 'sheriff']);
  });

  it('keeps base mode configs intact', () => {
    expect(Object.keys(MODE_CONFIGS).sort()).toEqual(['bang-classic', 'ffa', 'ffa-turbo']);
    expect(canStartMode('ffa', 2)).toBe(true);
    expect(BASE_CHARACTERS.length).toBe(16);
  });
});
