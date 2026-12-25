import { translate, type Language, type TranslationKey } from './i18n';

const AUTH_KEYS: Record<string, TranslationKey> = {
  INVALID_INPUT: 'error.auth.INVALID_INPUT',
  INVITE_INVALID: 'error.auth.INVITE_INVALID',
  INVITE_EXHAUSTED: 'error.auth.INVITE_EXHAUSTED',
  INVITE_EXPIRED: 'error.auth.INVITE_EXPIRED',
  USERNAME_TAKEN: 'error.auth.USERNAME_TAKEN',
  INVALID_CREDENTIALS: 'error.auth.INVALID_CREDENTIALS',
  UNAUTHORIZED: 'error.auth.UNAUTHORIZED',
  PASSWORD_MISMATCH: 'error.auth.PASSWORD_MISMATCH',
  ACCOUNT_COOLDOWN: 'error.auth.ACCOUNT_COOLDOWN',
  ACCOUNT_CHANGED: 'error.auth.ACCOUNT_CHANGED',
};

const ROOM_KEYS: Record<string, TranslationKey> = {
  ALREADY_IN_ROOM: 'error.room.ALREADY_IN_ROOM',
  ROOM_NOT_FOUND: 'error.room.ROOM_NOT_FOUND',
  ROOM_FULL: 'error.room.ROOM_FULL',
  ROOM_STARTED: 'error.room.ROOM_STARTED',
  ROOM_PLAYING: 'error.room.ROOM_PLAYING',
  NOT_HOST: 'error.room.NOT_HOST',
  NOT_READY: 'error.room.NOT_READY',
  INVALID_PLAYER_COUNT: 'error.room.INVALID_PLAYER_COUNT',
  PLAYER_NOT_FOUND: 'error.room.PLAYER_NOT_FOUND',
  CANNOT_KICK_SELF: 'error.room.CANNOT_KICK_SELF',
  INVALID_MODE: 'error.room.INVALID_MODE',
  INVALID_PACKS: 'error.room.INVALID_PACKS',
  GAME_NOT_ACTIVE: 'error.room.GAME_NOT_ACTIVE',
  ROOM_NOT_FINISHED: 'error.room.ROOM_NOT_FINISHED',
  DISCONNECTED: 'error.room.DISCONNECTED',
};

const GAME_KEYS: Record<string, TranslationKey> = {
  INVALID_ACTION: 'error.game.INVALID_ACTION',
  NOT_YOUR_TURN: 'error.game.NOT_YOUR_TURN',
  NOT_YOUR_PENDING: 'error.game.NOT_YOUR_PENDING',
  INVALID_TARGET: 'error.game.INVALID_TARGET',
  OUT_OF_RANGE: 'error.game.OUT_OF_RANGE',
  CARD_NOT_IN_HAND: 'error.game.CARD_NOT_IN_HAND',
  INVALID_DRAFT_PICK: 'error.game.INVALID_DRAFT_PICK',
  DRAFT_ALREADY_CHOSEN: 'error.game.DRAFT_ALREADY_CHOSEN',
  GAME_NOT_IN_DRAFT: 'error.game.GAME_NOT_IN_DRAFT',
  INSUFFICIENT_CHARACTERS: 'error.game.INSUFFICIENT_CHARACTERS',
  DUPLICATE_CARD_IN_PLAY: 'error.game.DUPLICATE_CARD_IN_PLAY',
  BANG_LIMIT: 'error.game.BANG_LIMIT',
  CARD_UNPLAYABLE: 'error.game.CARD_UNPLAYABLE',
  GAME_OVER: 'error.game.GAME_OVER',
  INVALID_CARD_ID: 'error.game.INVALID_CARD_ID',
  NO_BARREL: 'error.game.NO_BARREL',
  ALREADY_USED_BARREL: 'error.game.ALREADY_USED_BARREL',
  CANNOT_SID_HEAL: 'error.game.CANNOT_SID_HEAL',
  INVALID_CARDS: 'error.game.INVALID_CARDS',
  PENDING_MISMATCH: 'error.game.PENDING_MISMATCH',
};

const ADMIN_KEYS: Record<string, TranslationKey> = {
  FORBIDDEN: 'error.admin.FORBIDDEN',
  NOT_FOUND: 'error.admin.NOT_FOUND',
};

function lookup(keys: Record<string, TranslationKey>, code: string, language: Language): string | null {
  const key = keys[code];
  return key ? translate(language, key) : null;
}

export function authErrorMessage(code: string, language: Language = 'vi'): string {
  return lookup(AUTH_KEYS, code, language) ?? (code === 'INTERNAL' ? translate(language, 'error.INTERNAL') : translate(language, 'error.auth.fallback'));
}

export function roomErrorMessage(code: string, language: Language = 'vi'): string {
  return lookup(ROOM_KEYS, code, language) ?? (code === 'INTERNAL' ? translate(language, 'error.INTERNAL') : lookup(GAME_KEYS, code, language) ?? lookup(ADMIN_KEYS, code, language) ?? translate(language, 'error.room.fallback'));
}

export function gameErrorMessage(code: string, language: Language = 'vi'): string {
  return lookup(GAME_KEYS, code, language) ?? (code === 'INTERNAL' ? translate(language, 'error.INTERNAL') : lookup(ROOM_KEYS, code, language) ?? translate(language, 'error.game.fallback'));
}

export type UiErrorScope = 'auth' | 'room' | 'game' | 'login' | 'lobby' | 'adminInvite';

export function localizedErrorMessage(scope: UiErrorScope, code: string, language: Language): string {
  if (scope === 'login' && code === 'INVALID_INPUT') return translate(language, 'error.login.credentialsRequired');
  if (scope === 'lobby' && code === 'EMPTY_CODE') return translate(language, 'error.lobby.codeRequired');
  if (scope === 'adminInvite' && code === 'INVALID_INVITE') return translate(language, 'error.admin.invalidInvite');
  if (scope === 'auth' || scope === 'login') return authErrorMessage(code, language);
  if (scope === 'game') return gameErrorMessage(code, language);
  return roomErrorMessage(code, language);
}
