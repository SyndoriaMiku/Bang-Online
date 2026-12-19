import { describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { MemoryStore } from './db/memoryStore';

const env = { nodeEnv: 'test' as const, port: 0, databaseUrl: 'postgres://unused' };

describe('buildApp health', () => {
  it('GET /api/health returns ok', async () => {
    const app = buildApp({ store: new MemoryStore(), env });
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    await app.close();
  });
});
