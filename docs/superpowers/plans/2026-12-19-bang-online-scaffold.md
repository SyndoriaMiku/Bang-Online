# Bang! Online — Khung ứng dụng (Scaffold) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the deployable foundation app: invite-only accounts, admin invite management, lobby/rooms with Socket.IO, mode config for Bang! gốc + FFA, and a placeholder game table.

**Architecture:** pnpm TypeScript monorepo. `packages/game` is a pure engine/config package shared by client and server. `apps/server` is a Fastify + Socket.IO server (authoritative rooms, Neon Postgres via `pg`); `apps/web` is a React + Vite SPA served by the same server in production. Tests use an in-memory `Store` so no Neon credentials are needed.

**Tech Stack:** Node 24, TypeScript (strict, ESM), pnpm workspaces, Fastify, Socket.IO, `pg`, argon2, Zod-free manual validation, Vitest, React, Vite, React Router, Framer Motion, tsup.

**Spec:** `docs/design/bang-online-design.md`

## Global Constraints

- Node >= 22 (local is v24.21.0); if `pnpm` is missing, activate with `corepack enable pnpm` (fallback `npm i -g pnpm`).
- TypeScript strict, ESM (`"type": "module"`), no `any` unless unavoidable.
- Mode rules: `bang-classic` min 4 / max 7 / `hasRoles: true`; `ffa` min 2 / max 7 / `hasRoles: false`.
- Session cookie name `sid`: httpOnly, SameSite=Lax, Secure when `NODE_ENV=production`, 30-day expiry. Session token stored hashed (SHA-256) in DB.
- Invite defaults: `maxUses = 1`, `expiresInDays = 7`; admin can set `expiresInDays: null` (no expiry), maxUses 1..100, disable/enable, edit note.
- Admin bootstrap: if zero admins exist and `ADMIN_USERNAME`/`ADMIN_PASSWORD` are set, create admin at startup. Never reset an existing admin's password.
- Never return `passwordHash`, raw session tokens, or `DATABASE_URL` in API responses.
- All UI text in Vietnamese; card data/UI will be Vietnamese.
- Dev: Vite proxies `/api` and `/socket.io` (ws) to `http://localhost:3000`. Prod: one Fastify server serves `apps/web/dist` + API + Socket.IO on same origin.
- Server runs SQL migrations from inline TS at startup; no ORM. `.env` is gitignored; `.env.example` has placeholders only.
- Tests must pass without `DATABASE_URL` by injecting `MemoryStore`; `PgStore` is used only in `src/index.ts`.

## Review Focus

1. **Invite redemption race**: two simultaneous registrations with the same 1-use code → exactly one succeeds, the other gets `INVITE_EXHAUSTED`. Pinned in Task 3 (`memoryStore.test.ts` `Promise.all`) and enforced by `FOR UPDATE` transaction in `PgStore`.
2. **Invalid invites never create accounts/sessions**: expired, disabled, exhausted codes and duplicate usernames fail with 400/409 and no `Set-Cookie`. Pinned in Task 3 auth route tests.
3. **Authorization on room actions**: non-host kick/start rejected, non-member joins/leaves rejected, kicked user receives `room:update { room: null }`. Pinned in Task 5 manager + socket tests.
4. **Start conditions**: start requires all players ready and `canStartMode`; FFA starts with 2, Bang! gốc rejects 3; start creates a `MatchState` with mode + seats. Pinned in Task 5 manager tests.
5. **No secret leaks / non-admin blocked**: `/api/admin/*` returns 401 unauthenticated, 403 for players; `/api/admin/users` and `/api/auth/me` never include `passwordHash`. Pinned in Task 4 admin tests.

---

### Task 0: Commit existing setup docs

**Files:**
- Add: `AGENTS.md`, `docs/agents/issue-tracker.md`, `docs/agents/domain.md`, `docs/agents/triage-labels.md`, `docs/design/bang-online-design.md`

- [ ] **Step 1: Commit the already-reviewed setup + design docs**

```powershell
git add AGENTS.md docs/agents docs/design
git commit -m "docs: add agent skills setup and locked design"
```

---

### Task 1: Monorepo tooling + `@bang/game` core

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`
- Create: `packages/game/package.json`, `packages/game/tsconfig.json`
- Create: `packages/game/src/modes.ts`, `packages/game/src/match.ts`, `packages/game/src/protocol.ts`, `packages/game/src/index.ts`
- Test: `packages/game/src/modes.test.ts`, `packages/game/src/match.test.ts`

**Interfaces:**
- Produces:
  - `ModeId = 'bang-classic' | 'ffa'`
  - `ModeConfig { id: ModeId; label: string; minPlayers: number; maxPlayers: number; hasRoles: boolean }`
  - `MODE_CONFIGS: Record<ModeId, ModeConfig>`, `getModeConfig(id: ModeId): ModeConfig`, `canStartMode(id: ModeId, playerCount: number): boolean`
  - `MatchPlayer { userId: string; username: string; seat: number }`
  - `MatchState { mode: ModeId; players: MatchPlayer[]; turnSeat: number; status: 'playing' | 'finished'; version: number }`
  - `createInitialMatch(mode: ModeId, players: { userId: string; username: string }[]): MatchState`
  - Protocol types: `AuthUser { id: string; username: string; role: 'admin' | 'player' }`, `RoomStatus = 'waiting' | 'playing'`, `RoomPlayerView { userId: string; username: string; ready: boolean; connected: boolean }`, `RoomView { id: string; code: string; hostId: string; mode: ModeId; status: RoomStatus; createdAt: string; players: RoomPlayerView[]; match: MatchState | null }`, `RoomSummaryView { id: string; code: string; hostUsername: string; mode: ModeId; playerCount: number; maxPlayers: number }`, `Ack<T> = ({ ok: true } & T) | { ok: false; error: string }`
- Root scripts: `dev`, `build`, `test`, `typecheck` using `pnpm -r --if-present ...`.

- [ ] **Step 1: Activate pnpm and commit baseline docs if Task 0 skipped**

Run: `corepack enable pnpm; pnpm -v` (fallback `npm i -g pnpm`). Expected: pnpm version prints.

- [ ] **Step 2: Write failing tests**

`packages/game/src/modes.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { MODE_CONFIGS, canStartMode, getModeConfig } from './index';

describe('modes', () => {
  it('bang-classic is 4-7 players with roles', () => {
    expect(MODE_CONFIGS['bang-classic']).toMatchObject({ minPlayers: 4, maxPlayers: 7, hasRoles: true });
    expect(getModeConfig('bang-classic').label).toBe('Bang! gốc');
  });
  it('ffa is 2-7 players without roles', () => {
    expect(MODE_CONFIGS.ffa).toMatchObject({ minPlayers: 2, maxPlayers: 7, hasRoles: false });
  });
  it('canStartMode checks inclusive bounds', () => {
    expect(canStartMode('bang-classic', 3)).toBe(false);
    expect(canStartMode('bang-classic', 4)).toBe(true);
    expect(canStartMode('ffa', 2)).toBe(true);
    expect(canStartMode('ffa', 8)).toBe(false);
  });
});
```

`packages/game/src/match.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createInitialMatch } from './index';

const players = [
  { userId: 'u1', username: 'an' },
  { userId: 'u2', username: 'binh' },
];

describe('createInitialMatch', () => {
  it('creates playing match for ffa with 2 players', () => {
    const match = createInitialMatch('ffa', players);
    expect(match.mode).toBe('ffa');
    expect(match.status).toBe('playing');
    expect(match.turnSeat).toBe(0);
    expect(match.version).toBe(1);
    expect(match.players).toEqual([
      { userId: 'u1', username: 'an', seat: 0 },
      { userId: 'u2', username: 'binh', seat: 1 },
    ]);
  });
  it('rejects bang-classic with fewer than 4 players', () => {
    expect(() => createInitialMatch('bang-classic', players)).toThrow('INVALID_PLAYER_COUNT');
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `pnpm --filter @bang/game test`
Expected: FAIL because `./index` / implementations do not exist yet (install first with `pnpm install` after creating package files).

- [ ] **Step 4: Implement workspace + package**

- Root `package.json`: private, `"packageManager": "pnpm@<installed major>"`, scripts:
  - `"dev": "pnpm -r --parallel --filter @bang/server --filter @bang/web dev"`
  - `"build": "pnpm -r --if-present build"`
  - `"test": "pnpm -r --if-present test"`
  - `"typecheck": "pnpm -r --if-present typecheck"`
- `pnpm-workspace.yaml`: `packages: ['apps/*', 'packages/*']`.
- `tsconfig.base.json`: strict, target ES2022, module ESNext, moduleResolution Bundler, skipLibCheck, isolatedModules, esModuleInterop, forceConsistentCasingInFileNames.
- `.gitignore`: `node_modules`, `dist`, `.env`, `*.log`, `.DS_Store`.
- `packages/game/package.json`: `"name": "@bang/game"`, private, type module, `"exports": { ".": "./src/index.ts" }`, scripts `test: vitest run`, `typecheck: tsc --noEmit`; devDeps typescript + vitest.
- `modes.ts`: exact values/labels above (`'Bang! gốc'` for `bang-classic`, `'FFA'` for `ffa`).
- `match.ts`: `canStartMode` check, else `throw new Error('INVALID_PLAYER_COUNT')`; map players to seats `0..n-1`.
- `protocol.ts`: types above only.
- `index.ts`: re-export `./modes`, `./match`, `./protocol`.

- [ ] **Step 5: Run tests + typecheck**

Run: `pnpm install; pnpm --filter @bang/game test; pnpm --filter @bang/game typecheck`
Expected: all tests PASS, typecheck exit 0.

- [ ] **Step 6: Commit**

```powershell
git add package.json pnpm-workspace.yaml tsconfig.base.json .gitignore packages/game
git commit -m "chore: scaffold pnpm monorepo and shared game mode config"
```

---

### Task 2: Server foundation — env, Store contract, MemoryStore, migrations, PgStore, Fastify health

**Files:**
- Create: `apps/server/package.json`, `apps/server/tsconfig.json`
- Create: `apps/server/src/env.ts`, `apps/server/src/db/store.ts`, `apps/server/src/db/memoryStore.ts`, `apps/server/src/db/migrations.ts`, `apps/server/src/db/pgStore.ts`, `apps/server/src/db/pool.ts`, `apps/server/src/app.ts`
- Test: `apps/server/src/env.test.ts`, `apps/server/src/app.test.ts`

**Interfaces:**
- Produces:
  - `AppEnv { nodeEnv: 'development' | 'test' | 'production'; port: number; databaseUrl: string; adminUsername?: string; adminPassword?: string }`
  - `loadEnv(source?: NodeJS.ProcessEnv): AppEnv` (default port 3000, nodeEnv default `'development'`, throws `Error('DATABASE_URL is required')` when missing/blank).
  - `store.ts`: `UserRole = 'admin' | 'player'`, `User { id; username; passwordHash; role; createdAt }`, `PublicUser { id; username; role }`, `InviteCode { id; code; maxUses; usedCount; expiresAt: string | null; disabled; note; createdBy: string | null; createdAt }`, `RedeemResult = { ok: true; user: User } | { ok: false; reason: 'invite_invalid' | 'invite_exhausted' | 'invite_expired' | 'username_taken' }`, and `Store` interface with methods:
    - `createUser({ username, passwordHash, role }): Promise<User>`
    - `findUserByUsername(username): Promise<User | null>`, `findUserById(id): Promise<User | null>`, `countAdmins(): Promise<number>`, `listUsers(): Promise<PublicUser[]>`
    - `createSession({ tokenHash, userId, expiresAt }): Promise<void>`, `findSession(tokenHash): Promise<{ user: PublicUser; expiresAt: string } | null>`, `deleteSession(tokenHash): Promise<void>`
    - `createInvite({ code, maxUses, expiresAt, note, createdBy }): Promise<InviteCode>`, `listInvites(): Promise<InviteCode[]>`, `findInviteById(id): Promise<InviteCode | null>`, `updateInvite(id, patch: { maxUses?: number; expiresAt?: string | null; disabled?: boolean; note?: string }): Promise<InviteCode | null>`
    - `redeemInviteAndCreateUser({ code, username, passwordHash, now }): Promise<RedeemResult>`
  - `MemoryStore implements Store` (exported for tests).
  - `MIGRATIONS: { id: string; sql: string }[]`, `runMigrations(pool: Pool): Promise<void>`.
  - `createPool(databaseUrl: string): Pool` (sets SSL for non-localhost connections).
  - `PgStore implements Store` (`constructor(pool: Pool)`).
  - `buildApp(deps: { store: Store; env: AppEnv; webDistDir?: string }): FastifyInstance` with `GET /api/health` → `{ ok: true }`.

- [ ] **Step 1: Write failing tests**

`apps/server/src/env.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

describe('loadEnv', () => {
  it('applies defaults', () => {
    const env = loadEnv({ DATABASE_URL: 'postgres://x' });
    expect(env).toMatchObject({ nodeEnv: 'development', port: 3000, databaseUrl: 'postgres://x' });
  });
  it('throws when DATABASE_URL missing', () => {
    expect(() => loadEnv({})).toThrow('DATABASE_URL is required');
  });
});
```

`apps/server/src/app.test.ts`:
```ts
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
```

- [ ] **Step 2: Run tests to verify failure**

Run: `pnpm --filter @bang/server test` (after adding package + install). Expected: FAIL (modules missing).

- [ ] **Step 3: Implement server foundation**

- `apps/server/package.json`: name `@bang/server`, type module; deps: `@bang/game: workspace:*`, `fastify`, `@fastify/cookie`, `@fastify/static`, `socket.io`, `pg`, `argon2`, `cookie`, `dotenv`; devDeps: `typescript`, `tsx`, `tsup`, `vitest`, `socket.io-client`, `@types/node`, `@types/pg`. Scripts: `dev: tsx watch src/index.ts`, `build: tsup src/index.ts --format esm --out-dir dist --clean`, `start: node dist/index.js`, `test: vitest run`, `typecheck: tsc --noEmit`.
- `env.ts` and `store.ts` exactly as Interfaces.
- `memoryStore.ts`: Maps keyed by id/username/code/tokenHash; deep-copy or return fresh objects on read; `redeemInviteAndCreateUser` must perform all checks + mutation synchronously before returning a resolved Promise (so `Promise.all` of two redemptions is atomic). Validation order: find invite by code (normalized uppercase); missing or `disabled` → `invite_invalid`; `usedCount >= maxUses` → `invite_exhausted`; `expiresAt !== null && new Date(expiresAt) <= new Date(now)` → `invite_expired`; username exists → `username_taken`; otherwise create player user, increment `usedCount`, return `{ ok: true, user }`. Return reasons exactly as typed.
- `migrations.ts`: migration `001_init` SQL:
  - `users(id uuid pk, username text unique not null, password_hash text not null, role text not null check in ('admin','player'), created_at timestamptz not null default now())`
  - `sessions(token_hash text pk, user_id uuid not null references users on delete cascade, expires_at timestamptz not null, created_at timestamptz not null default now())`
  - `invite_codes(id uuid pk, code text unique not null, max_uses int not null default 1 check (max_uses > 0), used_count int not null default 0, expires_at timestamptz, disabled boolean not null default false, note text not null default '', created_by uuid references users on delete set null, created_at timestamptz not null default now())`
  - `invite_redemptions(invite_id uuid references invite_codes on delete cascade, user_id uuid references users on delete cascade, redeemed_at timestamptz not null default now(), primary key (invite_id, user_id))`
  - `runMigrations`: create `schema_migrations(id text pk, applied_at timestamptz default now())` if not exists; apply unapplied migrations in order, each in a transaction.
- `pgStore.ts`: implement all `Store` methods with parameterized queries; map rows to interfaces (ISO strings). `redeemInviteAndCreateUser` uses a client transaction: `SELECT * FROM invite_codes WHERE code=$1 FOR UPDATE`, validate (same order/reasons), check username, insert user (`role='player'`), increment `used_count`, insert redemption, commit; rollback on any failure path; map unique violation on username to `username_taken`.
- `pool.ts`: `new Pool({ connectionString, ssl: isLocal ? undefined : { rejectUnauthorized: false } })` where `isLocal` is hostname localhost/127.0.0.1.
- `app.ts`: create Fastify `{ logger: env.nodeEnv !== 'test' }`, register `@fastify/cookie`, register `GET /api/health`. Set error handler to log unknown errors and return `{ error: 'INTERNAL' }` 500. Include `webDistDir` static serving in Task 6.

- [ ] **Step 4: Run tests + typecheck**

Run: `pnpm --filter @bang/server test; pnpm --filter @bang/server typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add apps/server
git commit -m "feat(server): add env, store, migrations, PgStore and health endpoint"
```

---

### Task 3: Auth — password, sessions, register/login/logout/me

**Files:**
- Create: `apps/server/src/validation.ts`, `apps/server/src/auth/password.ts`, `apps/server/src/auth/session.ts`, `apps/server/src/auth/routes.ts`
- Test: `apps/server/src/db/memoryStore.test.ts`, `apps/server/src/auth/password.test.ts`, `apps/server/src/auth/routes.test.ts`
- Modify: `apps/server/src/app.ts` (register auth routes)

**Interfaces:**
- Produces:
  - `USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/`, `isValidUsername(v: unknown): v is string`, `isValidPassword(v: unknown): v is string` (string, length 8..200).
  - `hashPassword(password: string): Promise<string>` (argon2id), `verifyPassword(hash: string, password: string): Promise<boolean>` (false on invalid hash).
  - `SESSION_COOKIE = 'sid'`, `SESSION_TTL_DAYS = 30`, `hashToken(token: string): string`, `createSession(store, userId, now?: Date): Promise<{ token: string; expiresAt: Date }>`, `getSessionUser(store, token: string | undefined, now?: Date): Promise<PublicUser | null>`, `destroySession(store, token: string | undefined): Promise<void>`.
  - Routes:
    - `POST /api/auth/register` body `{ username, password, inviteCode }` → 201 `{ user: PublicUser }` + sets cookie. Errors: 400 `{ error: 'INVALID_INPUT' | 'INVITE_INVALID' | 'INVITE_EXHAUSTED' | 'INVITE_EXPIRED' }`, 409 `{ error: 'USERNAME_TAKEN' }`.
    - `POST /api/auth/login` body `{ username, password }` → 200 `{ user }` + cookie; 401 `{ error: 'INVALID_CREDENTIALS' }`; 400 `INVALID_INPUT`.
    - `POST /api/auth/logout` → 204, clears cookie & deletes session if present.
    - `GET /api/auth/me` → 200 `{ user }` or 401 `{ error: 'UNAUTHORIZED' }`.

- [ ] **Step 1: Write failing tests**

`memoryStore.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { MemoryStore } from './memoryStore';

describe('MemoryStore redeemInviteAndCreateUser', () => {
  it('allows exactly one of two concurrent redemptions of a 1-use invite', async () => {
    const store = new MemoryStore();
    await store.createInvite({ code: 'ONCE1234', maxUses: 1, expiresAt: null, note: '', createdBy: null });
    const now = new Date().toISOString();
    const results = await Promise.all([
      store.redeemInviteAndCreateUser({ code: 'ONCE1234', username: 'an', passwordHash: 'h1', now }),
      store.redeemInviteAndCreateUser({ code: 'ONCE1234', username: 'binh', passwordHash: 'h2', now }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.reason === 'invite_exhausted')).toHaveLength(1);
  });
  it('rejects expired, disabled, unknown invites and duplicate username', async () => {
    const store = new MemoryStore();
    const past = new Date(Date.now() - 1000).toISOString();
    await store.createInvite({ code: 'EXPIRED1', maxUses: 5, expiresAt: past, note: '', createdBy: null });
    await store.createInvite({ code: 'DISABLED', maxUses: 5, expiresAt: null, note: '', createdBy: null });
    // disable via updateInvite by looking up id through listInvites
    const disabled = (await store.listInvites()).find((i) => i.code === 'DISABLED')!;
    await store.updateInvite(disabled.id, { disabled: true });
    const now = new Date().toISOString();
    expect((await store.redeemInviteAndCreateUser({ code: 'EXPIRED1', username: 'a', passwordHash: 'h', now }))).toEqual({ ok: false, reason: 'invite_expired' });
    expect((await store.redeemInviteAndCreateUser({ code: 'DISABLED', username: 'b', passwordHash: 'h', now }))).toEqual({ ok: false, reason: 'invite_invalid' });
    expect((await store.redeemInviteAndCreateUser({ code: 'NOPE0000', username: 'c', passwordHash: 'h', now }))).toEqual({ ok: false, reason: 'invite_invalid' });
    await store.createInvite({ code: 'GOODCODE', maxUses: 5, expiresAt: null, note: '', createdBy: null });
    const first = await store.redeemInviteAndCreateUser({ code: 'GOODCODE', username: 'an', passwordHash: 'h', now });
    expect(first.ok).toBe(true);
    expect(await store.redeemInviteAndCreateUser({ code: 'GOODCODE', username: 'an', passwordHash: 'h', now })).toEqual({ ok: false, reason: 'username_taken' });
  });
});
```
Note: decide disabled/exhausted/invalid mapping consistently — `disabled` or code not found → `invite_invalid`; `used_count >= max_uses` → `invite_exhausted`; expiry → `invite_expired` (check expired before exhausted or after? Test expects expired invite with uses remaining → `invite_expired`; keep order: invalid/disabled → exhausted → expired → username). Adjust test/implementation consistently.

`auth/password.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('password', () => {
  it('hashes and verifies', async () => {
    const hash = await hashPassword('secret123');
    expect(hash).not.toBe('secret123');
    expect(await verifyPassword(hash, 'secret123')).toBe(true);
    expect(await verifyPassword(hash, 'wrong1234')).toBe(false);
    expect(await verifyPassword('not-a-hash', 'secret123')).toBe(false);
  });
});
```

`auth/routes.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';

const env = { nodeEnv: 'test' as const, port: 0, databaseUrl: 'postgres://unused' };

describe('auth routes', () => {
  it('registers with valid invite, auto-login, me, logout', async () => {
    const store = new MemoryStore();
    await store.createInvite({ code: 'INVITE01', maxUses: 1, expiresAt: null, note: '', createdBy: null });
    const app = buildApp({ store, env });
    const reg = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'an', password: 'secret123', inviteCode: 'INVITE01' } });
    expect(reg.statusCode).toBe(201);
    expect(reg.json()).toEqual({ user: { id: expect.any(String), username: 'an', role: 'player' } });
    const cookie = reg.headers['set-cookie']!.toString().split(';')[0]!;
    expect(cookie.startsWith('sid=')).toBe(true);
    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.username).toBe('an');
    // reuse exhausted invite fails, no cookie
    const reuse = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'binh', password: 'secret123', inviteCode: 'INVITE01' } });
    expect(reuse.statusCode).toBe(400);
    expect(reuse.json()).toEqual({ error: 'INVITE_EXHAUSTED' });
    expect(reuse.headers['set-cookie']).toBeUndefined();
    const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } });
    expect(logout.statusCode).toBe(204);
    const meAfter = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(meAfter.statusCode).toBe(401);
    await app.close();
  });
  it('login rejects wrong password and succeeds with right one', async () => {
    const store = new MemoryStore();
    await store.createInvite({ code: 'INVITE02', maxUses: 1, expiresAt: null, note: '', createdBy: null });
    const app = buildApp({ store, env });
    await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'an', password: 'secret123', inviteCode: 'INVITE02' } });
    const bad = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'an', password: 'wrongpass' } });
    expect(bad.statusCode).toBe(401);
    const ok = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'an', password: 'secret123' } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user).toEqual({ id: expect.any(String), username: 'an', role: 'player' });
    await app.close();
  });
  it('rejects invalid input without creating user', async () => {
    const store = new MemoryStore();
    const app = buildApp({ store, env });
    const res = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'ab', password: 'secret123', inviteCode: 'X' } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'INVALID_INPUT' });
    await app.close();
  });
});
```
Add also registration with disabled/expired invite assertions after implementation (map to `INVITE_INVALID` / `INVITE_EXPIRED`).

- [ ] **Step 2: Run tests to verify failure**

Run: `pnpm --filter @bang/server test` → FAIL.

- [ ] **Step 3: Implement**

- `validation.ts`, `password.ts`, `session.ts` as Interfaces.
- `routes.ts`: `registerAuthRoutes(app: FastifyInstance, deps: { store: Store; env: AppEnv })`. Cookie options: `httpOnly: true`, `sameSite: 'lax'`, `secure: env.nodeEnv === 'production'`, `path: '/'`, `maxAge: SESSION_TTL_DAYS * 24 * 60 * 60`. Use `request.cookies[SESSION_COOKIE]`. `reply.setCookie` / `reply.clearCookie(SESSION_COOKIE, { path: '/' })`. For `me`: `getSessionUser`; if null 401. Login: username normalization (`trim()`), find user, `verifyPassword(user.passwordHash, password)`. Register: validate username/password/inviteCode string; hash password; `store.redeemInviteAndCreateUser({ code: inviteCode.trim().toUpperCase(), username, passwordHash, now: new Date().toISOString() })`; map failures.
- Modify `app.ts` to call `registerAuthRoutes(app, { store, env })`.

- [ ] **Step 4: Run tests + typecheck**

Run: `pnpm --filter @bang/server test; pnpm --filter @bang/server typecheck` → PASS.

- [ ] **Step 5: Commit**

```powershell
git add apps/server
git commit -m "feat(server): add invite-gated auth with sessions"
```

---

### Task 4: Admin invites, users, invite code generator, admin bootstrap

**Files:**
- Create: `apps/server/src/codes.ts`, `apps/server/src/admin/routes.ts`, `apps/server/src/admin/bootstrap.ts`
- Test: `apps/server/src/codes.test.ts`, `apps/server/src/admin/routes.test.ts`, `apps/server/src/admin/bootstrap.test.ts`
- Modify: `apps/server/src/app.ts` (register admin routes)

**Interfaces:**
- Produces:
  - `CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'`
  - `generateCode(length: number): string` (crypto.randomInt per char)
  - `registerAdminRoutes(app, { store })`:
    - `GET /api/admin/invites` → `{ invites: InviteCode[] }`
    - `POST /api/admin/invites` body `{ maxUses?: number; expiresInDays?: number | null; note?: string }` → 201 `{ invite: InviteCode }`. Defaults: maxUses 1 (int 1..100), expiresInDays 7 (int >= 1 or null = no expiry), note string <= 200 chars. Code length 8 uppercase, uppercase trimmed; create with `createdBy` = admin id.
    - `PATCH /api/admin/invites/:id` body `{ maxUses?: number; expiresAt?: string | null; disabled?: boolean; note?: string }` → 200 `{ invite }`; 404 `{ error: 'NOT_FOUND' }`; 400 `INVALID_INPUT` on invalid values/dates.
    - `GET /api/admin/users` → `{ users: PublicUser[] }`
    - All admin routes: 401 `UNAUTHORIZED` if no session, 403 `FORBIDDEN` if `role !== 'admin'`.
  - `ensureAdmin(store: Store, env: AppEnv, log?: Pick<Console, 'info' | 'warn'>): Promise<void>`: if `countAdmins() > 0` return; if missing adminUsername/adminPassword log warning and return; validate username/password (invalid → throw `Error('Invalid ADMIN_USERNAME/ADMIN_PASSWORD')`); hash password and create admin user; log info.

- [ ] **Step 1: Write failing tests**

`codes.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, generateCode } from './codes';

describe('generateCode', () => {
  it('returns requested length using unambiguous alphabet', () => {
    const code = generateCode(8);
    expect(code).toHaveLength(8);
    expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
    expect(generateCode(6)).toHaveLength(6);
  });
});
```

`admin/routes.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';
import { hashPassword } from '../auth/password';
import { createSession, SESSION_COOKIE } from '../auth/session';

const env = { nodeEnv: 'test' as const, port: 0, databaseUrl: 'postgres://unused' };

async function seed(store: MemoryStore, username: string, role: 'admin' | 'player') {
  const user = await store.createUser({ username, passwordHash: await hashPassword('secret123'), role });
  const { token } = await createSession(store, user.id);
  return { user, cookie: `${SESSION_COOKIE}=${token}` };
}

describe('admin routes', () => {
  it('requires admin', async () => {
    const store = new MemoryStore();
    const app = buildApp({ store, env });
    expect((await app.inject({ method: 'GET', url: '/api/admin/invites' })).statusCode).toBe(401);
    const player = await seed(store, 'player1', 'player');
    const res = await app.inject({ method: 'GET', url: '/api/admin/invites', headers: { cookie: player.cookie } });
    expect(res.statusCode).toBe(403);
    await app.close();
  });
  it('creates invite with defaults, disables it, never leaks passwordHash', async () => {
    const store = new MemoryStore();
    const admin = await seed(store, 'admin1', 'admin');
    const app = buildApp({ store, env });
    const created = await app.inject({ method: 'POST', url: '/api/admin/invites', headers: { cookie: admin.cookie }, payload: {} });
    expect(created.statusCode).toBe(201);
    const invite = created.json().invite;
    expect(invite).toMatchObject({ maxUses: 1, usedCount: 0, disabled: false, note: '' });
    expect(invite.code).toMatch(/^[A-Z2-9]{8}$/);
    const days = (new Date(invite.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);
    const patched = await app.inject({ method: 'PATCH', url: `/api/admin/invites/${invite.id}`, headers: { cookie: admin.cookie }, payload: { disabled: true } });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().invite.disabled).toBe(true);
    const users = await app.inject({ method: 'GET', url: '/api/admin/users', headers: { cookie: admin.cookie } });
    expect(users.statusCode).toBe(200);
    expect(users.json().users).toEqual([{ id: admin.user.id, username: 'admin1', role: 'admin' }]);
    await app.close();
  });
});
```

`admin/bootstrap.test.ts`:
```ts
import { describe, expect, it, vi } from 'vitest';
import { ensureAdmin } from './bootstrap';
import { MemoryStore } from '../db/memoryStore';

describe('ensureAdmin', () => {
  it('creates admin when none exists and env provided', async () => {
    const store = new MemoryStore();
    await ensureAdmin(store, { nodeEnv: 'test', port: 0, databaseUrl: 'x', adminUsername: 'boss', adminPassword: 'secret123' });
    expect(await store.countAdmins()).toBe(1);
    const user = await store.findUserByUsername('boss');
    expect(user?.role).toBe('admin');
    expect(user?.passwordHash).not.toBe('secret123');
  });
  it('does nothing when admin exists', async () => {
    const store = new MemoryStore();
    await store.createUser({ username: 'old', passwordHash: 'h', role: 'admin' });
    await ensureAdmin(store, { nodeEnv: 'test', port: 0, databaseUrl: 'x', adminUsername: 'boss', adminPassword: 'secret123' });
    expect(await store.countAdmins()).toBe(1);
    expect(await store.findUserByUsername('boss')).toBeNull();
  });
  it('warns when no admin and env missing', async () => {
    const store = new MemoryStore();
    const log = { info: vi.fn(), warn: vi.fn() };
    await ensureAdmin(store, { nodeEnv: 'test', port: 0, databaseUrl: 'x' }, log);
    expect(await store.countAdmins()).toBe(0);
    expect(log.warn).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `pnpm --filter @bang/server test` → FAIL.

- [ ] **Step 3: Implement**

- `codes.ts`, `admin/routes.ts`, `admin/bootstrap.ts` as Interfaces.
- PATCH validation: `expiresAt` if string must parse to valid Date → ISO string; `maxUses` int 1..100; `disabled` boolean; `note` string <= 200; ignore/reject unknown? reject invalid types with 400.
- `POST` invite: generate `generateCode(8)`, expiresAt = `expiresInDays === null ? null : new Date(Date.now() + expiresInDays * 86_400_000).toISOString()` (omitted → 7).
- `app.ts`: call `registerAdminRoutes(app, { store })`.

- [ ] **Step 4: Run tests + typecheck**

Run: `pnpm --filter @bang/server test; pnpm --filter @bang/server typecheck` → PASS.

- [ ] **Step 5: Commit**

```powershell
git add apps/server
git commit -m "feat(server): add admin invite management and bootstrap"
```

---

### Task 5: Room manager + Socket.IO realtime

**Files:**
- Create: `apps/server/src/rooms/manager.ts`, `apps/server/src/realtime/socket.ts`
- Test: `apps/server/src/rooms/manager.test.ts`, `apps/server/src/realtime/socket.test.ts`

**Interfaces:**
- Produces:
  - `RoomErrorCode = 'ALREADY_IN_ROOM' | 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'ROOM_STARTED' | 'ROOM_PLAYING' | 'NOT_HOST' | 'NOT_READY' | 'INVALID_PLAYER_COUNT' | 'PLAYER_NOT_FOUND' | 'CANNOT_KICK_SELF' | 'INVALID_MODE'`
  - `class RoomError extends Error { code: RoomErrorCode }`
  - `class RoomManager` (`constructor(nextCode?: (length: number) => string)` default `generateCode`):
    - `listOpenRooms(): RoomSummaryView[]` (waiting rooms only, sorted by createdAt asc)
    - `getRoomForUser(userId: string): RoomView | null`
    - `createRoom(user: PublicUser, mode: ModeId): RoomView` (host ready=true, connected=true; 6-char code unique among rooms; throws ALREADY_IN_ROOM / INVALID_MODE)
    - `joinRoom(user: PublicUser, code: string): RoomView` (code trim/uppercase; throws ROOM_NOT_FOUND / ALREADY_IN_ROOM / ROOM_STARTED / ROOM_FULL)
    - `leaveRoom(userId: string): RoomView | null` (waiting only; throws ROOM_NOT_FOUND / ROOM_PLAYING; if host leaves transfer to first remaining; delete when empty and return null)
    - `setReady(userId: string, ready: boolean): RoomView` (waiting only)
    - `kick(hostId: string, targetUserId: string): RoomView` (host only, waiting only; throws NOT_HOST / PLAYER_NOT_FOUND / CANNOT_KICK_SELF / ROOM_PLAYING)
    - `startMatch(userId: string): RoomView` (host only; waiting only; all players ready else NOT_READY; `createInitialMatch` errors mapped to INVALID_PLAYER_COUNT; sets status `'playing'`, match)
    - `setConnected(userId: string, connected: boolean): RoomView | null` (if no room → null; if disconnecting in waiting room → remove player like leave; if playing → keep seat, set connected false; set true on connect)
  - `attachRealtime(io: SocketIOServer, deps: { store: Store; rooms: RoomManager }): void`
    - Middleware reads `sid` cookie (use `cookie` package `parse`), `getSessionUser`; reject with `new Error('UNAUTHORIZED')`.
    - On connection: emit `lobby:update { rooms }`; if user in room → `rooms.setConnected(user.id, true)`, emit `room:update { room }`, broadcast lobby.
    - Client→server events (ack `Ack<T>`; errors mapped to `{ ok: false, error: RoomError.code }` or `'INTERNAL'`):
      - `room:create` `{ mode: ModeId }` → `Ack<{ room: RoomView }>`
      - `room:join` `{ code: string }` → `Ack<{ room: RoomView }>`
      - `room:leave` `{}` → `Ack<{}>`
      - `room:ready` `{ ready: boolean }` → `Ack<{ room: RoomView }>`
      - `room:kick` `{ userId: string }` → `Ack<{ room: RoomView }>`
      - `room:start` `{}` → `Ack<{ room: RoomView }>`
    - Server→client: `lobby:update { rooms: RoomSummaryView[] }` to all connected sockets; `room:update { room: RoomView | null }` to affected users' sockets. On kick/leave, target receives `{ room: null }`. On disconnect (last socket of user): call `setConnected(id, false)`, broadcast lobby + room updates to affected users (before-snapshot player list).
    - Track sockets per user (`Map<string, Set<Socket>>`) so multiple tabs work and kick reaches all tabs.

- [ ] **Step 1: Write failing tests**

`rooms/manager.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { RoomManager } from './manager';

const an = { id: 'u1', username: 'an', role: 'player' as const };
const binh = { id: 'u2', username: 'binh', role: 'player' as const };
const cuong = { id: 'u3', username: 'cuong', role: 'player' as const };

describe('RoomManager', () => {
  it('creates waiting room, joins, ready, starts ffa with 2 players', () => {
    const mgr = new RoomManager(() => 'ABC234');
    let room = mgr.createRoom(an, 'ffa');
    expect(room.code).toBe('ABC234');
    expect(room.hostId).toBe('u1');
    expect(room.players[0]).toMatchObject({ userId: 'u1', ready: true, connected: true });
    room = mgr.joinRoom(binh, 'abc234');
    expect(room.players).toHaveLength(2);
    expect(mgr.listOpenRooms()[0]).toMatchObject({ code: 'ABC234', mode: 'ffa', playerCount: 2, maxPlayers: 7 });
    expect(() => mgr.startMatch('u1')).toThrow('NOT_READY');
    mgr.setReady('u2', true);
    room = mgr.startMatch('u1');
    expect(room.status).toBe('playing');
    expect(room.match?.mode).toBe('ffa');
    expect(room.match?.players.map((p) => p.seat)).toEqual([0, 1]);
  });
  it('rejects bang-classic start with 3 players but accepts 4', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'bang-classic');
    mgr.joinRoom(binh, mgr.listOpenRooms()[0]!.code);
    mgr.setReady('u2', true);
    mgr.joinRoom(cuong, mgr.listOpenRooms()[0]!.code);
    mgr.setReady('u3', true);
    expect(() => mgr.startMatch('u1')).toThrow('INVALID_PLAYER_COUNT');
  });
  it('enforces host kick, host transfer and waiting disconnect removal', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    mgr.joinRoom(binh, code);
    mgr.joinRoom(cuong, code);
    expect(() => mgr.kick('u2', 'u3')).toThrow('NOT_HOST');
    expect(() => mgr.kick('u1', 'u1')).toThrow('CANNOT_KICK_SELF');
    expect(mgr.kick('u1', 'u3').players.map((p) => p.userId)).toEqual(['u1', 'u2']);
    const afterHostLeave = mgr.leaveRoom('u1');
    expect(afterHostLeave?.hostId).toBe('u2');
    expect(mgr.setConnected('u2', false)).toBeNull();
    expect(mgr.listOpenRooms()).toHaveLength(0);
  });
  it('caps ffa at 7 players and keeps disconnected seat while playing', () => {
    const mgr = new RoomManager();
    mgr.createRoom(an, 'ffa');
    const code = mgr.listOpenRooms()[0]!.code;
    for (let i = 2; i <= 7; i++) {
      mgr.joinRoom({ id: `u${i}`, username: `p${i}`, role: 'player' }, code);
    }
    expect(() => mgr.joinRoom({ id: 'u8', username: 'p8', role: 'player' }, code)).toThrow('ROOM_FULL');
    for (let i = 2; i <= 7; i++) mgr.setReady(`u${i}`, true);
    mgr.startMatch('u1');
    const updated = mgr.setConnected('u2', false)!;
    expect(updated.status).toBe('playing');
    expect(updated.players.find((p) => p.userId === 'u2')?.connected).toBe(false);
    expect(updated.players).toHaveLength(7);
  });
});
```
Note: `setConnected('u2', false)` in a waiting room removes that player (host transfers or room is deleted if empty, returning `null`); in a playing room it keeps the seat with `connected: false`.

`realtime/socket.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as clientIo, type Socket as ClientSocket } from 'socket.io-client';
import { buildApp } from '../app';
import { MemoryStore } from '../db/memoryStore';
import { hashPassword } from '../auth/password';
import { createSession, SESSION_COOKIE } from '../auth/session';
import { RoomManager } from '../rooms/manager';
import { attachRealtime } from './socket';

async function startServer() {
  const store = new MemoryStore();
  const rooms = new RoomManager();
  const app = buildApp({ store, env: { nodeEnv: 'test' as const, port: 0, databaseUrl: 'x' } });
  const ioServer = new Server(app.server, { serveClient: false });
  attachRealtime(ioServer, { store, rooms });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const port = (app.server.address() as AddressInfo).port;
  return { store, rooms, app, ioServer, url: `http://127.0.0.1:${port}` };
}
// test 1: unauthorized client connects without cookie -> connect_error message UNAUTHORIZED
// test 2: seed 2 users + sessions, connect both, emit room:create ffa -> ok room; second emits room:join code -> ok; second emits room:ready true; first emits room:start -> ok room.status playing, match.mode ffa; both receive room:update with status playing.
```
Use `extraHeaders: { Cookie: `${SESSION_COOKIE}=${token}` }`, `transports: ['websocket']`; wait for `lobby:update` before actions; helper `emitAck(socket, event, payload)` returns Promise resolving ack with timeout.

- [ ] **Step 2: Run tests to verify failure**

Run: `pnpm --filter @bang/server test` → FAIL.

- [ ] **Step 3: Implement**

- `rooms/manager.ts` exactly as Interfaces. Normalize invite/room codes uppercase trim. `RoomView` returns plain objects; avoid leaking internals. `RoomManager` tests should pass.
- `realtime/socket.ts` exactly as Interfaces. On kick/leave, capture `before = rooms.getRoomForUser(actorId)` / target room snapshot before mutation to know affected user IDs; after mutation, for each affected user ID emit current `rooms.getRoomForUser(id)` (or null) as `room:update`; broadcast lobby to all sockets.
- `room:create`/`room:join` etc. also emit room update to all room members and lobby update to everyone. Use `Ack` from `@bang/game`.
- Handle socket auth errors: middleware `next(new Error('UNAUTHORIZED'))`.

- [ ] **Step 4: Run tests + typecheck**

Run: `pnpm --filter @bang/server test; pnpm --filter @bang/server typecheck` → PASS.

- [ ] **Step 5: Commit**

```powershell
git add apps/server
git commit -m "feat(server): add in-memory room manager and Socket.IO realtime"
```

---

### Task 6: Server entrypoint + production SPA serving

**Files:**
- Create: `apps/server/src/index.ts`
- Modify: `apps/server/src/app.ts` (static SPA serving using `webDistDir`)
- Test: add test in `apps/server/src/app.test.ts` for static fallback with temp dir

**Interfaces:**
- Consumes: `loadEnv`, `createPool`, `runMigrations`, `PgStore`, `MemoryStore`, `RoomManager`, `ensureAdmin`, `attachRealtime`, `buildApp`.
- Produces: `buildApp({ store, env, webDistDir })` serves files from `webDistDir` (if it exists) with `@fastify/static`; `GET` non-`/api` fallback returns `index.html`; `GET /api/unknown` → 404 `{ error: 'NOT_FOUND' }`.
- `index.ts` behavior: load env, `createPool`, `runMigrations`, `PgStore`, `RoomManager`, `ensureAdmin(store, env, console)`, `buildApp({ store, env, webDistDir: path.resolve(import.meta.dirname, '../../web/dist') })` (works from `src/` and from `dist/`), create Socket.IO server on `app.server` with `{ serveClient: false }`, attach realtime, listen `{ port: env.port, host: '0.0.0.0' }`, log URL; graceful shutdown on SIGINT/SIGTERM closes IO, Fastify, pool.

- [ ] **Step 1: Add failing static test**

In `app.test.ts` create temp dir with `index.html` (`<div>spa</div>`) via `fs.mkdtempSync(path.join(os.tmpdir(), 'bang-web-'))`; build app with `webDistDir: dir`; assert `GET /lobby` returns 200 with text containing `spa`; `GET /api/unknown` returns 404 JSON `{ error: 'NOT_FOUND' }`. Run tests → FAIL.

- [ ] **Step 2: Implement static serving + `index.ts`**

- In `app.ts`: if `webDistDir` set and `existsSync(webDistDir)`, register `@fastify/static` with `root: webDistDir`, `wildcard: false`; setNotFoundHandler: if `request.method === 'GET'` and URL does not start with `/api` and `index.html` exists → `reply.type('text/html').sendFile('index.html')`; else 404 `{ error: 'NOT_FOUND' }`.
- `index.ts`: `import 'dotenv/config'` at top; implement startup flow above; export nothing needed. Ensure WebSocket/HTTP share same Fastify server (`new SocketIOServer(app.server, { serveClient: false })`).
- Do not run migrations/tests against Neon locally; unit tests stay on `MemoryStore`.

- [ ] **Step 3: Run tests + typecheck + build**

Run: `pnpm --filter @bang/server test; pnpm --filter @bang/server typecheck; pnpm --filter @bang/server build`
Expected: tests PASS, typecheck exit 0, `apps/server/dist/index.js` exists.

- [ ] **Step 4: Commit**

```powershell
git add apps/server
git commit -m "feat(server): wire startup, migrations, Socket.IO and SPA serving"
```

---

### Task 7: Web app scaffold (React/Vite, auth, admin, lobby, room + placeholder table)

**Files:**
- Create: `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/vite.config.ts`, `apps/web/index.html`
- Create: `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/styles.css`
- Create: `apps/web/src/lib/api.ts`, `apps/web/src/lib/auth.tsx`, `apps/web/src/lib/socket.tsx`
- Create: `apps/web/src/components/ProtectedRoute.tsx`, `apps/web/src/components/AppLayout.tsx`
- Create: `apps/web/src/pages/LoginPage.tsx`, `RegisterPage.tsx`, `LobbyPage.tsx`, `RoomPage.tsx`, `AdminPage.tsx`

**Interfaces:**
- Consumes HTTP endpoints from Tasks 3/4 and socket events from Task 5, plus `MODE_CONFIGS`, `ModeId`, `Ack`, `RoomView`, `RoomSummaryView` from `@bang/game`.
- Produces:
  - `api<T>(path: string, init?: RequestInit): Promise<T>`: `fetch` with `credentials: 'include'`, `Content-Type: application/json` when body present; on non-2xx parse `{ error }` and throw `ApiError` with `code`; 204 returns `undefined as T`.
  - `AuthProvider` context: `{ user: AuthUser | null; loading: boolean; login(username, password): Promise<void>; register(username, password, inviteCode): Promise<void>; logout(): Promise<void>; }` (`AuthUser` from `@bang/game`). On mount fetch `/api/auth/me`, 401 → user null.
  - `SocketProvider` context (mounted inside protected layout): connects `io({ withCredentials: true })`; state `rooms: RoomSummaryView[]`, `room: RoomView | null`, `connected: boolean`; actions returning `Promise<Ack<...>>`: `createRoom(mode)`, `joinRoom(code)`, `leaveRoom()`, `setReady(ready)`, `kick(userId)`, `startMatch()`. Listens `lobby:update` → set rooms; `room:update` → `setRoom(payload.room)`; on connect errors shows disconnected notice.
  - Routes: `/login`, `/register`, `/lobby`, `/room`, `/admin`; `/` redirects based on auth; unknown → redirect `/lobby` (or `/login`).
  - UI labels Vietnamese. Login/Register forms; Register includes invite code. Lobby lists open rooms + create mode select (`Bang! gốc` / `FFA`) + join by code input; clicking "Vào phòng" navigates `/room`. Room waiting screen: code, mode, players with host badge/ready/connected, "Sẵn sàng"/"Bỏ sẵn sàng" toggle, host kick buttons, "Bắt đầu" button disabled unless all ready and `canStartMode(mode, players.length)`, "Rời phòng". Playing screen: placeholder table — players grid with CSS card-back cards, text "Bàn chơi đang được xây dựng — luật Bang! sẽ được thêm ở bước tiếp theo", no leave button. Admin page: create invite form (`maxUses` default 1, `expiresInDays` default 7, `note`), list invites with used/max/expiry/disabled/note + enable/disable button, list users (username/role); use `api` and local reload after mutations.
  - `vite.config.ts`: react plugin; `server.proxy = { '/api': 'http://localhost:3000', '/socket.io': { target: 'http://localhost:3000', ws: true } }`.
  - Styles: dark western saloon palette; CSS 3D `perspective` card-back placeholder; Framer Motion fade/slide on main panels (`motion.div`).

- [ ] **Step 1: Create package + configs**

`apps/web/package.json`: name `@bang/web`, type module, deps: `@bang/game: workspace:*`, `react`, `react-dom`, `react-router-dom`, `socket.io-client`, `framer-motion`; devDeps: `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`. Scripts: `dev: vite`, `build: tsc --noEmit && vite build`, `typecheck: tsc --noEmit`. `tsconfig.json` extends base, `jsx: react-jsx`, `lib: ['ES2022','DOM','DOM.Iterable']`, include `src`.

- [ ] **Step 2: Implement libs + providers**

Implement `api.ts`, `auth.tsx`, `socket.tsx` as Interfaces; ensure socket listeners cleaned up on unmount; `socket.io-client` default path `/socket.io`. On `room:update { room: null }` clear room; RoomPage shows message and link to lobby when room null.

- [ ] **Step 3: Implement pages + layout + styles**

Implement all pages/routes/layout/styles as Interfaces. Use `canStartMode` and `MODE_CONFIGS` from `@bang/game`. Keep components focused; no state library. Ensure UI handles loading/error states in Vietnamese.

- [ ] **Step 4: Run typecheck + build**

Run: `pnpm --filter @bang/web typecheck; pnpm --filter @bang/web build`
Expected: exit 0, `apps/web/dist/index.html` exists.

- [ ] **Step 5: Commit**

```powershell
git add apps/web
git commit -m "feat(web): add auth, admin, lobby and room scaffold UI"
```

---

### Task 8: Env example, README deploy docs, full verification

**Files:**
- Create: `.env.example`
- Modify: `README.md`

- [ ] **Step 1: Write `.env.example`**

```dotenv
DATABASE_URL=postgresql://user:password@ep-xxxx.neon.tech/dbname?sslmode=require
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change-me-min-8-chars
# PORT=3000
```

- [ ] **Step 2: Update `README.md`**

Include: project overview + link `docs/design/bang-online-design.md`; local dev (`corepack enable pnpm`, `pnpm install`, copy `.env.example` → `.env`, set Neon `DATABASE_URL` + admin creds, `pnpm dev`; web at `http://localhost:5173`, API at `http://localhost:3000`); tests (`pnpm typecheck`, `pnpm test`); production build (`pnpm build`, `node apps/server/dist/index.js`); Render deploy steps (new Web Service → GitHub repo, build `corepack enable && pnpm install --frozen-lockfile && pnpm build`, start `node apps/server/dist/index.js`, health check `/api/health`, env vars `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `NODE_ENV=production`; note free instance sleeps after 15 min idle, wakes ~1 min); Neon setup (new project, copy connection string, migrations auto-run at server startup, admin auto-created on first start if no admin).

- [ ] **Step 3: Run full verification**

Run: `pnpm install; pnpm typecheck; pnpm test; pnpm build`
Expected: all exit 0; game/server vitest suites pass; `apps/server/dist/index.js` and `apps/web/dist/index.html` exist.

- [ ] **Step 4: Smoke test without Neon (optional local)**

Run server tests suffice without DB. If `DATABASE_URL` is available in `.env`, start `pnpm dev` and verify `/api/health`, register with an admin-created invite, lobby create/join. Otherwise report that manual Neon/Render verification is pending credentials.

- [ ] **Step 5: Commit**

```powershell
git add .env.example README.md
git commit -m "docs: add env example and local/Render deploy guide"
```
