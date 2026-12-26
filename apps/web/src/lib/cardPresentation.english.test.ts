import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS, BASE_CHARACTERS, CARD_DEFINITIONS } from '@bang/game';
import {
  CARD_LABELS,
  cardDescription,
  cardLabel,
  characterLabel,
  getCardLabel,
  getCharacterName,
  getCharacterDescription,
  getModeLabel,
} from './cardPresentation';

describe('localized Basic card and character presentation', () => {
  it('keeps Vietnamese defaults', () => {
    expect(getCardLabel('bang')).toBe('Bang!');
    expect(getCharacterName('sid-ketchum')).toBe('Sid Ketchum');
    expect(getModeLabel('bang-classic', 'vi')).toBe('Bang! gốc');
  });

  it('provides an English name and description for every card', () => {
    for (const key of Object.keys(CARD_DEFINITIONS)) {
      expect(cardLabel(key, 'en'), key).toBeTruthy();
      expect(cardDescription(key, 'en'), key).not.toBe('');
      expect(cardDescription(key, 'vi'), key).not.toBe('');
    }
    expect(cardLabel('bang', 'en')).toBe('Bang!');
    expect(cardLabel('missed', 'en')).toBe('Missed!');
    expect(cardLabel('cat_balou', 'en')).toBe('Cat Balou');
    expect(cardDescription('beer', 'en')).toContain('health');
    expect(cardLabel('dodge-city', 'en')).toBe('dodge-city');
  });

  it('provides an English name and description for every Basic and Dodge City character', () => {
    for (const character of ALL_CHARACTERS) {
      expect(getCharacterName(character.id, 'en'), character.id).toBe(character.name);
      expect(getCharacterDescription(character.id, 'en'), character.id).not.toBe('');
      expect(getCharacterDescription(character.id, 'vi'), character.id).not.toBe('');
    }
    expect(getCharacterName('sid-ketchum', 'en')).toBe('Sid Ketchum');
    expect(getCharacterDescription('sid-ketchum', 'en')).toContain('Discard 2 cards');
    expect(getCharacterName('unknown-id', 'en')).toBe('Unknown Id');
  });

  it('provides localized labels for every base mode', () => {
    expect(getModeLabel('bang-classic', 'en')).toBe('Bang! Classic');
    expect(getModeLabel('ffa', 'en')).toBe('FFA');
    expect(getModeLabel('ffa-turbo', 'vi')).toBe('FFA Turbo');
  });

  it('keeps the existing exported Vietnamese label map compatible', () => {
    expect(CARD_LABELS.bang).toBe('Bang!');
    expect(CARD_LABELS.missed).toBe('Né!');
  });
});
