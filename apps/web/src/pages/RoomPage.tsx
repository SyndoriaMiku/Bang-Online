import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BASE_CHARACTERS, MODE_CONFIGS, type GameAction, type GameUpdatePayload, type RoomView } from '@bang/game';
import { CHARACTER_ASSETS } from '../lib/assets';
import { basicStartRange } from '../lib/cardPresentation';
import { gameErrorMessage, roomErrorMessage } from '../lib/errors';
import { useAuth } from '../lib/auth';
import { useSocket } from '../lib/socket';
import { GameResult, GameTable } from '../components/game/GameTable';

export function RoomPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { room, game, connected, leaveRoom, setReady, kick, startMatch, rematch, gameAction } = useSocket();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError('');
  }, [room?.id, game?.view.version]);

  if (!room) {
    return (
      <div className="not-in-room">
        <span className="eyebrow">Bàn trống</span>
        <h1>Bạn chưa ngồi ở bàn nào.</h1>
        <p>Quay lại sảnh để tham gia bạn bè hoặc dựng một bàn mới.</p>
        <Link className="btn btn-primary" to="/lobby">Về sảnh chơi</Link>
      </div>
    );
  }

  async function runRoom<T>(operation: () => Promise<{ ok: boolean; error?: string } & T>): Promise<boolean> {
    setError('');
    setBusy(true);
    try {
      const result = await operation();
      if (!result.ok) {
        setError(roomErrorMessage(result.error ?? 'INTERNAL'));
        return false;
      }
      return true;
    } catch {
      setError(roomErrorMessage('DISCONNECTED'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendGameAction(action: GameAction): Promise<boolean> {
    setError('');
    setBusy(true);
    try {
      const result = await gameAction(action);
      if (!result.ok) {
        setError(gameErrorMessage(result.error));
        return false;
      }
      return true;
    } catch {
      setError(gameErrorMessage('DISCONNECTED'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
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
    return <div className="sync-screen"><span className="spinner"/><h1>Đang đồng bộ bàn chơi</h1><p>Đang khôi phục trạng thái mới nhất từ máy chủ…</p></div>;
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
  const config = MODE_CONFIGS[room.mode];
  const limits = basicStartRange(room.mode);
  const self = room.players.find((p) => p.userId === userId);
  const host = room.hostId === userId;
  const allReady = room.players.every((p) => p.ready);
  const enough = room.players.length >= limits.min && room.players.length <= limits.max;

  return <motion.div className="waiting-screen stack" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
    <header className="room-banner panel"><div><span className="eyebrow">Phòng chờ · {config.label}</span><h1>Sẵn sàng lên đường?</h1><p>Mã phòng <strong className="mono room-code-large">{room.code}</strong> — gửi cho bạn bè để họ nhập cuộc.</p></div><div className="room-banner-stamp">♠</div></header>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="waiting-grid">
      <section className="panel waiting-roster"><header className="section-heading"><div><span className="eyebrow">Danh sách tay súng</span><h2>{room.players.length} người ở bàn</h2></div><span className={`connection-pill ${connected ? 'is-online' : 'is-offline'}`}>{connected ? 'Đường dây thông suốt' : 'Đang nối lại'}</span></header>
        <div className="player-list">{room.players.map((player, index) => <div className="player-row" key={player.userId}><div className="player-main"><span className="seat-index">{String(index + 1).padStart(2, '0')}</span><span className={`status-dot ${player.connected ? 'online' : 'offline'}`} /><strong>{player.username}</strong>{player.userId === userId && <span className="badge">Bạn</span>}{player.userId === room.hostId && <span className="badge badge-host">Chủ bàn</span>}</div><div className="player-status"><span className={player.ready ? 'badge badge-ready' : 'badge badge-waiting'}>{player.ready ? 'Sẵn sàng' : 'Đang đợi'}</span>{host && player.userId !== userId && <button className="btn btn-quiet btn-small" disabled={busy} onClick={() => onKick(player.userId)}>Mời rời bàn</button>}</div></div>)}</div>
        <div className="room-capacity-note">Bộ Basic · {limits.min}–{limits.max} người chơi cho chế độ này</div>
      </section>
      <aside className="panel start-panel"><span className="eyebrow">Trạng thái bàn</span><div className="ready-meter"><strong>{room.players.filter((p) => p.ready).length}</strong><span>/{room.players.length} sẵn sàng</span></div><div className="ready-track"><span style={{ width: `${room.players.length ? (room.players.filter((p) => p.ready).length / room.players.length) * 100 : 0}%` }} /></div>{!enough && <p className="room-warning">Bộ Basic hiện hỗ trợ {limits.min}–{limits.max} người cho mode này.</p>}{host ? <button className="btn btn-primary btn-wide" disabled={busy || !connected || !allReady || !enough} onClick={onStart}>Bắt đầu ván</button> : self && <button className={`btn ${self.ready ? 'btn-secondary' : 'btn-primary'} btn-wide`} disabled={busy || !connected} onClick={() => onReady(!self.ready)}>{self.ready ? 'Bỏ sẵn sàng' : 'Sẵn sàng'}</button>}<button className="btn btn-quiet btn-wide" disabled={busy} onClick={onLeave}>Rời bàn</button>{host && !allReady && <small className="hint">Đợi mọi người sẵn sàng.</small>}</aside>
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
  const view = payload.view;
  const pickCount = MODE_CONFIGS[view.mode].draftPick;
  const [picked, setPicked] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const drafted = view.players.filter((player) => player.hasDrafted).length;
  const selectedDefinitions = picked.map((id) => BASE_CHARACTERS.find((character) => character.id === id)).filter((item) => item !== undefined);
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
    <header className="draft-heading"><div><span className="eyebrow">{MODE_CONFIGS[view.mode].label} · Chọn bí mật</span><h1>Chọn tay súng của bạn</h1><p>Bạn chọn {pickCount} nhân vật. Các đối thủ không thấy lựa chọn cho tới khi mọi người chốt.</p></div><div className="draft-progress"><b>{drafted}</b><span>/{view.players.length}<small>đã chọn</small></span></div></header>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="draft-cards">{view.you.draftOptions.map((id, index) => { const selected = picked.includes(id); const image = CHARACTER_ASSETS[id]; const name = BASE_CHARACTERS.find((character) => character.id === id)?.name ?? id; return <motion.button type="button" className={`draft-card ${selected ? 'is-selected' : ''}`} key={id} aria-pressed={selected} disabled={busy || isLocked} whileHover={busy || locked ? undefined : { y: -7 }} onClick={() => toggle(id)}><span className="draft-seal">LỰA CHỌN {String(index + 1).padStart(2, '0')}</span>{image ? <img src={image} alt={`Thẻ nhân vật ${name}`} /> : <span className="portrait-fallback">♠</span>}<strong>{name}</strong>{selected && <span className="draft-selected-mark" aria-label="Đã chọn">✓</span>}</motion.button>; })}</div>
    <footer className="draft-footer"><div><span className="hint">{isLocked ? 'Đã khóa lựa chọn — đang chờ mọi người.' : `Đã chọn ${picked.length}/${pickCount}`}</span>{draftHp !== null && <span className="draft-hp-preview">Máu khởi đầu dự kiến <strong>{draftHp}</strong></span>}</div><button className="btn btn-primary" disabled={busy || isLocked || picked.length !== pickCount} onClick={() => void confirm()}>{busy ? 'Đang gửi…' : isLocked ? 'Đã chốt' : 'Chốt nhân vật'}</button></footer>
  </motion.div>;
}
