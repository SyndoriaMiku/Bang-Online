import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MODE_CONFIGS, type ModeId } from '@bang/game';
import { basicStartRange, canJoinWithBasicPool, canStartWithBasicPool } from '../lib/cardPresentation';
import { roomErrorMessage } from '../lib/errors';
import { useSocket } from '../lib/socket';

const EXPANSIONS = [
  { name: 'Dodge City', subtitle: '15 nhân vật · 40 lá bài', color: 'pack-rust' },
  { name: 'Valley of Shadows', subtitle: '8 nhân vật · bóng tối miền Tây', color: 'pack-violet' },
  { name: 'Wild West Show', subtitle: '8 nhân vật · sự kiện tạm gác', color: 'pack-ochre' },
  { name: 'High Noon', subtitle: 'Bộ sự kiện riêng', color: 'pack-blue' },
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
    <motion.div className="lobby stack" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <header className="welcome-banner">
        <div className="welcome-copy">
          <span className="eyebrow">Bàn chơi của anh em</span>
          <h1>Miền Tây đang chờ.</h1>
          <p>Tụ họp bạn bè, chia vai, rút bài — xem ai còn trụ lại cuối cùng.</p>
        </div>
        <div className="welcome-mark" aria-hidden="true">
          <span>BANG</span><b>★</b>
        </div>
        {room && (
          <button className="btn btn-primary current-room-cta" onClick={() => navigate('/room')}>
            Trở lại bàn <span className="mono">{room.code}</span>
          </button>
        )}
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="lobby-columns">
        <section className="panel create-panel">
          <div className="section-heading">
            <span className="section-number">01</span>
            <div><h2>Mở một bàn</h2><p>Chủ bàn chọn luật, anh em theo sau.</p></div>
          </div>
          <form className="form" onSubmit={handleCreate}>
            <label className="field">
              Chọn luật chơi
              <select value={mode} onChange={(event) => setMode(event.target.value as ModeId)}>
                {Object.values(MODE_CONFIGS).map((config) => {
                  const limits = basicStartRange(config.id);
                  return <option key={config.id} value={config.id}>{config.label} · {limits.min}–{limits.max} người</option>;
                })}
              </select>
            </label>
            <div className="mode-note">
              <span className="mode-seal">{mode === 'bang-classic' ? '★' : '♠'}</span>
              <span><strong>{range.min}–{range.max} tay súng</strong><small>Bộ Basic hiện có đủ nhân vật cho giới hạn này.</small></span>
            </div>
            <button className="btn btn-primary btn-wide" type="submit" disabled={busy || !connected}>
              {busy ? 'Đang dựng bàn…' : 'Dựng bàn chơi'}
            </button>
          </form>
        </section>

        <section className="panel join-panel">
          <div className="section-heading">
            <span className="section-number">02</span>
            <div><h2>Vào bàn bạn bè</h2><p>Có mã phòng rồi? Lên ngựa thôi.</p></div>
          </div>
          <form className="form" onSubmit={(event) => { event.preventDefault(); void join(joinCode); }}>
            <label className="field">
              Mã phòng 6 ký tự
              <input className="mono-input join-code-input" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="ABC234" maxLength={6} />
            </label>
            <button className="btn btn-secondary btn-wide" type="submit" disabled={busy || !connected}>Nhập cuộc</button>
          </form>
          <div className="connection-note"><span className={`status-dot ${connected ? 'online' : 'offline'}`} />{connected ? 'Đường dây thông suốt' : 'Đang nối lại máy chủ…'}</div>
        </section>
      </div>

      <section className="panel rooms-panel">
        <div className="section-heading section-heading-inline">
          <span className="section-number">03</span>
          <div><h2>Bàn đang mở</h2><p>Những cuộc chơi đang đợi thêm tay súng.</p></div>
          <span className="count-pill">{rooms.length} bàn</span>
        </div>
        {!lobbyLoaded ? <div className="empty-state"><span className="spinner"/><p>Đang nghe ngóng các bàn chơi…</p></div>
          : !connected && rooms.length === 0 ? <div className="empty-state"><span className="empty-star">✦</span><p>Mất kết nối. Đang thử nối lại sảnh…</p></div>
          : rooms.length === 0 ? <div className="empty-state"><span className="empty-star">✦</span><p>Chưa có bàn nào. Mở bàn đầu tiên nhé.</p></div>
          : <div className="room-list">{rooms.map((item) => {
            const limits = basicStartRange(item.mode);
            const joinable = canJoinWithBasicPool(item.mode, item.playerCount);
            return <motion.article className="room-card" key={item.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="room-card-main"><span className="room-glyph">♠</span><div><div className="room-card-title"><strong>{MODE_CONFIGS[item.mode].label}</strong><span className="mono room-code">{item.code}</span></div><div className="room-meta">Chủ bàn <b>{item.hostUsername}</b><span className="meta-divider">·</span>{item.playerCount}/{item.maxPlayers} người<span className="meta-divider">·</span>cần {limits.min}–{limits.max}</div></div></div>
              <button className="btn btn-primary btn-small" disabled={busy || !connected || !joinable} title={!joinable ? `Đã đủ tối đa ${limits.max} người với bộ Basic` : undefined} onClick={() => void join(item.code)}>{joinable ? <>Vào bàn <span aria-hidden="true">→</span></> : 'Đã đủ người'}</button>
            </motion.article>;
          })}</div>}
      </section>

      <section className="expansion-strip" aria-label="Các bộ bài">
        <div className="expansion-intro"><span className="eyebrow">Sắp tới</span><strong>Thêm miền đất mới</strong><small>Đang chuẩn bị đủ bài và luật trước khi mở.</small></div>
        {EXPANSIONS.map((pack) => <div className={`expansion-card ${pack.color}`} key={pack.name} aria-disabled="true"><span className="expansion-lock" aria-hidden="true">⌑</span><strong>{pack.name}</strong><small>{pack.subtitle}</small><span className="pack-status">Chưa sẵn sàng</span></div>)}
      </section>
    </motion.div>
  );
}
