import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ALL_CHARACTERS, MODE_CONFIGS, type GameAction, type GameUpdatePayload, type RoomView } from '@bang/game';
import { basicStartRange, getModeLabel } from '../lib/cardPresentation';
import { localizedErrorMessage } from '../lib/errors';
import { useAuth } from '../lib/auth';
import { useLanguage } from '../lib/i18n';
import { useSocket } from '../lib/socket';
import { GameResult, GameTable } from '../components/game/GameTable';
import { CharacterCard } from '../components/game/CharacterCard';
import { RoomDeckPreview } from '../components/game/DeckPreview';

export function RoomPage() {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const { room, game, connected, leaveRoom, setReady, kick, startMatch, rematch, gameAction } = useSocket();
  const [errorState, setErrorState] = useState<{ scope: 'room' | 'game'; code: string } | null>(null);
  const error = errorState ? localizedErrorMessage(errorState.scope, errorState.code, language) : '';
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErrorState(null);
  }, [room?.id, game?.view.version]);

  if (!room) {
    return (
      <div className="not-in-room">
        <span className="eyebrow">{t('room.emptyEyebrow')}</span>
        <h1>{t('room.notSeated')}</h1>
        <p>{t('room.returnHint')}</p>
        <Link className="btn btn-primary" to="/lobby">{t('room.backLobby')}</Link>
      </div>
    );
  }

  async function runRoom<T>(operation: () => Promise<{ ok: boolean; error?: string } & T>): Promise<boolean> {
    setErrorState(null);
    setBusy(true);
    try {
      const result = await operation();
      if (!result.ok) {
        setErrorState({ scope: 'room', code: result.error ?? 'INTERNAL' });
        return false;
      }
      return true;
    } catch {
      setErrorState({ scope: 'room', code: 'DISCONNECTED' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendGameAction(action: GameAction): Promise<boolean> {
    setErrorState(null);
    setBusy(true);
    try {
      const result = await gameAction(action);
      if (!result.ok) {
        setErrorState({ scope: 'game', code: result.error });
        return false;
      }
      return true;
    } catch {
      setErrorState({ scope: 'game', code: 'DISCONNECTED' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (
      room &&
      room.status === 'playing' &&
      game?.view.phase !== 'finished' &&
      typeof window !== 'undefined' &&
      !window.confirm(t('room.leaveConfirm'))
    ) {
      return;
    }
    const ok = await runRoom(() => leaveRoom());
    if (ok) navigate('/lobby');
  }

  if (room.status === 'waiting') {
    return <WaitingRoom room={room} userId={user?.id ?? ''} connected={connected} busy={busy} error={error}
      onReady={(ready) => void runRoom(() => setReady(ready))}
      onKick={(id) => void runRoom(() => kick(id))}
      onStart={() => void runRoom(() => startMatch())}
      onLeave={() => void leave()} />;
  }

  if (!game) {
    return <div className="sync-screen"><span className="spinner"/><h1>{t('room.syncing')}</h1><p>{t('room.syncHint')}</p></div>;
  }

  if (game.view.phase === 'draft') {
    return <DraftView room={room} payload={game} busy={busy} error={error} onChoose={sendGameAction} />;
  }
  if (game.view.phase === 'finished') {
    return <GameResult room={room} view={game.view} userId={user?.id ?? ''} busy={busy} error={error}
      onRematch={() => void runRoom(() => rematch())}
      onLeave={() => void leave()} />;
  }

  return <GameTable room={room} payload={game} userId={user?.id ?? ''} connected={connected} error={error} busy={busy} onGameAction={sendGameAction} onLeave={() => void leave()} />;
}

function WaitingRoom({ room, userId, connected, busy, error, onReady, onKick, onStart, onLeave }: {
  room: RoomView;
  userId: string;
  connected: boolean;
  busy: boolean;
  error: string;
  onReady(ready: boolean): void;
  onKick(userId: string): void;
  onStart(): void;
  onLeave(): void;
}) {
  const { language, t } = useLanguage();
  const config = MODE_CONFIGS[room.mode];
  const limits = basicStartRange(room.mode, room.selectedPacks);
  const self = room.players.find((p) => p.userId === userId);
  const host = room.hostId === userId;
  const allReady = room.players.every((p) => p.ready);
  const enough = room.players.length >= limits.min && room.players.length <= limits.max;
  const readyCount = room.players.filter((p) => p.ready).length;

  return <motion.div className="waiting-screen stack" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
    <header className="room-banner panel"><div><span className="eyebrow">{t('room.waiting', { mode: getModeLabel(room.mode, language) })}</span><h1>{t('room.readyTitle')}</h1><p>{t('room.codeLabel')} <strong className="mono room-code-large">{room.code}</strong> {t('room.shareHint')}</p></div><div className="room-banner-stamp">♠</div></header>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="waiting-grid">
      <section className="panel waiting-roster"><header className="section-heading"><div><span className="eyebrow">{t('room.roster')}</span><h2>{t('room.playersAtTable', { count: room.players.length })}</h2></div><span className={`connection-pill ${connected ? 'is-online' : 'is-offline'}`}>{connected ? t('lobby.online') : t('nav.reconnecting')}</span></header>
        <div className="player-list">{room.players.map((player, index) => <div className="player-row" key={player.userId}><div className="player-main"><span className="seat-index">{String(index + 1).padStart(2, '0')}</span><span className={`status-dot ${player.connected ? 'online' : 'offline'}`} /><strong>{player.username}</strong>{player.userId === userId && <span className="badge">{t('room.you')}</span>}{player.userId === room.hostId && <span className="badge badge-host">{t('room.host')}</span>}</div><div className="player-status"><span className={player.ready ? 'badge badge-ready' : 'badge badge-waiting'}>{player.ready ? t('room.readyStatus') : t('room.waitingStatus')}</span>{host && player.userId !== userId && <button className="btn btn-quiet btn-small" disabled={busy} onClick={() => onKick(player.userId)}>{t('room.kick')}</button>}</div></div>)}</div>
        <div className="room-capacity-note">{t('room.capacity', { min: limits.min, max: limits.max })}</div>
      </section>
      <aside className="panel start-panel"><span className="eyebrow">{t('room.tableStatus')}</span><div className="ready-meter"><strong>{readyCount}</strong><span>/{room.players.length} {t('room.readyStatus').toLowerCase()}</span></div><div className="ready-track"><span style={{ width: `${room.players.length ? (readyCount / room.players.length) * 100 : 0}%` }} /></div>{!enough && <p className="room-warning">{t('room.capacityWarning', { min: limits.min, max: limits.max })}</p>}{host ? <button className="btn btn-primary btn-wide" disabled={busy || !connected || !allReady || !enough} onClick={onStart}>{t('room.start')}</button> : self && <button className={`btn ${self.ready ? 'btn-secondary' : 'btn-primary'} btn-wide`} disabled={busy || !connected} onClick={() => onReady(!self.ready)}>{self.ready ? t('room.unready') : t('room.ready')}</button>}<RoomDeckPreview selectedPacks={room.selectedPacks} wide /><button className="btn btn-quiet btn-wide" disabled={busy} onClick={onLeave}>{t('room.leave')}</button>{host && !allReady && <small className="hint">{t('room.waitAll')}</small>}</aside>
    </div>
  </motion.div>;
}

function DraftView({ room, payload, busy, error, onChoose }: {
  room: RoomView;
  payload: GameUpdatePayload;
  busy: boolean;
  error: string;
  onChoose(action: GameAction): Promise<boolean>;
}) {
  const { language, t } = useLanguage();
  const view = payload.view;
  const pickCount = MODE_CONFIGS[view.mode].draftPick;
  const [picked, setPicked] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const drafted = view.players.filter((player) => player.hasDrafted).length;
  const selectedDefinitions = picked.map((id) => ALL_CHARACTERS.find((character) => character.id === id)).filter((item) => item !== undefined);
  const draftHp = selectedDefinitions.length === 0 ? null : view.mode === 'bang-classic'
    ? selectedDefinitions[0]!.hp + (view.you.role === 'sheriff' ? 1 : 0)
    : view.mode === 'ffa'
      ? selectedDefinitions[0]!.hp + 1
      : selectedDefinitions.length === 2
        ? Math.min(...selectedDefinitions.map((character) => character.hp)) + 1
        : null;
  const isChosenOnServer = view.you.draftChosen !== null;
  const isLocked = locked || isChosenOnServer;
  const toggle = (id: string) => {
    if (isLocked) return;
    setLocked(false);
    setPicked((current) => current.includes(id) ? current.filter((candidate) => candidate !== id) : current.length < pickCount ? [...current, id] : current);
  };
  const confirm = async () => {
    if (picked.length !== pickCount) return;
    const ok = await onChoose({ type: 'draft_choose', characterIds: picked });
    if (ok) setLocked(true);
  };

  return <motion.div className="draft-screen stack" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
    <header className="draft-heading"><div><span className="eyebrow">{getModeLabel(view.mode, language)} · {t('draft.secret')}</span><h1>{t('draft.title')}</h1><p>{t('draft.description', { count: pickCount })}</p></div><div className="draft-progress"><b>{drafted}</b><span>/{view.players.length}<small>{t('draft.chosen')}</small></span></div></header>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="draft-cards">{view.you.draftOptions.map((id, index) => { const selected = picked.includes(id); return <motion.button type="button" className={`draft-card ${selected ? 'is-selected' : ''}`} key={id} aria-pressed={selected} disabled={busy || isLocked} whileHover={busy || locked ? undefined : { y: -7 }} onClick={() => toggle(id)}><span className="draft-seal">{t('draft.choice', { number: String(index + 1).padStart(2, '0') })}</span><CharacterCard characterId={id} />{selected && <span className="draft-selected-mark" aria-label={t('draft.selected')}>✓</span>}</motion.button>; })}</div>
    <footer className="draft-footer"><div><span className="hint">{isLocked ? t('draft.locked') : t('draft.selectedCount', { selected: picked.length, total: pickCount })}</span>{draftHp !== null && <span className="draft-hp-preview">{t('draft.hp')} <strong>{draftHp}</strong></span>}</div><div className="draft-footer-actions"><RoomDeckPreview selectedPacks={room.selectedPacks} /><button className="btn btn-primary" disabled={busy || isLocked || picked.length !== pickCount} onClick={() => void confirm()}>{busy ? t('draft.sending') : isLocked ? t('draft.lockedButton') : t('draft.confirm')}</button></div></footer>
  </motion.div>;
}
