import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import type { AuthUser } from '@bang/game';
import { ApiError, api } from '../lib/api';
import { roomErrorMessage } from '../lib/errors';

interface InviteView {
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

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatDate(value: string | null): string {
  return value ? dateFormatter.format(new Date(value)) : 'Không hết hạn';
}

function toLocalDateInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

interface EditState {
  maxUses: string;
  expiry: string;
  note: string;
}

export function AdminPage() {
  const [invites, setInvites] = useState<InviteView[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [maxUses, setMaxUses] = useState('1');
  const [expiresInDays, setExpiresInDays] = useState('7');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ id: string; state: EditState } | null>(null);

  async function load() {
    const data = await Promise.all([
      api<{ invites: InviteView[] }>('/api/admin/invites'),
      api<{ users: AuthUser[] }>('/api/admin/users'),
    ]);
    setInvites(data[0].invites);
    setUsers(data[1].users);
  }

  useEffect(() => {
    void load()
      .catch((err) => {
        const code = err instanceof ApiError ? err.code : 'INTERNAL';
        setError(roomErrorMessage(code));
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = {
        maxUses: Number(maxUses),
        expiresInDays: expiresInDays.trim() === '' ? null : Number(expiresInDays),
        note: note.trim(),
      };
      await api<{ invite: InviteView }>('/api/admin/invites', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setNote('');
      await load();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INTERNAL';
      setError(
        code === 'INVALID_INPUT'
          ? 'Giá trị không hợp lệ: số lượt 1–100, số ngày ≥ 1 hoặc để trống.'
          : roomErrorMessage(code),
      );
    } finally {
      setBusy(false);
    }
  }

  async function patchInvite(id: string, payload: Record<string, unknown>) {
    setError('');
    setBusy(true);
    try {
      const data = await api<{ invite: InviteView }>(`/api/admin/invites/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setInvites((current) => current.map((item) => (item.id === id ? data.invite : item)));
      return true;
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INTERNAL';
      setError(roomErrorMessage(code));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function startEditing(invite: InviteView) {
    setEditing({
      id: invite.id,
      state: {
        maxUses: String(invite.maxUses),
        expiry: toLocalDateInput(invite.expiresAt),
        note: invite.note,
      },
    });
  }

  async function saveEditing(invite: InviteView) {
    if (!editing || editing.id !== invite.id) return;
    const uses = Number(editing.state.maxUses);
    const nextExpiry = editing.state.expiry
      ? new Date(`${editing.state.expiry}T23:59:59`).toISOString()
      : null;
    const ok = await patchInvite(invite.id, {
      maxUses: Math.max(uses, invite.usedCount),
      expiresAt: nextExpiry,
      note: editing.state.note.trim(),
    });
    if (ok) setEditing(null);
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
          <h1>Quản trị</h1>
          <p className="hint">Quản lý mã mời và danh sách tài khoản.</p>
        </div>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <section className="panel">
        <h2>Tạo mã mời</h2>
        <form className="inline-form" onSubmit={handleCreate}>
          <label className="field">
            Số lượt dùng
            <input
              type="number"
              min={1}
              max={100}
              value={maxUses}
              onChange={(event) => setMaxUses(event.target.value)}
              required
            />
          </label>
          <label className="field">
            Hết hạn sau (ngày)
            <input
              type="number"
              min={1}
              value={expiresInDays}
              onChange={(event) => setExpiresInDays(event.target.value)}
              placeholder="Trống = không hết hạn"
            />
          </label>
          <label className="field field-grow">
            Ghi chú
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} />
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            Tạo mã
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Mã mời ({invites.length})</h2>
        {loading ? (
          <p className="hint">Đang tải mã mời…</p>
        ) : invites.length === 0 ? (
          <p className="hint">Chưa có mã mời nào.</p>
        ) : (
          <div className="invite-list">
            {invites.map((invite) => {
              const isEditing = editing?.id === invite.id;
              return (
                <div className="invite-row" key={invite.id}>
                  <div className="invite-main">
                    <span className="mono invite-code">{invite.code}</span>
                    <span className="badge">
                      {invite.usedCount}/{invite.maxUses} lượt
                    </span>
                    <span
                      className={invite.disabled ? 'badge badge-waiting' : 'badge badge-ready'}
                    >
                      {invite.disabled ? 'Đã tắt' : 'Đang bật'}
                    </span>
                  </div>
                  <div className="invite-meta">
                    Hết hạn: {formatDate(invite.expiresAt)}
                    {invite.note && ` · ${invite.note}`}
                  </div>
                  {isEditing && editing ? (
                    <form
                      className="invite-edit"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void saveEditing(invite);
                      }}
                    >
                      <label className="field">
                        Số lượt
                        <input
                          type="number"
                          min={invite.usedCount}
                          max={100}
                          value={editing.state.maxUses}
                          onChange={(event) =>
                            setEditing({
                              ...editing,
                              state: { ...editing.state, maxUses: event.target.value },
                            })
                          }
                          required
                        />
                      </label>
                      <label className="field">
                        Hết hạn
                        <input
                          type="date"
                          value={editing.state.expiry}
                          onChange={(event) =>
                            setEditing({
                              ...editing,
                              state: { ...editing.state, expiry: event.target.value },
                            })
                          }
                        />
                      </label>
                      <label className="field field-grow">
                        Ghi chú
                        <input
                          value={editing.state.note}
                          maxLength={200}
                          onChange={(event) =>
                            setEditing({
                              ...editing,
                              state: { ...editing.state, note: event.target.value },
                            })
                          }
                        />
                      </label>
                      <div className="invite-actions">
                        <button className="btn btn-primary btn-small" type="submit" disabled={busy}>
                          Lưu
                        </button>
                        <button
                          className="btn btn-secondary btn-small"
                          type="button"
                          onClick={() => setEditing(null)}
                        >
                          Hủy
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="invite-actions">
                      <button
                        className="btn btn-secondary btn-small"
                        type="button"
                        disabled={busy}
                        onClick={() => startEditing(invite)}
                      >
                        Sửa
                      </button>
                      <button
                        className="btn btn-secondary btn-small"
                        type="button"
                        disabled={busy}
                        onClick={() => void patchInvite(invite.id, { disabled: !invite.disabled })}
                      >
                        {invite.disabled ? 'Bật lại' : 'Tắt'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Tài khoản ({users.length})</h2>
        {loading ? (
          <p className="hint">Đang tải danh sách tài khoản…</p>
        ) : (
          <div className="player-list">
            {users.map((account) => (
              <div className="player-row" key={account.id}>
                <div className="player-main">
                  <strong>{account.username}</strong>
                </div>
                <span className={account.role === 'admin' ? 'badge badge-host' : 'badge'}>
                  {account.role === 'admin' ? 'Admin' : 'Người chơi'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </motion.div>
  );
}
