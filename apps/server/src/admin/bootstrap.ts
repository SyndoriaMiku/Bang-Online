import type { AppEnv } from '../env';
import type { Store } from '../db/store';
import { hashPassword } from '../auth/password';
import { isValidPassword, isValidUsername } from '../validation';

export interface LoggerLike {
  info(message: string): void;
  warn(message: string): void;
}

export async function ensureAdmin(
  store: Store,
  env: AppEnv,
  log: LoggerLike = console,
): Promise<void> {
  if ((await store.countAdmins()) > 0) {
    return;
  }
  if (!env.adminUsername || !env.adminPassword) {
    log.warn('No admin user exists; set ADMIN_USERNAME and ADMIN_PASSWORD to create one.');
    return;
  }
  if (!isValidUsername(env.adminUsername) || !isValidPassword(env.adminPassword)) {
    throw new Error('Invalid ADMIN_USERNAME/ADMIN_PASSWORD');
  }
  const passwordHash = await hashPassword(env.adminPassword);
  const user = await store.createUser({
    username: env.adminUsername,
    passwordHash,
    role: 'admin',
  });
  log.info(`Created admin user ${user.username}`);
}
