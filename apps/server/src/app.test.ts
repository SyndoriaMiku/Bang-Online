import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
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

describe('buildApp static SPA', () => {
  it('serves index.html for SPA routes and 404 JSON for unknown API routes', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'bang-web-'));
    try {
      writeFileSync(path.join(dir, 'index.html'), '<div>spa</div>');
      const app = buildApp({ store: new MemoryStore(), env, webDistDir: dir });
      const spa = await app.inject({ method: 'GET', url: '/lobby' });
      expect(spa.statusCode).toBe(200);
      expect(spa.body).toContain('spa');
      const api = await app.inject({ method: 'GET', url: '/api/unknown' });
      expect(api.statusCode).toBe(404);
      expect(api.json()).toEqual({ error: 'NOT_FOUND' });
      await app.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
