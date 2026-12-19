import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

describe('loadEnv', () => {
  it('applies defaults', () => {
    const env = loadEnv({ DATABASE_URL: 'postgres://x' });
    expect(env).toMatchObject({
      nodeEnv: 'development',
      port: 3000,
      databaseUrl: 'postgres://x',
    });
  });

  it('throws when DATABASE_URL missing', () => {
    expect(() => loadEnv({})).toThrow('DATABASE_URL is required');
  });

  it('reads port and admin credentials', () => {
    const env = loadEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      DATABASE_URL: 'postgres://x',
      ADMIN_USERNAME: 'boss',
      ADMIN_PASSWORD: 'secret123',
    });
    expect(env).toEqual({
      nodeEnv: 'production',
      port: 8080,
      databaseUrl: 'postgres://x',
      adminUsername: 'boss',
      adminPassword: 'secret123',
    });
  });
});
