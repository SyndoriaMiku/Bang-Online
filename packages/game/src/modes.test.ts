import { describe, expect, it } from 'vitest';
import { MODE_CONFIGS, canStartMode, getModeConfig, normalizeSelectedPacks, isReadyPackSelection, draftOptionsForPacks } from './index';

describe('modes', () => {
  it('bang-classic is 4-7 players with roles and a 2-option base draft', () => {
    expect(MODE_CONFIGS['bang-classic']).toMatchObject({
      minPlayers: 4,
      maxPlayers: 7,
      hasRoles: true,
      draftOptions: 2,
      draftPick: 1,
      hpRule: 'classic',
      eliminationReward: 'classic',
    });
    expect(getModeConfig('bang-classic').label).toBe('Bang! gốc');
  });

  it('ffa is 2-7 players without roles and a 2-option base draft', () => {
    expect(MODE_CONFIGS.ffa).toMatchObject({
      minPlayers: 2,
      maxPlayers: 7,
      hasRoles: false,
      draftOptions: 2,
      draftPick: 1,
      hpRule: 'ffa-single',
      eliminationReward: 'ffa',
    });
  });

  it('ffa-turbo is 2-7 players without roles and a 2-option base draft (pick 2)', () => {
    expect(MODE_CONFIGS['ffa-turbo']).toMatchObject({
      minPlayers: 2,
      maxPlayers: 7,
      hasRoles: false,
      draftOptions: 2,
      draftPick: 2,
      hpRule: 'ffa-turbo',
      eliminationReward: 'ffa',
    });
    expect(getModeConfig('ffa-turbo').label).toBe('FFA Turbo');
  });

  it('canStartMode checks inclusive bounds', () => {
    expect(canStartMode('bang-classic', 3)).toBe(false);
    expect(canStartMode('bang-classic', 4)).toBe(true);
    expect(canStartMode('bang-classic', 7)).toBe(true);
    expect(canStartMode('ffa', 2)).toBe(true);
    expect(canStartMode('ffa', 1)).toBe(false);
    expect(canStartMode('ffa', 8)).toBe(false);
    expect(canStartMode('ffa-turbo', 2)).toBe(true);
    expect(canStartMode('ffa-turbo', 7)).toBe(true);
    expect(canStartMode('ffa-turbo', 8)).toBe(false);
  });
});

describe('TVoS pack selection', () => {
  it('normalizes only ready packs and includes TVoS', () => {
    expect(normalizeSelectedPacks(['basic', 'tvos', 'dodge-city'])).toEqual(['basic', 'dodge-city', 'tvos']);
    expect(normalizeSelectedPacks(['basic', 'fistful-of-cards'])).toEqual(['basic', 'fistful-of-cards']);
    expect(normalizeSelectedPacks(['basic', 'wws', 'high-noon'])).toEqual(['basic', 'high-noon', 'wws']);
    expect(isReadyPackSelection(['basic', 'tvos'])).toBe(true);
    expect(isReadyPackSelection(['basic', 'wws'])).toBe(true);
    expect(isReadyPackSelection(['basic', 'wat'])).toBe(false);
    expect(draftOptionsForPacks(['basic', 'tvos'])).toBe(2);
  });
});
