import { describe, expect, it } from 'vitest';
import { gameErrorMessage, roomErrorMessage } from './errors';

describe('frontend error copy', () => {
  it('explains Basic character-pool limits and out-of-turn prompts', () => {
    expect(gameErrorMessage('INSUFFICIENT_CHARACTERS').toLowerCase()).toContain('chưa đủ nhân vật');
    expect(gameErrorMessage('NOT_YOUR_PENDING')).toContain('đang chờ');
    expect(gameErrorMessage('BANG_LIMIT')).toContain('Bang!');
  });

  it('shows safe Vietnamese fallback for unknown server errors', () => {
    expect(gameErrorMessage('SOMETHING_NEW')).toContain('chưa thành công');
    expect(roomErrorMessage('SOMETHING_NEW')).toContain('chưa thành công');
  });
});
