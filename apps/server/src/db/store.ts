export type UserRole = 'admin' | 'player';

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
  usernameChangedAt: string | null;
  passwordChangedAt: string | null;
}

export interface PublicUser {
  id: string;
  username: string;
  role: UserRole;
}

export interface InviteCode {
  id: string;
  code: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  disabled: boolean;
  note: string;
  createdBy: string | null;
  createdAt: string;
}

export type RedeemFailure =
  | 'invite_invalid'
  | 'invite_exhausted'
  | 'invite_expired'
  | 'username_taken';

export type RedeemResult =
  | { ok: true; user: User }
  | { ok: false; reason: RedeemFailure };

export type AccountChangeResult = 'updated' | 'not_found' | 'password_changed' | 'cooldown' | 'username_taken';

export interface Store {
  createUser(input: { username: string; passwordHash: string; role: UserRole }): Promise<User>;
  findUserByUsername(username: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  countAdmins(): Promise<number>;
  listUsers(): Promise<PublicUser[]>;
  createSession(input: { tokenHash: string; userId: string; expiresAt: string }): Promise<void>;
  findSession(tokenHash: string): Promise<{ user: PublicUser; expiresAt: string } | null>;
  deleteSession(tokenHash: string): Promise<void>;
  changeUsername(input: { userId: string; expectedPasswordHash: string; username: string; now: string; cooldownMs: number }): Promise<AccountChangeResult>;
  changePassword(input: { userId: string; expectedPasswordHash: string; passwordHash: string; currentSessionTokenHash: string; now: string; cooldownMs: number }): Promise<{ result: AccountChangeResult; revokedSessionTokenHashes: string[] }>;
  createInvite(input: {
    code: string;
    maxUses: number;
    expiresAt: string | null;
    note: string;
    createdBy: string | null;
  }): Promise<InviteCode>;
  listInvites(): Promise<InviteCode[]>;
  findInviteById(id: string): Promise<InviteCode | null>;
  updateInvite(
    id: string,
    patch: { maxUses?: number; expiresAt?: string | null; disabled?: boolean; note?: string },
  ): Promise<InviteCode | null>;
  redeemInviteAndCreateUser(input: {
    code: string;
    username: string;
    passwordHash: string;
    now: string;
  }): Promise<RedeemResult>;
}
