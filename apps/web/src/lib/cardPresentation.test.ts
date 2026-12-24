import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS, BASE_CHARACTERS, CARD_DEFINITIONS, LATER_CHARACTERS, MODE_CONFIGS, canStartMode } from '@bang/game';
import { CARD_LABELS, SUIT_SYMBOLS, basicStartRange, canJoinWithBasicPool, canStartWithBasicPool } from './cardPresentation';
import { CHARACTER_ASSETS, CHARACTER_PORTRAIT_ASSETS, ROLE_ASSETS } from './assets';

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
    expect(basicStartRange('bang-classic')).toEqual({ min: 4, max: 7 });
    expect(basicStartRange('ffa')).toEqual({ min: 2, max: 7 });
    expect(basicStartRange('ffa-turbo')).toEqual({ min: 2, max: 7 });
    expect(basicStartRange('bang-classic', ['basic', 'dodge-city'])).toEqual({ min: 4, max: 8 });
    expect(basicStartRange('ffa', ['basic', 'dodge-city'])).toEqual({ min: 2, max: 7 });
    expect(basicStartRange('ffa-turbo', ['basic', 'dodge-city'])).toEqual({ min: 2, max: 7 });
    expect(canStartWithBasicPool('bang-classic', 4)).toBe(true);
    expect(canStartWithBasicPool('bang-classic', 3)).toBe(false);
    expect(canStartWithBasicPool('bang-classic', 7)).toBe(true);
    expect(canStartWithBasicPool('ffa', 7)).toBe(true);
    expect(canStartWithBasicPool('ffa', 8)).toBe(false);
    expect(canStartWithBasicPool('ffa-turbo', 7)).toBe(true);
    expect(canStartWithBasicPool('ffa-turbo', 8)).toBe(false);
    expect(canJoinWithBasicPool('bang-classic', 6)).toBe(true);
    expect(canJoinWithBasicPool('bang-classic', 7)).toBe(false);
    expect(canJoinWithBasicPool('ffa', 6)).toBe(true);
    expect(canJoinWithBasicPool('ffa', 7)).toBe(false);
    expect(canJoinWithBasicPool('bang-classic', 7, ['basic', 'dodge-city'])).toBe(true);
    expect(canJoinWithBasicPool('bang-classic', 8, ['basic', 'dodge-city'])).toBe(false);
  });

  it('maps each Basic and Dodge City character and role to a bundled art file', () => {
    const laterIds = new Set(LATER_CHARACTERS.map((character) => character.id));
    for (const character of ALL_CHARACTERS) {
      if (laterIds.has(character.id)) {
        expect(CHARACTER_ASSETS[character.id], character.id).toBeUndefined();
        expect(CHARACTER_PORTRAIT_ASSETS[character.id], character.id).toBeUndefined();
        continue;
      }
      expect(CHARACTER_ASSETS[character.id], character.id).toBeTruthy();
      expect(CHARACTER_ASSETS[character.id]).toMatch(/\.(png|webp)$/);
      expect(CHARACTER_PORTRAIT_ASSETS[character.id], character.id).toBeTruthy();
      expect(CHARACTER_PORTRAIT_ASSETS[character.id]).toMatch(/portraits\/.+\.webp$/);
    }
    expect(ALL_CHARACTERS).toHaveLength(34);
    expect(LATER_CHARACTERS.map((character) => character.id).sort()).toEqual(['flint-westwood', 'greygory-deck', 'tuco-franziskaner']);
    expect(Object.keys(CHARACTER_PORTRAIT_ASSETS)).toHaveLength(31);
    expect(Object.keys(ROLE_ASSETS).sort()).toEqual(['deputy', 'outlaw', 'renegade', 'sheriff']);
  });

  it('keeps base mode configs intact', () => {
    expect(Object.keys(MODE_CONFIGS).sort()).toEqual(['bang-classic', 'ffa', 'ffa-turbo']);
    expect(canStartMode('ffa', 2)).toBe(true);
    expect(BASE_CHARACTERS.length).toBe(16);
  });
});
