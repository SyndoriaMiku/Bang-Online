import { describe, expect, it } from 'vitest';
import { MODE_CONFIGS, canStartMode, getModeConfig } from './index';

describe('modes', () => {
  it('bang-classic is 4-7 players with roles and 3-choose-1 draft', () => {
    expect(MODE_CONFIGS['bang-classic']).toMatchObject({
      minPlayers: 4,
      maxPlayers: 7,
      hasRoles: true,
      draftOptions: 3,
      draftPick: 1,
      hpRule: 'classic',
      eliminationReward: 'classic',
    });
    expect(getModeConfig('bang-classic').label).toBe('Bang! gốc');
  });

  it('ffa is 2-7 players without roles and 5-choose-1 draft', () => {
    expect(MODE_CONFIGS.ffa).toMatchObject({
      minPlayers: 2,
      maxPlayers: 7,
      hasRoles: false,
      draftOptions: 5,
      draftPick: 1,
      hpRule: 'ffa-single',
      eliminationReward: 'ffa',
    });
  });

  it('ffa-turbo is 2-7 players without roles and 5-choose-2 draft', () => {
    expect(MODE_CONFIGS['ffa-turbo']).toMatchObject({
      minPlayers: 2,
      maxPlayers: 7,
      hasRoles: false,
      draftOptions: 5,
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
