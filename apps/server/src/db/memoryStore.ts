import { randomUUID } from 'node:crypto';
import type {
  AccountChangeResult,
  InviteCode,
  PublicUser,
  RedeemResult,
  Store,
  User,
  UserRole,
} from './store';

interface SessionRecord {
  userId: string;
  expiresAt: string;
}

function toPublicUser(user: User): PublicUser {
  return { id: user.id, username: user.username, role: user.role };
}

function cloneInvite(invite: InviteCode): InviteCode {
  return { ...invite };
}

export class MemoryStore implements Store {
  private readonly users = new Map<string, User>();
  private readonly userIdsByName = new Map<string, string>();
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly invites = new Map<string, InviteCode>();
  private readonly inviteIdsByCode = new Map<string, string>();

  async createUser(input: { username: string; passwordHash: string; role: UserRole }): Promise<User> {
    if (this.userIdsByName.has(input.username)) {
      throw new Error('USERNAME_TAKEN');
    }
    const user: User = {
      id: randomUUID(),
      username: input.username,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: new Date().toISOString(),
      usernameChangedAt: null,
      passwordChangedAt: null,
    };
    this.users.set(user.id, user);
    this.userIdsByName.set(user.username, user.id);
    return { ...user };
  }

  async findUserByUsername(username: string): Promise<User | null> {
    const id = this.userIdsByName.get(username);
    if (!id) return null;
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async findUserById(id: string): Promise<User | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async countAdmins(): Promise<number> {
    let count = 0;
    for (const user of this.users.values()) {
      if (user.role === 'admin') count += 1;
    }
    return count;
  }

  async listUsers(): Promise<PublicUser[]> {
    return [...this.users.values()].map(toPublicUser);
  }

  async createSession(input: { tokenHash: string; userId: string; expiresAt: string }): Promise<void> {
    this.sessions.set(input.tokenHash, { userId: input.userId, expiresAt: input.expiresAt });
  }

  async findSession(tokenHash: string): Promise<{ user: PublicUser; expiresAt: string } | null> {
    const session = this.sessions.get(tokenHash);
    if (!session) return null;
    const user = this.users.get(session.userId);
    if (!user) return null;
    return { user: toPublicUser(user), expiresAt: session.expiresAt };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  async changeUsername(input: { userId: string; expectedPasswordHash: string; username: string; now: string; cooldownMs: number }): Promise<AccountChangeResult> {
    const user = this.users.get(input.userId);
    if (!user) return 'not_found';
    if (user.passwordHash !== input.expectedPasswordHash) return 'password_changed';
    if (user.usernameChangedAt && Date.parse(input.now) < Date.parse(user.usernameChangedAt) + input.cooldownMs) return 'cooldown';
    const existingId = this.userIdsByName.get(input.username);
    if (existingId && existingId !== user.id) return 'username_taken';
    this.userIdsByName.delete(user.username);
    user.username = input.username;
    user.usernameChangedAt = input.now;
    this.userIdsByName.set(user.username, user.id);
    return 'updated';
  }

  async changePassword(input: { userId: string; expectedPasswordHash: string; passwordHash: string; currentSessionTokenHash: string; now: string; cooldownMs: number }): Promise<{ result: AccountChangeResult; revokedSessionTokenHashes: string[] }> {
    const user = this.users.get(input.userId);
    if (!user) return { result: 'not_found', revokedSessionTokenHashes: [] };
    if (user.passwordHash !== input.expectedPasswordHash) return { result: 'password_changed', revokedSessionTokenHashes: [] };
    if (user.passwordChangedAt && Date.parse(input.now) < Date.parse(user.passwordChangedAt) + input.cooldownMs) {
      return { result: 'cooldown', revokedSessionTokenHashes: [] };
    }
    const revokedSessionTokenHashes: string[] = [];
    for (const [tokenHash, session] of this.sessions) {
      if (session.userId === user.id && tokenHash !== input.currentSessionTokenHash) {
        this.sessions.delete(tokenHash);
        revokedSessionTokenHashes.push(tokenHash);
      }
    }
    user.passwordHash = input.passwordHash;
    user.passwordChangedAt = input.now;
    return { result: 'updated', revokedSessionTokenHashes };
  }

  async createInvite(input: {
    code: string;
    maxUses: number;
    expiresAt: string | null;
    note: string;
    createdBy: string | null;
  }): Promise<InviteCode> {
    const code = input.code.trim().toUpperCase();
    if (this.inviteIdsByCode.has(code)) {
      throw new Error('INVITE_CODE_EXISTS');
    }
    const invite: InviteCode = {
      id: randomUUID(),
      code,
      maxUses: input.maxUses,
      usedCount: 0,
      expiresAt: input.expiresAt,
      disabled: false,
      note: input.note,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
    };
    this.invites.set(invite.id, invite);
    this.inviteIdsByCode.set(invite.code, invite.id);
    return cloneInvite(invite);
  }

  async listInvites(): Promise<InviteCode[]> {
    return [...this.invites.values()].map(cloneInvite);
  }

  async findInviteById(id: string): Promise<InviteCode | null> {
    const invite = this.invites.get(id);
    return invite ? cloneInvite(invite) : null;
  }

  async updateInvite(
    id: string,
    patch: { maxUses?: number; expiresAt?: string | null; disabled?: boolean; note?: string },
  ): Promise<InviteCode | null> {
    const invite = this.invites.get(id);
    if (!invite) return null;
    if (patch.maxUses !== undefined) invite.maxUses = patch.maxUses;
    if (patch.expiresAt !== undefined) invite.expiresAt = patch.expiresAt;
    if (patch.disabled !== undefined) invite.disabled = patch.disabled;
    if (patch.note !== undefined) invite.note = patch.note;
    return cloneInvite(invite);
  }

  async redeemInviteAndCreateUser(input: {
    code: string;
    username: string;
    passwordHash: string;
    now: string;
  }): Promise<RedeemResult> {
    const code = input.code.trim().toUpperCase();
    const inviteId = this.inviteIdsByCode.get(code);
    const invite = inviteId ? this.invites.get(inviteId) : undefined;

    if (!invite || invite.disabled) {
      return { ok: false, reason: 'invite_invalid' };
    }
    if (invite.usedCount >= invite.maxUses) {
      return { ok: false, reason: 'invite_exhausted' };
    }
    if (invite.expiresAt && new Date(invite.expiresAt).getTime() <= new Date(input.now).getTime()) {
      return { ok: false, reason: 'invite_expired' };
    }
    if (this.userIdsByName.has(input.username)) {
      return { ok: false, reason: 'username_taken' };
    }

    const user: User = {
      id: randomUUID(),
      username: input.username,
      passwordHash: input.passwordHash,
      role: 'player',
      createdAt: new Date().toISOString(),
      usernameChangedAt: null,
      passwordChangedAt: null,
    };
    this.users.set(user.id, user);
    this.userIdsByName.set(user.username, user.id);
    invite.usedCount += 1;
    return { ok: true, user: { ...user } };
  }
}
