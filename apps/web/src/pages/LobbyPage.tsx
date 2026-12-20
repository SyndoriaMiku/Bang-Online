import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MODE_CONFIGS, type ModeId } from '@bang/game';
import { basicStartRange, canJoinWithBasicPool } from '../lib/cardPresentation';
import { roomErrorMessage } from '../lib/errors';
import { useSocket } from '../lib/socket';

const EXPANSIONS = [
  { name: 'Dodge City', detail: '15 nhân vật · bài viền xanh' },
  { name: 'Valley of Shadows', detail: '8 nhân vật · luật đang chuẩn bị' },
  { name: 'Wild West Show', detail: '8 nhân vật · event để sau' },
  { name: 'High Noon', detail: 'Bộ sự kiện riêng' },
];

export function LobbyPage() {
  const navigate = useNavigate();
  const { rooms, room, connected, lobbyLoaded, createRoom, joinRoom } = useSocket();
  const [mode, setMode] = useState<ModeId>('bang-classic');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const range = basicStartRange(mode);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await createRoom(mode);
      if (result.ok) navigate('/room');
      else setError(roomErrorMessage(result.error));
    } finally {
      setBusy(false);
    }
  }

  async function join(code: string) {
    if (!code.trim()) {
      setError('Nhập mã phòng để tham gia.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const result = await joinRoom(code.trim().toUpperCase());
      if (result.ok || result.error === 'ALREADY_IN_ROOM') navigate('/room');
      else setError(roomErrorMessage(result.error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div className="lobby stack" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <header className="lobby-heading">
        <div>
          <span className="eyebrow">Bang! Online</span>
          <h1>Sảnh chơi</h1>
          <p>Chọn luật, mở bàn hoặc nhập mã để theo chân bạn bè.</p>
        </div>
        <div className={`connection-pill ${connected ? 'is-online' : 'is-offline'}`}>
          <span className={`status-dot ${connected ? 'online' : 'offline'}`} />
          {connected ? 'Đường dây thông suốt' : 'Đang nối lại'}
        </div>
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      {room && (
        <button className="resume-room" type="button" onClick={() => navigate('/room')}>
          <span className="resume-mark">♠</span>
          <span><small>BẠN ĐANG CÓ GHẾ</small><strong>Trở lại phòng <span className="mono">{room.code}</span></strong></span>
          <span aria-hidden="true">→</span>
        </button>
      )}

      <div className="lobby-columns">
        <section className="lobby-action-block">
          <div className="action-heading"><span className="action-index">01</span><div><h2>Mở một bàn</h2><p>Chủ bàn chọn luật chơi.</p></div></div>
          <form className="form" onSubmit={handleCreate}>
            <label className="field">
              Luật chơi
              <select value={mode} onChange={(event) => setMode(event.target.value as ModeId)}>
                {Object.values(MODE_CONFIGS).map((config) => {
                  const limits = basicStartRange(config.id);
                  return <option key={config.id} value={config.id}>{config.label} · {limits.min}–{limits.max} người</option>;
                })}
              </select>
            </label>
            <p className="mode-availability">Bộ Basic hiện đủ nhân vật cho <b>{range.min}–{range.max} người</b>.</p>
            <button className="btn btn-primary btn-wide" type="submit" disabled={busy || !connected}>
              {busy ? 'Đang dựng bàn…' : 'Dựng bàn chơi'}
            </button>
          </form>
        </section>

        <section className="lobby-action-block join-action-block">
          <div className="action-heading"><span className="action-index">02</span><div><h2>Vào bàn bạn bè</h2><p>Nhập mã phòng chủ bàn gửi bạn.</p></div></div>
          <form className="form" onSubmit={(event) => { event.preventDefault(); void join(joinCode); }}>
            <label className="field">
              Mã phòng
              <input className="mono-input join-code-input" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="ABC234" maxLength={6} autoCapitalize="characters" />
            </label>
            <button className="btn btn-secondary btn-wide" type="submit" disabled={busy || !connected}>Nhập cuộc</button>
          </form>
        </section>
      </div>

      <section className="rooms-section">
        <header className="rooms-heading"><div><h2>Bàn đang mở</h2><p>Các cuộc chơi đang chờ thêm tay súng.</p></div><span className="room-count">{lobbyLoaded ? `${rooms.length} bàn` : 'Đang cập nhật'}</span></header>
        {!lobbyLoaded ? <div className="rooms-empty"><span className="spinner"/><span>Đang nghe ngóng các bàn chơi…</span></div>
          : !connected && rooms.length === 0 ? <div className="rooms-empty">Mất kết nối. Đang thử nối lại sảnh…</div>
          : rooms.length === 0 ? <div className="rooms-empty">Chưa có bàn nào. Hãy mở bàn đầu tiên.</div>
          : <div className="room-list">{rooms.map((item) => {
            const limits = basicStartRange(item.mode);
            const joinable = canJoinWithBasicPool(item.mode, item.playerCount);
            return <motion.article className="room-card" key={item.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="room-card-main"><span className="room-glyph" aria-hidden="true">♠</span><div><div className="room-card-title"><strong>{MODE_CONFIGS[item.mode].label}</strong><span className="mono room-code">{item.code}</span></div><div className="room-meta">Chủ bàn <b>{item.hostUsername}</b><span className="meta-divider">·</span>{item.playerCount}/{limits.max} người</div></div></div>
              <button className="btn btn-primary btn-small" disabled={busy || !connected || !joinable} title={!joinable ? `Đã đủ tối đa ${limits.max} người với bộ Basic` : undefined} onClick={() => void join(item.code)}>{joinable ? <>Vào bàn <span aria-hidden="true">→</span></> : 'Đủ người'}</button>
            </motion.article>;
          })}</div>}
      </section>

      <details className="expansion-details">
        <summary><span>Các bộ đang chuẩn bị</span><span className="expansion-summary-note">Basic đang mở · các bộ khác chưa sẵn sàng</span></summary>
        <div className="expansion-list">{EXPANSIONS.map((pack) => <div className="expansion-row" key={pack.name}><div><strong>{pack.name}</strong><small>{pack.detail}</small></div><span>Chưa sẵn sàng</span></div>)}</div>
      </details>
    </motion.div>
  );
}
