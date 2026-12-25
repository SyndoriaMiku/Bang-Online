import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MODE_CONFIGS, type ModeId, type PackId } from '@bang/game';
import { basicStartRange, canJoinWithBasicPool, getModeLabel } from '../lib/cardPresentation';
import { localizedErrorMessage } from '../lib/errors';
import { useLanguage, type TranslationKey } from '../lib/i18n';
import { useSocket } from '../lib/socket';

const EXPANSIONS: { name: string; detail: TranslationKey; ready?: boolean }[] = [
  { name: 'Dodge City', detail: 'lobby.expansion.dodge', ready: true },
  { name: 'Valley of Shadows', detail: 'lobby.expansion.valley', ready: true },
  { name: 'Wild West Show', detail: 'lobby.expansion.wws', ready: true },
  { name: 'High Noon', detail: 'lobby.expansion.noon', ready: true },
];

export function LobbyPage() {
  const navigate = useNavigate();
  const { rooms, room, connected, lobbyLoaded, createRoom, joinRoom } = useSocket();
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<ModeId>('bang-classic');
  const [dodgeCity, setDodgeCity] = useState(false);
  const [tvos, setTvos] = useState(false);
  const [highNoon, setHighNoon] = useState(false);
  const [fistful, setFistful] = useState(false);
  const [wws, setWws] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [busy, setBusy] = useState(false);
  const selectedPacks: PackId[] = ['basic', ...(dodgeCity ? (['dodge-city'] as PackId[]) : []), ...(tvos ? (['tvos'] as PackId[]) : []), ...(highNoon ? (['high-noon'] as PackId[]) : []), ...(fistful ? (['fistful-of-cards'] as PackId[]) : []), ...(wws ? (['wws'] as PackId[]) : [])];
  const range = basicStartRange(mode, selectedPacks);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setErrorCode('');
    setBusy(true);
    try {
      const result = await createRoom(mode, selectedPacks);
      if (result.ok) navigate('/room');
      else setErrorCode(result.error);
    } finally {
      setBusy(false);
    }
  }

  async function join(code: string) {
    if (!code.trim()) {
      setErrorCode('EMPTY_CODE');
      return;
    }
    setErrorCode('');
    setBusy(true);
    try {
      const result = await joinRoom(code.trim().toUpperCase());
      if (result.ok || result.error === 'ALREADY_IN_ROOM') navigate('/room');
      else setErrorCode(result.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div className="lobby stack" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <header className="lobby-heading">
        <div>
          <span className="eyebrow">Bang! Online</span>
          <h1>{t('lobby.title')}</h1>
          <p>{t('lobby.description')}</p>
        </div>
        <div className={`connection-pill ${connected ? 'is-online' : 'is-offline'}`}>
          <span className={`status-dot ${connected ? 'online' : 'offline'}`} />
          {connected ? t('lobby.online') : t('nav.reconnecting')}
        </div>
      </header>

      {errorCode && <p className="error" role="alert">{localizedErrorMessage('lobby', errorCode, language)}</p>}

      {room && (
        <button className="resume-room" type="button" onClick={() => navigate('/room')}>
          <span className="resume-mark">♠</span>
          <span><small>{t('lobby.seated')}</small><strong>{t('lobby.resume', { code: room.code })}</strong></span>
          <span aria-hidden="true">→</span>
        </button>
      )}

      <div className="lobby-columns">
        <section className="lobby-action-block">
          <div className="action-heading"><span className="action-index">01</span><div><h2>{t('lobby.createTitle')}</h2><p>{t('lobby.createHint')}</p></div></div>
          <form className="form" onSubmit={handleCreate}>
            <label className="field">
              {t('lobby.mode')}
              <select value={mode} onChange={(event) => setMode(event.target.value as ModeId)}>
                {Object.values(MODE_CONFIGS).map((config) => {
                  const limits = basicStartRange(config.id, selectedPacks);
                  return <option key={config.id} value={config.id}>{getModeLabel(config.id, language)} · {t('lobby.optionPlayers', { min: limits.min, max: limits.max })}</option>;
                })}
              </select>
            </label>
            <label className="field inline-check">
              <span><input type="checkbox" checked={dodgeCity} onChange={(event) => setDodgeCity(event.target.checked)} /> {t('lobby.addDodge')}</span>
            </label>
            <label className="field inline-check">
              <span><input type="checkbox" checked={tvos} onChange={(event) => setTvos(event.target.checked)} /> {t('lobby.addTvos')}</span>
            </label>
            <label className="field inline-check">
              <span><input type="checkbox" checked={highNoon} onChange={(event) => setHighNoon(event.target.checked)} /> {t('lobby.addHighNoon')}</span>
            </label>
            <label className="field inline-check">
              <span><input type="checkbox" checked={fistful} onChange={(event) => setFistful(event.target.checked)} /> {t('lobby.addFistful')}</span>
            </label>
            <label className="field inline-check">
              <span><input type="checkbox" checked={wws} onChange={(event) => setWws(event.target.checked)} /> {t('lobby.addWws')}</span>
            </label>
            <p className="mode-availability">{t('lobby.basicAvailable', { min: range.min, max: range.max })}</p>
            <button className="btn btn-primary btn-wide" type="submit" disabled={busy || !connected}>
              {busy ? t('lobby.creating') : t('lobby.create')}
            </button>
          </form>
        </section>

        <section className="lobby-action-block join-action-block">
          <div className="action-heading"><span className="action-index">02</span><div><h2>{t('lobby.joinTitle')}</h2><p>{t('lobby.joinHint')}</p></div></div>
          <form className="form" onSubmit={(event) => { event.preventDefault(); void join(joinCode); }}>
            <label className="field">
              {t('lobby.roomCode')}
              <input className="mono-input join-code-input" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="ABC234" maxLength={6} autoCapitalize="characters" />
            </label>
            <button className="btn btn-secondary btn-wide" type="submit" disabled={busy || !connected}>{t('lobby.join')}</button>
          </form>
        </section>
      </div>

      <section className="rooms-section">
        <header className="rooms-heading"><div><h2>{t('lobby.rooms')}</h2><p>{t('lobby.roomsHint')}</p></div><span className="room-count">{lobbyLoaded ? rooms.length === 1 ? t('lobby.roomCountOne') : t('lobby.roomCount', { count: rooms.length }) : t('lobby.updating')}</span></header>
        {!lobbyLoaded ? <div className="rooms-empty"><span className="spinner"/><span>{t('lobby.listening')}</span></div>
          : !connected && rooms.length === 0 ? <div className="rooms-empty">{t('lobby.disconnected')}</div>
          : rooms.length === 0 ? <div className="rooms-empty">{t('lobby.empty')}</div>
          : <div className="room-list">{rooms.map((item) => {
            const limits = basicStartRange(item.mode, item.selectedPacks);
            const joinable = canJoinWithBasicPool(item.mode, item.playerCount, item.selectedPacks);
            return <motion.article className="room-card" key={item.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="room-card-main"><span className="room-glyph" aria-hidden="true">♠</span><div><div className="room-card-title"><strong>{getModeLabel(item.mode, language)}</strong><span className="mono room-code">{item.code}</span></div><div className="room-meta">{t('lobby.host')} <b>{item.hostUsername}</b><span className="meta-divider">·</span>{t('lobby.people', { count: item.playerCount, max: limits.max })}</div></div></div>
              <button className="btn btn-primary btn-small" disabled={busy || !connected || !joinable} title={!joinable ? t('lobby.fullBasic', { max: limits.max }) : undefined} onClick={() => void join(item.code)}>{joinable ? <>{t('lobby.enter')} <span aria-hidden="true">→</span></> : t('lobby.full')}</button>
            </motion.article>;
          })}</div>}
      </section>

      <details className="expansion-details">
        <summary><span>{t('lobby.expansions')}</span><span className="expansion-summary-note">{t('lobby.expansionNote')}</span></summary>
        <div className="expansion-list">{EXPANSIONS.map((pack) => <div className="expansion-row" key={pack.name}><div><strong>{pack.name}</strong><small>{t(pack.detail)}</small></div><span>{pack.ready ? t('lobby.ready') : t('lobby.notReady')}</span></div>)}</div>
      </details>
    </motion.div>
  );
}
