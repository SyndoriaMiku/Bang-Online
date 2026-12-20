import { describe, expect, it } from 'vitest';
import { authErrorMessage, gameErrorMessage, roomErrorMessage } from './errors';

describe('localized error copy', () => {
  it('keeps Vietnamese as the default', () => {
    expect(authErrorMessage('INVALID_CREDENTIALS')).toContain('Sai tên');
    expect(roomErrorMessage('NOT_HOST')).toContain('chủ phòng');
    expect(gameErrorMessage('OUT_OF_RANGE')).toContain('ngoài tầm');
  });

  it('returns English for auth, room/v1 and game errors', () => {
    expect(authErrorMessage('INVALID_CREDENTIALS', 'en')).toBe('Incorrect username or password.');
    expect(roomErrorMessage('INVALID_PLAYER_COUNT', 'en')).toContain('player count');
    expect(roomErrorMessage('ROOM_NOT_FOUND', 'en')).toBe('No room was found with that code.');
    expect(gameErrorMessage('NOT_YOUR_TURN', 'en')).toBe('It is not your turn.');
    expect(gameErrorMessage('BANG_LIMIT', 'en')).toContain('Bang!');
  });

  it('localizes fallback copy while preserving server error codes', () => {
    expect(authErrorMessage('SOMETHING_NEW', 'en')).toBe('Sign-in or registration failed. Please try again.');
    expect(roomErrorMessage('SOMETHING_NEW', 'en')).toBe('The action failed. Please try again.');
    expect(gameErrorMessage('SOMETHING_NEW', 'en')).toBe('The in-game action failed. Please try again.');
    expect(gameErrorMessage('SOMETHING_NEW', 'vi')).toContain('chưa thành công');
  });
});
