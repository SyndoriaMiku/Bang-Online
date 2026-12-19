import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MODE_CONFIGS, canStartMode, type RoomView } from '@bang/game';
import type { Ack } from '@bang/game';
import { useAuth } from '../lib/auth';
import { roomErrorMessage } from '../lib/errors';
import { useSocket } from '../lib/socket';

export function RoomPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { room, leaveRoom, setReady, kick, startMatch } = useSocket();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!room) {
    return (
      <div className="panel">
        <h1>Chưa ở trong phòng nào</h1>
        <p className="hint">Quay lại danh sách phòng để tạo hoặc tham gia phòng.</p>
        <Link className="btn btn-primary" to="/lobby">
          Về danh sách phòng
        </Link>
      </div>
    );
  }

  async function run(action: () => Promise<Ack<unknown>>) {
    setError('');
    setBusy(true);
    try {
      const res = await action();
      if (!res.ok) setError(roomErrorMessage(res.error));
      return res.ok;
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    if (await run(() => leaveRoom())) {
      navigate('/lobby');
    }
  }

  if (room.status === 'playing') {
    return <PlayingTable room={room} currentUserId={user?.id ?? ''} />;
  }

  const self = room.players.find((player) => player.userId === user?.id);
  const isHost = room.hostId === user?.id;
  const allReady = room.players.every((player) => player.ready);
  const enoughPlayers = canStartMode(room.mode, room.players.length);
  const config = MODE_CONFIGS[room.mode];

  let startHint = '';
  if (!enoughPlayers) {
    startHint = `Cần ${config.minPlayers}–${config.maxPlayers} người để bắt đầu (hiện có ${room.players.length}).`;
  } else if (!allReady) {
    startHint = 'Tất cả người chơi phải sẵn sàng.';
  } else if (!isHost) {
    startHint = 'Chờ chủ phòng bắt đầu.';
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
          <h1>
            Phòng <span className="mono">{room.code}</span>
          </h1>
          <p className="hint">
            {config.label} · {room.players.length}/{config.maxPlayers} người
          </p>
        </div>
        <button className="btn btn-secondary btn-small" disabled={busy} onClick={handleLeave}>
          Rời phòng
        </button>
      </header>

      {error && <p className="error">{error}</p>}

      <section className="panel">
        <h2>Người chơi</h2>
        <div className="player-list">
          {room.players.map((player) => {
            const isSelf = player.userId === user?.id;
            const isPlayerHost = player.userId === room.hostId;
            return (
              <div className="player-row" key={player.userId}>
                <div className="player-main">
                  <span className={player.connected ? 'status-dot online' : 'status-dot offline'} />
                  <strong>{player.username}</strong>
                  {isSelf && <span className="badge">Bạn</span>}
                  {isPlayerHost && <span className="badge badge-host">Chủ phòng</span>}
                </div>
                <div className="player-status">
                  <span className={player.ready ? 'badge badge-ready' : 'badge badge-waiting'}>
                    {player.ready ? 'Sẵn sàng' : 'Chưa sẵn sàng'}
                  </span>
                  {isHost && !isSelf && (
                    <button
                      className="btn btn-danger btn-small"
                      disabled={busy}
                      onClick={() => void run(() => kick(player.userId))}
                    >
                      Kick
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel actions-row">
        {self && (
          <button
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => void run(() => setReady(!self.ready))}
          >
            {self.ready ? 'Bỏ sẵn sàng' : 'Sẵn sàng'}
          </button>
        )}
        {isHost && (
          <button
            className="btn btn-primary"
            disabled={busy || !allReady || !enoughPlayers}
            onClick={() => void run(() => startMatch())}
          >
            Bắt đầu
          </button>
        )}
        {startHint && <span className="hint">{startHint}</span>}
      </section>
    </motion.div>
  );
}

function PlayingTable({ room, currentUserId }: { room: RoomView; currentUserId: string }) {
  const config = MODE_CONFIGS[room.mode];
  return (
    <motion.div
      className="stack"
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25 }}
    >
      <header className="page-head">
        <div>
          <h1>
            Bàn chơi <span className="mono">{room.code}</span>
          </h1>
          <p className="hint">
            {config.label} · {room.players.length} người chơi
            {!config.hasRoles && ' · Không có vai trò'}
          </p>
        </div>
      </header>

      <section className="table-scene">
        <div className="table-message">
          Bàn chơi đang được xây dựng — luật Bang! sẽ được thêm ở bước tiếp theo.
        </div>
        <div className="seat-grid">
          {room.players.map((player, index) => (
            <div
              key={player.userId}
              className={
                player.userId === currentUserId ? 'seat seat-me' : 'seat'
              }
            >
              <div className="seat-head">
                <span className="mono">#{index + 1}</span>
                <strong>{player.username}</strong>
                {player.userId === room.hostId && <span className="badge badge-host">Chủ phòng</span>}
                {player.userId === currentUserId && <span className="badge">Bạn</span>}
                {!player.connected && <span className="badge badge-waiting">Mất kết nối</span>}
              </div>
              <div className="seat-slots">
                <div className="slot">Nhân vật</div>
                <div className="slot">Máu</div>
                <div className="slot">Trang bị</div>
              </div>
              {player.userId === currentUserId && (
                <div className="hand-placeholder">
                  {[0, 1, 2].map((card) => (
                    <motion.div
                      key={card}
                      className="card-back"
                      whileHover={{ y: -10, rotate: card === 1 ? 0 : card === 0 ? -4 : 4 }}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </motion.div>
  );
}
