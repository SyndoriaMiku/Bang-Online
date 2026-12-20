import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CardInstance, GameAction, GameEvent, GameUpdatePayload, GameView, PendingView, PublicPlayerView, RoomView } from '@bang/game';
import { BASE_CHARACTERS, MODE_CONFIGS } from '@bang/game';
import { CHARACTER_ASSETS, ROLE_ASSETS } from '../../lib/assets';
import { CARD_LABELS, SUIT_SYMBOLS } from '../../lib/cardPresentation';
import { buildPendingAction, type PendingSelection } from '../../lib/gameActions';
import { buildPlayAction } from '../../lib/playActions';
import { getPlayTargetCandidates, requiresPlayerTarget, type TargetCandidate } from '../../lib/targeting';
import { getSeatViewForPlayer } from '../../lib/seatView';
import { CardBack, CardTile } from './CardTile';

interface IntentSelection {
  cardId: string;
  targetId?: string;
  targetMode?: 'hand' | 'inPlay';
  targetCardId?: string;
}

function characterName(id: string): string {
  return BASE_CHARACTERS.find((character) => character.id === id)?.name ?? id.split('-').map((part) => part[0]?.toUpperCase() + part.slice(1)).join(' ');
}

function EventLog({ events, view }: { events: GameEvent[]; view: GameView }) {
  const [lines, setLines] = useState<string[]>([]);
  const lastVersion = useRef<number | null>(null);
  const playerName = (id: unknown) => view.players.find((player) => player.userId === id)?.username ?? 'Một tay súng';
  useEffect(() => {
    if (lastVersion.current !== null && view.version < lastVersion.current) {
      lastVersion.current = null;
      setLines([]);
    }
    if (!events.length || lastVersion.current === view.version) return;
    lastVersion.current = view.version;
    const messages = events.filter((event) => event.type !== 'card_drawn').map((event) => {
      if (event.type === 'card_played' && event.card) {
        const card = event.card as CardInstance;
        return `${playerName(event.playerId)} ra ${CARD_LABELS[card.key] ?? card.key}`;
      }
      if (event.type === 'damage') return `${playerName(event.targetId)} mất ${String(event.amount ?? 1)} máu`;
      if (event.type === 'heal') return `${playerName(event.playerId)} hồi ${String(event.amount ?? 1)} máu`;
      if (event.type === 'player_eliminated') return `${playerName(event.playerId)} bị loại`;
      if (event.type === 'turn_started') return `Lượt của ${playerName(event.playerId)}`;
      if (event.type === 'game_finished') return 'Ván đấu kết thúc';
      if (event.type === 'dynamite_exploded') return `${playerName(event.playerId)} bị Thuốc nổ gây sát thương!`;
      if (event.type === 'card_discarded') return `${playerName(event.playerId)} bỏ một lá bài`;
      return null;
    }).filter((item): item is string => Boolean(item));
    if (messages.length) setLines((current) => [...messages, ...current].slice(0, 8));
  }, [events, view]);
  return <section className="game-log" aria-label="Nhật ký ván chơi"><h3>Diễn biến</h3>{lines.length === 0 ? <p className="hint">Chưa có diễn biến mới.</p> : <ul>{lines.map((line, index) => <li key={`${view.version}-${index}`}>{line}</li>)}</ul>}</section>;
}

function SeatCard({ player, isSelf, isTurn, selectedTarget, canTarget, onSelect }: {
  player: PublicPlayerView; isSelf: boolean; isTurn: boolean; selectedTarget: boolean; canTarget: boolean; onSelect?: () => void;
}) {
  const roleArt = player.role ? ROLE_ASSETS[player.role] : null;
  return <button type="button" className={`seat-card ${isSelf ? 'seat-self' : ''} ${isTurn ? 'seat-turn' : ''} ${canTarget ? 'seat-targetable' : ''} ${selectedTarget ? 'seat-targeted' : ''} ${!player.alive ? 'seat-dead' : ''}`} disabled={!canTarget} onClick={onSelect} aria-pressed={selectedTarget}>
    <div className="seat-topline"><span className="seat-number">{String(player.seat + 1).padStart(2, '0')}</span>{player.role && <span className="role-chip">{player.role === 'sheriff' ? 'Cảnh sát trưởng' : player.role === 'deputy' ? 'Phó cảnh sát' : player.role === 'outlaw' ? 'Tội phạm' : 'Kẻ phản bội'}</span>}{isTurn && <span className="turn-chip">ĐANG LƯỢT</span>}</div>
    <div className="seat-body">{player.characterIds[0] && CHARACTER_ASSETS[player.characterIds[0]] ? <img className="seat-portrait" src={CHARACTER_ASSETS[player.characterIds[0]]} alt={characterName(player.characterIds[0])} /> : <div className="portrait-fallback">♠</div>}<div className="seat-meta"><strong>{player.username}{isSelf ? ' (Bạn)' : ''}</strong><small>{player.characterIds.map(characterName).join(' · ') || 'Chưa chọn'}</small><div className="hp-row" aria-label={`${player.hp}/${player.maxHp} máu`}>{Array.from({ length: Math.max(player.maxHp, 0) }, (_, i) => <span key={i} className={`hp-bullet ${i < player.hp ? 'filled' : ''}`} />)}<b>{player.hp}/{player.maxHp}</b></div></div></div>
    <div className="seat-gear">{player.inPlay.length === 0 ? <span className="gear-empty">Không có trang bị</span> : player.inPlay.map((item) => <span className="gear-chip" key={item.id}>{CARD_LABELS[item.key] ?? item.key}</span>)}</div>
    {roleArt && <img className="seat-role-art" src={roleArt} alt="" />}
    {!player.alive && <span className="seat-out">ĐÃ GỤC</span>}
    {player.handCount > 0 && <span className="seat-hand-count"><CardBack compact /><b>{player.handCount}</b></span>}
  </button>;
}

function PendingPanel({ pending, view, choice, setChoice, selectedCards, setSelectedCards, busy, onSubmit }: {
  pending: PendingView; view: GameView; choice: PendingSelection; setChoice(value: PendingSelection): void; selectedCards: string[]; setSelectedCards(ids: string[]): void; busy: boolean; onSubmit(action: GameAction): void;
}) {
  const hand = view.you.hand;
  const isMine = pending.playerId === view.you.userId;
  if (!isMine) return <div className="pending-wait"><span className="spinner" /><span>Đang chờ <strong>{view.players.find((p) => p.userId === pending.playerId)?.username ?? 'người chơi khác'}</strong> phản hồi…</span></div>;
  const submit = () => { const action = buildPendingActionExact(pending, choice, selectedCards); if (action) onSubmit(action); };
  const kind = pending.kind;
  const bangLike = hand.find((card) => card.key === 'bang') ?? (view.you.characterIds.includes('calamity-janet') ? hand.find((card) => card.key === 'missed') : undefined);
  const missedLike = hand.find((card) => card.key === 'missed') ?? (view.you.characterIds.includes('calamity-janet') ? hand.find((card) => card.key === 'bang') : undefined);
  return <div className="pending-panel"><span className="eyebrow">Cần phản hồi của bạn</span><h3>{pendingTitle(kind)}</h3>
    {kind === 'bang_respond' && 'lucky' in pending && pending.lucky ? <div className="pending-choice-row">{(pending.lucky as { cards: CardInstance[]; outcomes: boolean[] }).cards.map((c: CardInstance, index: number) => <button type="button" key={c.id} className={`pending-option ${choice.cardId === c.id ? 'is-selected' : ''}`} onClick={() => { setChoice({ ...choice, choice: 'lucky_duke', cardId: c.id }); onSubmit({ type: 'lucky_duke_choice', cardId: c.id }); }}>{CARD_LABELS[c.key] ?? c.key} · {(pending.lucky as { outcomes: boolean[] }).outcomes[index] ? 'Thành công' : 'Thất bại'}</button>)}</div>
      : kind === 'bang_respond' ? <div className="pending-choice-row"><button type="button" className={`btn btn-primary btn-small ${choice.choice === 'play_missed' ? 'is-selected' : ''}`} disabled={!missedLike || busy} onClick={() => setChoice({ choice: 'play_missed', cardId: missedLike?.id })}>{view.you.characterIds.includes('calamity-janet') && missedLike?.key === 'bang' ? 'Dùng Bắn! để né' : 'Dùng Né!'}</button>{(() => { const unusedBarrels = [...(view.you.characterIds.includes('jourdonnais') && !('barrelsUsed' in pending && pending.barrelsUsed.includes('innate')) ? ['innate'] : []), ...view.you.inPlay.filter((card) => card.key === 'barrel' && !('barrelsUsed' in pending && pending.barrelsUsed.includes(card.id))).map((card) => card.id)]; return unusedBarrels.map((barrelId) => <button key={barrelId} type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => setChoice({ choice: 'use_barrel', barrelId })}>Thử Barrel</button>); })()}<button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'bang_respond', choice: 'pass' })}>Chịu trận</button></div>
      : kind === 'duel' || kind === 'indians_response' ? <div className="pending-choice-row">{bangLike ? <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: kind === 'duel' ? 'duel_choice' : 'indians_choice', choice: 'discard_bang', cardId: bangLike.id })}>Bỏ {bangLike.key === 'missed' ? 'Né!' : 'Bắn!'}</button> : null}<button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: kind === 'duel' ? 'duel_choice' : 'indians_choice', choice: 'take_damage' })}>Nhận 1 sát thương</button></div>
      : kind === 'lethal_save' ? <div className="pending-actions-column">{hand.some((card) => card.key === 'beer') && view.players.filter((player) => player.alive).length > 2 ? <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'lethal_respond', choice: 'play_beer', cardId: hand.find((card) => card.key === 'beer')!.id })}>Uống Bia cứu mạng</button> : null}{view.you.characterIds.includes('sid-ketchum') && <><span className="hint">Hoặc chọn 2 lá để Sid Ketchum hồi 1 máu ({selectedCards.length}/2)</span><div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact selected={selectedCards.includes(card.id)} disabled={busy} onClick={() => setSelectedCards(selectedCards.includes(card.id) ? selectedCards.filter((id) => id !== card.id) : selectedCards.length < 2 ? [...selectedCards, card.id] : selectedCards)} />)}</div><button type="button" className="btn btn-secondary btn-small" disabled={busy || selectedCards.length !== 2} onClick={() => onSubmit({ type: 'lethal_respond', choice: 'sid_heal', cardIds: selectedCards })}>Dùng Sid Ketchum</button></>}<button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'lethal_respond', choice: 'pass' })}>Chấp nhận gục ngã</button></div>
      : kind === 'discard_excess' || kind === 'kit_choose' ? <div className="pending-card-picker">{(() => { const cards = kind === 'kit_choose' && 'cards' in pending ? pending.cards : hand; const need = kind === 'discard_excess' && 'count' in pending ? pending.count : kind === 'kit_choose' && 'chooseCount' in pending ? pending.chooseCount : 0; return <><p className="hint">Chọn đúng {need} lá ({selectedCards.length}/{need})</p><div className="pending-card-row">{cards.map((card) => { const sel = selectedCards.includes(card.id); return <CardTile key={card.id} card={card} compact selected={sel} disabled={busy} onClick={() => setSelectedCards(sel ? selectedCards.filter((id) => id !== card.id) : selectedCards.length < need ? [...selectedCards, card.id] : selectedCards)} />; })}</div><button type="button" className="btn btn-primary btn-small" disabled={busy || selectedCards.length !== need} onClick={() => kind === 'discard_excess' ? onSubmit({ type: 'discard_cards', cardIds: selectedCards }) : onSubmit({ type: 'kit_choose', cardIds: selectedCards })}>Xác nhận</button></>; })()}</div>
      : kind === 'draw_modifier_choice' ? <div className="pending-choice-row">{('modifiers' in pending ? pending.modifiers : []).map((modifier) => <button type="button" key={modifier} className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'choose_draw_modifier', modifier })}>{modifierLabel(modifier)}</button>)}</div>
      : kind === 'jesse_source' ? <div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'jesse_source', source: 'deck' })}>Rút từ bộ bài</button>{('targets' in pending ? pending.targets : []).map((target) => <button type="button" key={target} className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'jesse_source', source: target })}>Lấy bài của {view.players.find((p) => p.userId === target)?.username ?? target}</button>)}</div>
      : kind === 'pedro_source' ? <div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'pedro_source', source: 'deck' })}>Rút từ bộ bài</button><button type="button" className="btn btn-secondary btn-small" disabled={busy || !('canDiscard' in pending && pending.canDiscard)} onClick={() => onSubmit({ type: 'pedro_source', source: 'discard' })}>Lấy từ chồng bỏ</button></div>
      : kind === 'general_store_pick' ? <div className="pending-card-row">{('cards' in pending ? pending.cards : []).map((card) => <CardTile key={card.id} card={card} compact onClick={() => onSubmit({ type: 'general_store_pick', cardId: card.id })} />)}</div>
      : kind === 'draw_check_choice' ? <div className="pending-card-row">{('cards' in pending ? pending.cards : []).map((card) => <CardTile key={card.id} card={card} compact selected={choice.cardId === card.id} onClick={() => setChoice({ cardId: card.id })} />)}</div>
      : null}
    {(['play_missed', 'use_barrel'].includes(choice.choice ?? '') || (kind === 'draw_check_choice' && choice.cardId)) && <button type="button" className="btn btn-primary btn-small" disabled={busy || !buildPendingActionExact(pending, choice, selectedCards)} onClick={submit}>Xác nhận</button>}
  </div>;
}

// Small local adapter for the pending panel inputs; buildPendingAction still owns validation.
function buildPendingActionExact(pending: PendingView, choice: PendingSelection, selectedCards: string[]): GameAction | null {
  if (pending.kind === 'discard_excess' && 'count' in pending) {
    return selectedCards.length === pending.count && new Set(selectedCards).size === selectedCards.length
      ? { type: 'discard_cards', cardIds: selectedCards }
      : null;
  }
  if (pending.kind === 'kit_choose' && 'chooseCount' in pending) {
    return buildPendingAction(pending, { ...choice, cardIds: selectedCards });
  }
  return buildPendingAction(pending, choice);
}

function pendingTitle(kind: PendingView['kind']): string {
  switch (kind) {
    case 'bang_respond': return 'Bạn đang bị nhắm bắn!';
    case 'duel': return 'Một cuộc đấu súng';
    case 'indians_response': return 'Người da đỏ tấn công';
    case 'lethal_save': return 'Bạn sắp gục — cứu nguy ngay!';
    case 'discard_excess': return 'Bỏ bớt bài trên tay';
    case 'draw_modifier_choice': return 'Chọn cách rút bài';
    case 'kit_choose': return 'Kit Carlson xem 3 lá đầu';
    case 'jesse_source': return 'Jesse Jones lấy bài đầu';
    case 'pedro_source': return 'Pedro Ramirez rút bài đầu';
    case 'general_store_pick': return 'Chọn một lá ở Cửa hàng';
    case 'draw_check_choice': return 'Lucky Duke chọn kết quả';
  }
}

function modifierLabel(modifier: string): string {
  return { 'black-jack': 'Black Jack · rút thêm nếu đỏ', 'jesse-jones': 'Jesse Jones · lấy từ người khác', 'kit-carlson': 'Kit Carlson · xem 3 chọn 2', 'pedro-ramirez': 'Pedro Ramirez · lấy từ chồng bỏ' }[modifier] ?? modifier;
}

export function GameTable({ room, payload, userId, connected, error, busy, onGameAction, onLeave }: {
  room: RoomView; payload: GameUpdatePayload; userId: string; connected: boolean; error: string; busy: boolean;
  onGameAction(action: GameAction): Promise<boolean>; onLeave(): void;
}) {
  const [intent, setIntent] = useState<IntentSelection | null>(null);
  const [selectedPendingCards, setSelectedPendingCards] = useState<string[]>([]);
  const [pendingChoice, setPendingChoice] = useState<PendingSelection>({});
  const view = payload.view;
  const mode = MODE_CONFIGS[view.mode];
  const activePlayer = view.players.find((p) => p.seat === view.currentSeat);
  const myTurn = view.currentSeat === view.you.seat && view.pending === null && view.turnStep === 'play' && view.you.alive;
  const selectedCard = intent ? view.you.hand.find((c) => c.id === intent.cardId) ?? null : null;
  const candidates = selectedCard ? getPlayTargetCandidates(view, selectedCard) : [];
  const targeted = selectedCard ? requiresPlayerTarget(selectedCard, view) : false;
  const hasPendingForMe = view.pending?.playerId === userId;
  const [showLog, setShowLog] = useState(false);
  const [sidMode, setSidMode] = useState(false);
  const [sidCards, setSidCards] = useState<string[]>([]);
  const stageEvent = [...payload.events].reverse().find((event) =>
    ['card_played', 'damage', 'heal', 'player_eliminated', 'game_finished', 'dynamite_exploded'].includes(event.type),
  );

  useEffect(() => {
    setIntent(null);
    setSelectedPendingCards([]);
    setPendingChoice({});
    setSidCards([]);
    setSidMode(false);
  }, [view.version, setIntent, setSelectedPendingCards, setPendingChoice]);

  useEffect(() => {
    if (!myTurn) {
      setIntent(null);
      setSidCards([]);
      setSidMode(false);
    }
  }, [myTurn, setIntent]);

  async function chooseCard(card: CardInstance) {
    if (!myTurn) return;
    if (sidMode) {
      setSidCards((current) => current.includes(card.id) ? current.filter((id) => id !== card.id) : current.length < 2 ? [...current, card.id] : current);
      return;
    }
    const targetNeeded = requiresPlayerTarget(card, view);
    if (card.key === 'missed' && !view.you.characterIds.includes('calamity-janet')) return;
    if (!targetNeeded) {
      const action = buildPlayAction(view, card, {});
      if (action) await onGameAction(action);
      return;
    }
    setIntent(intent?.cardId === card.id ? null : { cardId: card.id });
  }

  async function confirmSidHeal() {
    if (sidCards.length !== 2) return;
    if (await onGameAction({ type: 'sid_heal', cardIds: sidCards })) {
      setSidCards([]);
      setSidMode(false);
    }
  }

  function chooseTarget(candidate: TargetCandidate) {
    if (!intent || !selectedCard) return;
    setIntent({ ...intent, targetId: candidate.userId, targetMode: undefined, targetCardId: undefined });
  }

  function chooseTargetMode(mode: 'hand' | 'inPlay') {
    if (!intent) return;
    setIntent({ ...intent, targetMode: mode, targetCardId: undefined });
  }

  function chooseTargetCard(targetCardId: string) {
    if (!intent) return;
    setIntent({ ...intent, targetCardId });
  }

  async function confirmPlay() {
    if (!selectedCard || !intent) return;
    const action = buildPlayAction(view, selectedCard, intent);
    if (action && (await onGameAction(action))) setIntent(null);
  }

  const targetPlayer = intent?.targetId ? view.players.find((p) => p.userId === intent.targetId) : null;
  const targetMode = intent?.targetMode;

  return <div className="game-shell">
    <header className="game-topbar"><button className="btn btn-quiet btn-small" onClick={onLeave}>← Rời bàn</button><div className="game-title"><span className="eyebrow">{mode.label} · Phòng {room.code}</span><strong>Lượt của {activePlayer?.username ?? '—'}</strong></div><div className="game-status"><span className="deck-pill">Bộ bài <b>{view.deckCount}</b></span><button className="btn btn-quiet btn-small" onClick={() => setShowLog((v) => !v)}>Nhật ký</button><span className={`connection-pill ${busy ? 'is-busy' : connected ? 'is-online' : 'is-offline'}`}>{busy ? 'Đang gửi…' : connected ? 'Trực tuyến' : 'Đang nối lại'}</span></div></header>
    {error && <p className="error game-error" role="alert">{error}</p>}
    <div className="table-layout">
      <main className="felt-table">
        <div className="table-pattern" aria-hidden="true" />
        <div className="table-center"><div className="table-deck"><CardBack count={view.deckCount} /><span>Rút bài · {view.deckCount}</span></div><div className="table-deck"><span>Chồng bỏ · {view.discard.length}</span>{view.discard.length > 0 ? <CardTile card={view.discard[view.discard.length - 1]!} compact /> : <div className="discard-empty">∅</div>}</div></div>
        <AnimatePresence mode="wait">{stageEvent && <motion.div className={`stage-event stage-${stageEvent.type}`} key={`${view.version}-${stageEvent.type}`} initial={{ opacity: 0, y: 12, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .2 }}><span className="stage-event-mark">{stageEvent.type === 'damage' || stageEvent.type === 'dynamite_exploded' ? '✦' : stageEvent.type === 'heal' ? '♥' : stageEvent.type === 'game_finished' ? '★' : '♠'}</span><strong>{stageEvent.type === 'damage' ? `${view.players.find((p) => p.userId === stageEvent.targetId)?.username ?? 'Một tay súng'} mất ${String(stageEvent.amount ?? 1)} máu` : stageEvent.type === 'heal' ? `${view.players.find((p) => p.userId === stageEvent.playerId)?.username ?? 'Một tay súng'} hồi ${String(stageEvent.amount ?? 1)} máu` : stageEvent.type === 'dynamite_exploded' ? 'Thuốc nổ phát nổ!' : stageEvent.type === 'player_eliminated' ? `${view.players.find((p) => p.userId === stageEvent.playerId)?.username ?? 'Một tay súng'} đã bị loại` : stageEvent.type === 'game_finished' ? 'Ván đấu kết thúc' : (() => { const c=stageEvent.card as CardInstance|undefined; return c ? `${view.players.find((p) => p.userId === stageEvent.playerId)?.username ?? 'Một tay súng'} ra ${CARD_LABELS[c.key] ?? c.key}` : 'Một lá bài được đánh'; })()}</strong></motion.div>}</AnimatePresence>
        <div className="opponents-row">{view.players.filter((p) => p.userId !== userId).map((player) => <SeatCard key={player.userId} player={player} isSelf={false} isTurn={player.seat === view.currentSeat} selectedTarget={intent?.targetId === player.userId} canTarget={Boolean(myTurn && selectedCard && candidates.some((c) => c.userId === player.userId))} onSelect={() => { const candidate = candidates.find((c) => c.userId === player.userId); if (candidate) void chooseTarget(candidate); }} />)}</div>
        {hasPendingForMe && view.pending && <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}><PendingPanel pending={view.pending} view={view} choice={pendingChoice} setChoice={setPendingChoice} selectedCards={selectedPendingCards} setSelectedCards={setSelectedPendingCards} busy={busy} onSubmit={(action) => void onGameAction(action)} /></motion.div>}
        {!hasPendingForMe && view.pending && <div className="pending-banner"><span className="spinner"/><span>Đang chờ <strong>{view.players.find((p) => p.userId === view.pending!.playerId)?.username ?? 'người chơi khác'}</strong> phản hồi…</span></div>}
        {intent && selectedCard && <motion.div className="target-panel" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}><div><span className="eyebrow">Xác nhận nước đi</span><strong>{CARD_LABELS[selectedCard.key] ?? selectedCard.key}{targetPlayer ? ` → ${targetPlayer.username}` : ''}</strong></div>{targeted && !targetPlayer ? <span className="hint">{candidates.length === 0 ? 'Không có mục tiêu hợp lệ cho lá bài này ở lượt hiện tại.' : 'Bấm vào một tay súng được đánh dấu trên bàn.'}</span> : null}{targetPlayer && (selectedCard.key === 'panic' || selectedCard.key === 'cat_balou') && !targetMode ? <div className="target-mode-picker"><span className="hint">{selectedCard.key === 'panic' ? 'Lấy một lá từ' : 'Chọn lá để bỏ từ'} {targetPlayer.username}</span><div className="pending-choice-row">{targetPlayer.handCount > 0 && <button type="button" className="btn btn-secondary btn-small" onClick={() => chooseTargetMode('hand')}>Bài trên tay</button>}{targetPlayer.inPlay.length > 0 && <button type="button" className="btn btn-secondary btn-small" onClick={() => chooseTargetMode('inPlay')}>Bài trên bàn</button>}</div></div> : null}{targetPlayer && targetMode === 'inPlay' ? <div className="target-card-picker"><span className="hint">Chọn lá trên bàn của {targetPlayer.username}</span><div className="target-card-row">{targetPlayer.inPlay.map((card) => <button type="button" key={card.id} className={`target-gear-button ${intent.targetCardId === card.id ? 'is-selected' : ''}`} onClick={() => chooseTargetCard(card.id)}>{CARD_LABELS[card.key] ?? card.key}</button>)}</div></div> : null}{targetPlayer && targetMode === 'hand' ? <span className="hint">Máy chủ sẽ chọn lá theo luật của game.</span> : null}<div className="target-actions"><button type="button" className="btn btn-quiet btn-small" onClick={() => setIntent(null)}>Hủy chọn</button>{targeted && (!targetPlayer || ((selectedCard.key === 'panic' || selectedCard.key === 'cat_balou') && (!targetMode || (targetMode === 'inPlay' && !intent.targetCardId)))) ? null : <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void confirmPlay()}>Xác nhận đánh bài</button>}</div></motion.div>}
        <div className="self-area"><SeatCard player={getSeatViewForPlayer(view, userId)} isSelf isTurn={myTurn} selectedTarget={intent?.targetId === userId} canTarget={Boolean(myTurn && selectedCard && candidates.some((candidate) => candidate.userId === userId))} onSelect={() => { const candidate = candidates.find((item) => item.userId === userId); if (candidate) chooseTarget(candidate); }} /><div className="hand-area"><div className="hand-header"><span className="eyebrow">Tay bài của bạn</span><span className={`badge ${myTurn ? 'badge-ready' : 'badge-waiting'}`}>{myTurn ? sidMode ? `Chọn hai lá hồi máu · ${sidCards.length}/2` : 'Lượt của bạn — chọn một lá' : view.pending?.playerId === userId ? 'Đang chờ bạn phản hồi' : 'Chưa đến lượt'}</span></div>{view.you.hand.length === 0 ? <div className="hand-empty">Không có lá bài trên tay</div> : <div className="hand-row">{view.you.hand.map((card) => <CardTile key={card.id} card={card} selected={sidMode ? sidCards.includes(card.id) : intent?.cardId === card.id} disabled={busy || !myTurn || Boolean(view.pending)} onClick={() => void chooseCard(card)} />)}</div>}</div></div>
        <div className="turn-controls">{myTurn && <>{view.you.characterIds.includes('sid-ketchum') && view.you.hp < view.you.maxHp && <button type="button" className={`btn ${sidMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.hand.length < 2} onClick={() => { setSidMode((value) => !value); setSidCards([]); setIntent(null); }}>{sidMode ? 'Hủy Sid Ketchum' : 'Sid Ketchum · hồi 1 máu'}</button>}{sidMode && <button type="button" className="btn btn-primary btn-small" disabled={busy || sidCards.length !== 2} onClick={() => void confirmSidHeal()}>Bỏ 2 lá · Xác nhận</button>}<button type="button" className="btn btn-secondary btn-small" onClick={() => void onGameAction({ type: 'end_turn' })} disabled={busy || sidMode}>Kết thúc lượt</button></>}</div>
      </main>
      <aside className={`log-drawer ${showLog ? 'is-open' : ''}`}><EventLog events={payload.events} view={view} /><div className="log-help"><h3>Trạng thái</h3><p className="hint">Bộ bài còn {view.deckCount} lá. Chồng bỏ {view.discard.length} lá.</p>{view.you.characterIds.length > 0 && <p className="hint">Nhân vật: {view.you.characterIds.map(characterName).join(' · ')}</p>}</div></aside>
    </div>
  </div>;
}

export function GameResult({ room, view, userId, busy, error, onRematch, onLeave }: { room: RoomView; view: GameView; userId: string; busy: boolean; error: string; onRematch(): void; onLeave(): void; }) {
  const isHost = room.hostId === userId;
  const winner = view.winner;
  const won = winner?.winnerUserIds.includes(userId) ?? false;
  return <motion.div className="result-screen stack" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
    <div className={`result-hero ${won ? 'result-win' : 'result-lose'}`}><span className="eyebrow">{MODE_CONFIGS[view.mode].label} · Ván đấu kết thúc</span><h1>{won ? 'Bạn đã thắng!' : 'Ván này chưa dành cho bạn.'}</h1><p>{winner?.winningSide === 'sheriff' ? 'Cảnh sát trưởng và đồng đội giữ được miền Tây.' : winner?.winningSide === 'outlaws' ? 'Băng tội phạm đã làm chủ cuộc chơi.' : winner?.winningSide === 'renegade' ? 'Kẻ phản bội là người cuối cùng còn đứng.' : 'Tay súng cuối cùng còn trụ lại đã thắng.'}</p><div className="winner-list">{winner?.winnerUserIds.map((id) => <span className="winner-chip" key={id}>{view.players.find((p) => p.userId === id)?.username ?? id}</span>)}</div></div>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="panel result-roster"><h2>Vai trò được lật mở</h2><div className="result-grid">{view.players.map((player) => <div className={`result-player ${!player.alive ? 'is-out' : ''}`} key={player.userId}><div className="result-avatar">{player.characterIds[0] && CHARACTER_ASSETS[player.characterIds[0]] ? <img src={CHARACTER_ASSETS[player.characterIds[0]]} alt={characterName(player.characterIds[0])} /> : <span>♠</span>}</div><div><strong>{player.username}</strong><small>{player.characterIds.map(characterName).join(' · ')}</small><span className="result-role">{player.role ? (player.role === 'sheriff' ? 'Cảnh sát trưởng' : player.role === 'deputy' ? 'Phó cảnh sát' : player.role === 'outlaw' ? 'Tội phạm' : 'Kẻ phản bội') : 'Không vai trò'} · {player.hp} máu</span></div></div>)}</div></section>
    <div className="result-actions">{isHost && <button className="btn btn-primary" disabled={busy} onClick={onRematch}>Chơi lại ván mới</button>}<button className="btn btn-secondary" disabled={busy} onClick={onLeave}>Rời bàn</button></div>
  </motion.div>;
}
