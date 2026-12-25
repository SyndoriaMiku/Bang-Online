import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type {
  AccountChangeResult,
  InviteCode,
  PublicUser,
  RedeemResult,
  Store,
  User,
  UserRole,
} from './store';

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    username: String(row.username),
    passwordHash: String(row.password_hash),
    role: row.role as UserRole,
    createdAt: toIso(row.created_at as Date | string),
    usernameChangedAt: row.username_changed_at ? toIso(row.username_changed_at as Date | string) : null,
    passwordChangedAt: row.password_changed_at ? toIso(row.password_changed_at as Date | string) : null,
  };
}

function mapPublicUser(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    username: String(row.username),
    role: row.role as UserRole,
  };
}

function mapInvite(row: Record<string, unknown>): InviteCode {
  return {
    id: String(row.id),
    code: String(row.code),
    maxUses: Number(row.max_uses),
    usedCount: Number(row.used_count),
    expiresAt: row.expires_at ? toIso(row.expires_at as Date | string) : null,
    disabled: Boolean(row.disabled),
    note: String(row.note),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: toIso(row.created_at as Date | string),
  };
}

export class PgStore implements Store {
  constructor(private readonly pool: Pool) {}

  async createUser(input: { username: string; passwordHash: string; role: UserRole }): Promise<User> {
    try {
      const result = await this.pool.query(
        `INSERT INTO users (id, username, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [randomUUID(), input.username, input.passwordHash, input.role],
      );
      return mapUser(result.rows[0]!);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new Error('USERNAME_TAKEN');
      }
      throw error;
    }
  }

  async findUserByUsername(username: string): Promise<User | null> {
    const result = await this.pool.query('SELECT * FROM users WHERE username = $1', [username]);
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async findUserById(id: string): Promise<User | null> {
    const result = await this.pool.query('SELECT * FROM users WHERE id = $1', [id]);
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async countAdmins(): Promise<number> {
    const result = await this.pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM users WHERE role = 'admin'",
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  async listUsers(): Promise<PublicUser[]> {
    const result = await this.pool.query('SELECT id, username, role FROM users ORDER BY created_at ASC');
    return result.rows.map(mapPublicUser);
  }

  async createSession(input: { tokenHash: string; userId: string; expiresAt: string }): Promise<void> {
    await this.pool.query(
      'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [input.tokenHash, input.userId, input.expiresAt],
    );
  }

  async findSession(tokenHash: string): Promise<{ user: PublicUser; expiresAt: string } | null> {
    const result = await this.pool.query(
      `SELECT u.id, u.username, u.role, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1`,
      [tokenHash],
    );
    const row = result.rows[0];
    if (!row) return null;
    return { user: mapPublicUser(row), expiresAt: toIso(row.expires_at) };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }

  async changeUsername(input: { userId: string; expectedPasswordHash: string; username: string; now: string; cooldownMs: number }): Promise<AccountChangeResult> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [input.userId]);
      const user = result.rows[0] ? mapUser(result.rows[0]) : null;
      if (!user) {
        await client.query('ROLLBACK');
        return 'not_found';
      }
      if (user.passwordHash !== input.expectedPasswordHash) {
        await client.query('ROLLBACK');
        return 'password_changed';
      }
      if (user.usernameChangedAt && Date.parse(input.now) < Date.parse(user.usernameChangedAt) + input.cooldownMs) {
        await client.query('ROLLBACK');
        return 'cooldown';
      }
      const updated = await client.query(
        'UPDATE users SET username = $1, username_changed_at = $2 WHERE id = $3 RETURNING id',
        [input.username, input.now, input.userId],
      );
      if (!updated.rows[0]) {
        await client.query('ROLLBACK');
        return 'not_found';
      }
      await client.query('COMMIT');
      return 'updated';
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if ((error as { code?: string }).code === '23505') return 'username_taken';
      throw error;
    } finally {
      client.release();
    }
  }

  async changePassword(input: { userId: string; expectedPasswordHash: string; passwordHash: string; currentSessionTokenHash: string; now: string; cooldownMs: number }): Promise<{ result: AccountChangeResult; revokedSessionTokenHashes: string[] }> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [input.userId]);
      const user = result.rows[0] ? mapUser(result.rows[0]) : null;
      if (!user) {
        await client.query('ROLLBACK');
        return { result: 'not_found', revokedSessionTokenHashes: [] };
      }
      if (user.passwordHash !== input.expectedPasswordHash) {
        await client.query('ROLLBACK');
        return { result: 'password_changed', revokedSessionTokenHashes: [] };
      }
      if (user.passwordChangedAt && Date.parse(input.now) < Date.parse(user.passwordChangedAt) + input.cooldownMs) {
        await client.query('ROLLBACK');
        return { result: 'cooldown', revokedSessionTokenHashes: [] };
      }
      const updated = await client.query(
        'UPDATE users SET password_hash = $1, password_changed_at = $2 WHERE id = $3 RETURNING id',
        [input.passwordHash, input.now, input.userId],
      );
      if (!updated.rows[0]) {
        await client.query('ROLLBACK');
        return { result: 'not_found', revokedSessionTokenHashes: [] };
      }
      const deleted = await client.query<{ token_hash: string }>(
        'DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2 RETURNING token_hash',
        [input.userId, input.currentSessionTokenHash],
      );
      await client.query('COMMIT');
      return { result: 'updated', revokedSessionTokenHashes: deleted.rows.map((row) => row.token_hash) };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async createInvite(input: {
    code: string;
    maxUses: number;
    expiresAt: string | null;
    note: string;
    createdBy: string | null;
  }): Promise<InviteCode> {
    const result = await this.pool.query(
      `INSERT INTO invite_codes (id, code, max_uses, expires_at, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [randomUUID(), input.code, input.maxUses, input.expiresAt, input.note, input.createdBy],
    );
    return mapInvite(result.rows[0]!);
  }

  async listInvites(): Promise<InviteCode[]> {
    const result = await this.pool.query('SELECT * FROM invite_codes ORDER BY created_at DESC');
    return result.rows.map(mapInvite);
  }

  async findInviteById(id: string): Promise<InviteCode | null> {
    const result = await this.pool.query('SELECT * FROM invite_codes WHERE id = $1', [id]);
    return result.rows[0] ? mapInvite(result.rows[0]) : null;
  }

  async updateInvite(
    id: string,
    patch: { maxUses?: number; expiresAt?: string | null; disabled?: boolean; note?: string },
  ): Promise<InviteCode | null> {
    const sets: string[] = [];
    const values: unknown[] = [];
    if (patch.maxUses !== undefined) {
      values.push(patch.maxUses);
      sets.push(`max_uses = $${values.length}`);
    }
    if (patch.expiresAt !== undefined) {
      values.push(patch.expiresAt);
      sets.push(`expires_at = $${values.length}`);
    }
    if (patch.disabled !== undefined) {
      values.push(patch.disabled);
      sets.push(`disabled = $${values.length}`);
    }
    if (patch.note !== undefined) {
      values.push(patch.note);
      sets.push(`note = $${values.length}`);
    }
    if (sets.length === 0) return this.findInviteById(id);

    values.push(id);
    const result = await this.pool.query(
      `UPDATE invite_codes SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    return result.rows[0] ? mapInvite(result.rows[0]) : null;
  }

  async redeemInviteAndCreateUser(input: {
    code: string;
    username: string;
    passwordHash: string;
    now: string;
  }): Promise<RedeemResult> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const inviteResult = await client.query(
        'SELECT * FROM invite_codes WHERE code = $1 FOR UPDATE',
        [input.code.trim().toUpperCase()],
      );
      const inviteRow = inviteResult.rows[0];
      const invite = inviteRow ? mapInvite(inviteRow) : null;

      if (!invite || invite.disabled) {
        await client.query('ROLLBACK');
        return { ok: false, reason: 'invite_invalid' };
      }
      if (invite.usedCount >= invite.maxUses) {
        await client.query('ROLLBACK');
        return { ok: false, reason: 'invite_exhausted' };
      }
      if (invite.expiresAt && new Date(invite.expiresAt).getTime() <= new Date(input.now).getTime()) {
        await client.query('ROLLBACK');
        return { ok: false, reason: 'invite_expired' };
      }

      const existing = await client.query('SELECT id FROM users WHERE username = $1', [input.username]);
      if (existing.rows[0]) {
        await client.query('ROLLBACK');
        return { ok: false, reason: 'username_taken' };
      }

      const userResult = await client.query(
        `INSERT INTO users (id, username, password_hash, role)
         VALUES ($1, $2, $3, 'player')
         RETURNING *`,
        [randomUUID(), input.username, input.passwordHash],
      );
      const user = mapUser(userResult.rows[0]!);

      await client.query('UPDATE invite_codes SET used_count = used_count + 1 WHERE id = $1', [invite.id]);
      await client.query('INSERT INTO invite_redemptions (invite_id, user_id) VALUES ($1, $2)', [
        invite.id,
        user.id,
      ]);
      await client.query('COMMIT');
      return { ok: true, user };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if ((error as { code?: string }).code === '23505') {
        return { ok: false, reason: 'username_taken' };
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
