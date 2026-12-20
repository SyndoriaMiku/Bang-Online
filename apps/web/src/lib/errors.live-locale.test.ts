import { describe, expect, it } from 'vitest';
import { localizedErrorMessage } from './errors';

describe('live-locale error copy', () => {
  it('re-translates stored auth, room and game error codes in either locale', () => {
    expect(localizedErrorMessage('auth', 'INVALID_CREDENTIALS', 'vi')).toContain('Sai tên');
    expect(localizedErrorMessage('auth', 'INVALID_CREDENTIALS', 'en')).toBe('Incorrect username or password.');
    expect(localizedErrorMessage('room', 'ROOM_NOT_FOUND', 'en')).toBe('No room was found with that code.');
    expect(localizedErrorMessage('game', 'NOT_YOUR_TURN', 'en')).toBe('It is not your turn.');
  });

  it('localizes screen-specific validation codes', () => {
    expect(localizedErrorMessage('login', 'INVALID_INPUT', 'en')).toBe('Enter your username and password.');
    expect(localizedErrorMessage('adminInvite', 'INVALID_INVITE', 'en')).toContain('Invalid values');
    expect(localizedErrorMessage('lobby', 'EMPTY_CODE', 'en')).toBe('Enter a room code to join.');
  });
});
