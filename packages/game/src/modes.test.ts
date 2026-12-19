import { describe, expect, it } from 'vitest';
import { MODE_CONFIGS, canStartMode, getModeConfig } from './index';

describe('modes', () => {
  it('bang-classic is 4-7 players with roles', () => {
    expect(MODE_CONFIGS['bang-classic']).toMatchObject({
      minPlayers: 4,
      maxPlayers: 7,
      hasRoles: true,
    });
    expect(getModeConfig('bang-classic').label).toBe('Bang! gốc');
  });

  it('ffa is 2-7 players without roles', () => {
    expect(MODE_CONFIGS.ffa).toMatchObject({
      minPlayers: 2,
      maxPlayers: 7,
      hasRoles: false,
    });
  });

  it('canStartMode checks inclusive bounds', () => {
    expect(canStartMode('bang-classic', 3)).toBe(false);
    expect(canStartMode('bang-classic', 4)).toBe(true);
    expect(canStartMode('bang-classic', 7)).toBe(true);
    expect(canStartMode('ffa', 2)).toBe(true);
    expect(canStartMode('ffa', 1)).toBe(false);
    expect(canStartMode('ffa', 8)).toBe(false);
  });
});
