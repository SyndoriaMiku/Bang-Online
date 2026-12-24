import { describe, expect, it } from 'vitest';
import { CARD_DEFINITIONS } from '@bang/game';
import { CARD_FACE_LAYOUTS } from './cardFaceLayout';

describe('cardFaceLayout', () => {
  it('covers every card definition with a rebuilt face layout', () => {
    for (const key of Object.keys(CARD_DEFINITIONS)) {
      expect(CARD_FACE_LAYOUTS[key], key).toBeDefined();
    }
    expect(Object.keys(CARD_FACE_LAYOUTS).sort()).toEqual(Object.keys(CARD_DEFINITIONS).sort());
  });

  it('follows the printed presentation per card group', () => {
    expect(CARD_FACE_LAYOUTS.bang).toMatchObject({ kind: 'icons' });
    expect(CARD_FACE_LAYOUTS.missed).toMatchObject({ kind: 'icons' });
    expect(CARD_FACE_LAYOUTS.duel).toEqual({ kind: 'text' });
    expect(CARD_FACE_LAYOUTS.general_store).toEqual({ kind: 'text' });
    expect(CARD_FACE_LAYOUTS.indians).toEqual({ kind: 'text' });
    expect(CARD_FACE_LAYOUTS.jail).toMatchObject({ kind: 'hybridSide' });
    expect(CARD_FACE_LAYOUTS.dynamite).toMatchObject({ kind: 'hybridSide' });
    expect(CARD_FACE_LAYOUTS.volcanic).toMatchObject({ kind: 'hybridBottom' });
  });

  it('keeps icon formulas for the printed Dodge City action cards', () => {
    expect(CARD_FACE_LAYOUTS.dodge).toMatchObject({ kind: 'icons', rows: [['missedHat'], ['divider'], ['cardInHand']] });
    expect(CARD_FACE_LAYOUTS.whisky).toMatchObject({ kind: 'icons', rows: [['cardPair', 'equals', 'healBullet', 'healBullet']] });
    expect(CARD_FACE_LAYOUTS.springfield).toMatchObject({ kind: 'icons', rows: [['cardPair', 'equals', 'crossedBullet', 'missedHat']] });
    expect(CARD_FACE_LAYOUTS.pony_express).toMatchObject({ kind: 'icons', rows: [['cardInHand', 'cardInHand', 'cardInHand']] });
  });
});
