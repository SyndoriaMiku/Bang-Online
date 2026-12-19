import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MODE_CONFIGS, type ModeId } from '@bang/game';
import { roomErrorMessage } from '../lib/errors';
import { useSocket } from '../lib/socket';

export function LobbyPage() {
  const navigate = useNavigate();
  const { rooms, room, createRoom, joinRoom } = useSocket();
  const [mode, setMode] = useState<ModeId>('bang-classic');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await createRoom(mode);
      if (res.ok) navigate('/room');
      else setError(roomErrorMessage(res.error));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinCode(event: FormEvent) {
    event.preventDefault();
    await join(joinCode);
  }

  async function join(code: string) {
    if (!code.trim()) {
      setError('Nhập mã phòng để tham gia.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await joinRoom(code.trim().toUpperCase());
      if (res.ok) {
        navigate('/room');
      } else if (res.error === 'ALREADY_IN_ROOM') {
        navigate('/room');
      } else {
        setError(roomErrorMessage(res.error));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="stack"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <header className="page-head">
        <div>
          <h1>Phòng chơi</h1>
          <p className="hint">Tạo phòng mới hoặc tham gia phòng đang mở.</p>
        </div>
        {room && (
          <div className="current-room">
            <span>
              Đang ở phòng <strong className="mono">{room.code}</strong> —{' '}
              {MODE_CONFIGS[room.mode].label}
            </span>
            <button className="btn btn-secondary btn-small" onClick={() => navigate('/room')}>
              Vào phòng
            </button>
          </div>
        )}
      </header>

      {error && <p className="error">{error}</p>}

      <div className="grid-2">
        <section className="panel">
          <h2>Tạo phòng</h2>
          <form className="form" onSubmit={handleCreate}>
            <label className="field">
              Luật chơi
              <select value={mode} onChange={(event) => setMode(event.target.value as ModeId)}>
                {Object.values(MODE_CONFIGS).map((config) => (
                  <option key={config.id} value={config.id}>
                    {config.label} ({config.minPlayers}–{config.maxPlayers} người)
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              Tạo phòng
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>Vào bằng mã phòng</h2>
          <form className="form" onSubmit={handleJoinCode}>
            <label className="field">
              Mã phòng
              <input
                className="mono-input"
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                placeholder="VD: ABC234"
                maxLength={6}
              />
            </label>
            <button className="btn btn-secondary" type="submit" disabled={busy}>
              Vào phòng
            </button>
          </form>
        </section>
      </div>

      <section className="panel">
        <h2>Phòng đang mở</h2>
        {rooms.length === 0 ? (
          <p className="hint">Chưa có phòng nào. Tạo phòng đầu tiên đi!</p>
        ) : (
          <div className="room-list">
            {rooms.map((item) => (
              <motion.div
                key={item.id}
                className="room-card"
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <div>
                  <div className="room-code mono">{item.code}</div>
                  <div className="room-meta">
                    {MODE_CONFIGS[item.mode].label} · Chủ phòng: {item.hostUsername} ·{' '}
                    {item.playerCount}/{item.maxPlayers} người
                  </div>
                </div>
                <button
                  className="btn btn-primary btn-small"
                  disabled={busy}
                  onClick={() => join(item.code)}
                >
                  Tham gia
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </motion.div>
  );
}
