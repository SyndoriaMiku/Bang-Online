import { motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { CardInstance, GameAction, GameEvent, GameUpdatePayload, GameView, PendingView, PublicPlayerView, RoomView } from '@bang/game';
import { CARD_DEFINITIONS, MODE_CONFIGS } from '@bang/game';
import { CHARACTER_PORTRAIT_ASSETS, ROLE_ASSETS } from '../../lib/assets';
import { cardDescription, cardLabel, getCharacterName, getEventDescription, getEventName, getModeLabel } from '../../lib/cardPresentation';
import { buildPendingAction, type PendingSelection } from '../../lib/gameActions';
import { buildPlayAction, type PlaySelection } from '../../lib/playActions';
import { getBangRange, getBangTargetCandidates, getLeMatTargetCandidates, getPlayTargetCandidates, getSeatDistance, initialPlayTarget, requiresPlayerTarget, TARGET_MODE_KEYS, type TargetCandidate } from '../../lib/targeting';
import { getSeatViewForPlayer } from '../../lib/seatView';
import { useLanguage, type TranslationKey } from '../../lib/i18n';
import { CardBack, CardTile } from './CardTile';
import { CharacterCard } from './CharacterCard';
import { buildGameAnimations, GameAnimationOverlay, type GameAnimation } from './GameAnimations';
import { RoomDeckPreview } from './DeckPreview';

function hasAbility(player: Pick<PublicPlayerView, 'characterIds' | 'copiedCharacterId' | 'drawnCharacterIds'>, id: string): boolean {
  return player.characterIds.includes(id) || player.copiedCharacterId === id || player.drawnCharacterIds.includes(id);
}

interface IntentSelection {
  cardId: string;
  targetId?: string;
  targetMode?: 'hand' | 'inPlay';
  targetCardId?: string;
  discardCardId?: string;
}

const COST_CARD_KEYS = new Set(['brawl', 'rag_time', 'springfield', 'tequila', 'whisky', 'mira']);
const GREEN_ACTIVE_KEYS = new Set(['buffalo_rifle', 'can_can', 'canteen', 'conestoga', 'derringer', 'howitzer', 'knife', 'pepperbox', 'pony_express']);
const GREEN_REACTIVE_KEYS = new Set(['bible', 'iron_plate', 'sombrero', 'ten_gallon_hat']);

function characterName(id: string, language: 'vi' | 'en'): string {
  return getCharacterName(id, language);
}

function roleLabel(role: NonNullable<PublicPlayerView['role']>, _language: 'vi' | 'en', t: (key: TranslationKey) => string): string {
  return t(({ sheriff: 'role.sheriff', deputy: 'role.deputy', outlaw: 'role.outlaw', renegade: 'role.renegade' } as const)[role] as TranslationKey);
}

function roleObjective(role: NonNullable<PublicPlayerView['role']> | null, t: (key: TranslationKey) => string): string {
  const key = role
    ? ({ sheriff: 'game.roleObjective.sheriff', deputy: 'game.roleObjective.deputy', outlaw: 'game.roleObjective.outlaw', renegade: 'game.roleObjective.renegade' } as const)[role]
    : 'game.roleObjective.ffa';
  return t(key as TranslationKey);
}

function EventLog({ events, view }: { events: GameEvent[]; view: GameView }) {
  const { language, t } = useLanguage();
  const [lines, setLines] = useState<GameEvent[]>([]);
  const lastVersion = useRef<number | null>(null);
  const playerName = (id: unknown) => view.players.find((player) => player.userId === id)?.username ?? t('game.gunslinger');
  useEffect(() => {
    if (lastVersion.current !== null && view.version < lastVersion.current) {
      lastVersion.current = null;
      setLines([]);
    }
    if (!events.length || lastVersion.current === view.version) return;
    lastVersion.current = view.version;
    const relevant = events.filter((event) => event.type !== 'card_drawn' && (
      (event.type === 'card_played' && Boolean(event.card)) ||
      ['damage', 'heal', 'player_eliminated', 'turn_started', 'game_finished', 'dynamite_exploded', 'card_discarded', 'wws_event_revealed', 'hand_revealed', 'ricochet_attack'].includes(event.type)
    ));
    if (relevant.length) setLines((current) => [...relevant, ...current].slice(0, 8));
  }, [events, view]);
  const visibleLines = lines.map((event) => {
    if (event.type === 'card_played' && event.card) {
      const card = event.card as CardInstance;
      return t('game.event.played', { name: playerName(event.playerId), card: cardLabel(card.key, language) });
    }
    if (event.type === 'damage') return t('game.event.damage', { name: playerName(event.targetId), count: Number(event.amount ?? 1) });
    if (event.type === 'heal') return t('game.event.heal', { name: playerName(event.playerId), count: Number(event.amount ?? 1) });
    if (event.type === 'player_eliminated') return t('game.event.eliminated', { name: playerName(event.playerId) });
    if (event.type === 'turn_started') return t('game.event.turn', { name: playerName(event.playerId) });
    if (event.type === 'game_finished') return t('game.event.finished');
    if (event.type === 'dynamite_exploded') return t('game.event.dynamite', { name: playerName(event.playerId) });
    if (event.type === 'card_revealed' && event.card) {
      const revealed = event.card as CardInstance;
      const revealedLabel = cardLabel(revealed.key, language);
      if (event.reason === 'black-jack') {
        const redResult = revealed.suit === 'hearts' || revealed.suit === 'diamonds';
        return t('game.event.blackJackReveal', {
          name: playerName(event.playerId),
          card: revealedLabel,
          result: t(redResult ? 'game.revealRed' : 'game.revealBlack'),
        });
      }
      return t('game.event.revealed', { name: playerName(event.playerId), card: revealedLabel });
    }
    if (event.type === 'card_discarded') return t('game.event.discard', { name: playerName(event.playerId) });
    if (event.type === 'wws_event_revealed') return t('game.event.wwsRevealed', { event: getEventName(String(event.eventKey), language) });
    if (event.type === 'ricochet_attack') return t('game.event.ricochet', { name: playerName(event.playerId), target: playerName(event.targetId), card: event.targetCard ? cardLabel((event.targetCard as CardInstance).key, language) : '' });
    if (event.type === 'hand_revealed') {
      const revealed = Array.isArray(event.cards) ? (event.cards as CardInstance[]).map((card) => cardLabel(card.key, language)).join(', ') : '';
      return t('game.event.handRevealed', { name: playerName(event.playerId), cards: revealed || '—' });
    }
    return '';
  });
  return <section className="game-log" aria-label={t('game.logTitle')}><h3>{t('game.logTitle')}</h3>{visibleLines.length === 0 ? <p className="hint">{t('game.noEvents')}</p> : <ul>{visibleLines.map((line, index) => <li key={`${index}-${lines[index]?.type}`}>{line}</li>)}</ul>}</section>;
}

type PreviewAnchor = { x: number; y: number } | null;

function isMobilePreview(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
}


type TablePreview = { kind: 'card'; card: CardInstance } | { kind: 'character'; player: PublicPlayerView };

function anchorOf(event: { clientX?: number; clientY?: number }): PreviewAnchor {
  return typeof event.clientX === 'number' && typeof event.clientY === 'number' ? { x: event.clientX, y: event.clientY } : null;
}

function SeatCard({ player, isSelf, isTurn, selectedTarget, canTarget, distance, bangRange, inBangRange, targetBadge, onSelect, style, side = 'left', horizontal = false, onPreviewCard, onPreviewCharacter, canSelectHand = false, onSelectHand, selectableGearIds, onSelectGear }: {
  player: PublicPlayerView; isSelf: boolean; isTurn: boolean; selectedTarget: boolean; canTarget: boolean; side?: 'left' | 'right'; horizontal?: boolean;
  distance?: number; bangRange?: number; inBangRange?: boolean; targetBadge?: string; onSelect?: () => void; style?: CSSProperties;
  onPreviewCard?: (card: CardInstance | null, anchor?: PreviewAnchor, pinned?: boolean, sheet?: boolean, origin?: HTMLElement | null) => void;
  onPreviewCharacter?: (player: PublicPlayerView, anchor?: PreviewAnchor, pinned?: boolean, sheet?: boolean, origin?: HTMLElement | null) => void;
  canSelectHand?: boolean; onSelectHand?: () => void; selectableGearIds?: Set<string>; onSelectGear?: (cardId: string) => void;
}) {
  const { language, t } = useLanguage();
  const character = player.characterIds[0] ? characterName(player.characterIds[0], language) : '';
  const portrait = player.characterIds[0] ? CHARACTER_PORTRAIT_ASSETS[player.characterIds[0]] : undefined;
  const copiedCharacter = player.copiedCharacterId ? ` → ${characterName(player.copiedCharacterId, language)}` : '';
  const handSelectable = Boolean(canSelectHand && onSelectHand);
  const hasSelectableGear = Boolean(selectableGearIds && selectableGearIds.size > 0);
  const roleClass = `seat-role-${player.role ?? 'none'}`;
  const handMarkerInner = <>
    <span className="seat-hand-fan-cards"><span className="seat-hand-fan-card"><CardBack compact /></span></span><b>×{player.handCount}</b>
  </>;
  const handMarker = player.handCount > 0 ? (handSelectable
    ? <button type="button" className="seat-hand-fan seat-hand-button is-targetable" aria-label={t('game.pickFromHand', { name: player.username })} onClick={(event) => { event.stopPropagation(); onSelectHand?.(); }} onFocus={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>{handMarkerInner}</button>
    : <span className="seat-hand-fan" aria-label={t('game.handCount', { count: player.handCount })}>{handMarkerInner}</span>) : null;
  return <div className={`seat-card seat-side-${side} ${horizontal ? 'seat-horizontal' : ''} ${roleClass} ${isSelf ? 'seat-self' : ''} ${isTurn ? 'seat-turn' : ''} ${inBangRange ? 'seat-in-range' : ''} ${canTarget ? 'seat-targetable' : ''} ${selectedTarget ? 'seat-targeted' : ''} ${!player.alive ? 'seat-dead' : ''} ${handSelectable || hasSelectableGear ? 'seat-source-target' : ''}`} style={style} role="button" tabIndex={0} aria-pressed={selectedTarget}
    onMouseEnter={(event) => onPreviewCharacter?.(player, anchorOf(event))}
    onMouseLeave={() => onPreviewCard?.(null)}
    onFocus={() => onPreviewCharacter?.(player, null)}
    onBlur={() => onPreviewCard?.(null)}
    onClick={(event) => { if (canTarget && onSelect) { event.stopPropagation(); onSelect(); return; } event.stopPropagation(); onPreviewCharacter?.(player, anchorOf(event), true, false, event.currentTarget); }}
    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (canTarget && onSelect) onSelect(); else onPreviewCharacter?.(player, null, true, false, event.currentTarget as HTMLElement); } }}>
    <div className="seat-topline"><span className="seat-number">{String(player.seat + 1).padStart(2, '0')}</span>{player.role ? <span className={`role-chip role-chip-${player.role}`}>{roleLabel(player.role, language, t)}</span> : isSelf ? <span className="role-chip role-chip-none">{t('game.noRole')}</span> : null}{isTurn && <span className="turn-chip">{t('game.turnChip')}</span>}</div>
    <div className="seat-body"><div className="seat-portrait-frame">{portrait ? <img className="seat-portrait" src={portrait} alt={character} draggable={false} /> : <div className="portrait-fallback">♠</div>}</div><div className="seat-meta"><strong>{player.username}{isSelf ? ` (${t('room.you')})` : ''}</strong><small>{player.characterIds.map((id) => characterName(id, language)).join(' · ') || t('game.noCards')}{copiedCharacter}{player.drawnCharacterIds.length > 0 ? ` · ${player.drawnCharacterIds.map((id) => characterName(id, language)).join(' / ')}` : ''}</small><div className="seat-vitals"><div className={`hp-row ${player.alive && player.hp * 2 <= player.maxHp ? 'is-low' : ''}`} aria-label={`${player.hp}/${player.maxHp}`}>{Array.from({ length: Math.max(player.maxHp, 0) }, (_, i) => <span key={i} className={`hp-bullet ${i < player.hp ? 'filled' : ''}`} />)}<b>{player.hp}/{player.maxHp}</b></div>{handMarker}</div></div></div>
    {!isSelf && player.alive && distance !== undefined && bangRange !== undefined && <span className={`seat-range ${inBangRange ? 'is-in-range' : 'is-out-of-range'}`} aria-label={`${t('game.rangeDistance', { distance, range: bangRange })} · ${t(inBangRange ? 'game.rangeWithin' : 'game.rangeOutside')}`}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7.4" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M12 1.8v3.5M12 18.7v3.5M1.8 12h3.5M18.7 12h3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg><b>{distance}</b></span>}
    <div className={`seat-gear-panel ${player.inPlay.length === 0 ? 'is-empty' : ''}`}>
      <div className="seat-gear">{player.inPlay.map((item) => { const color = CARD_DEFINITIONS[item.key]?.color ?? 'brown'; const selectable = Boolean(selectableGearIds?.has(item.id) && onSelectGear); return <span key={`gear-${item.id}`} className={`gear-card gear-card-${color} ${selectable ? 'is-targetable' : ''}`} onMouseEnter={(event) => { event.stopPropagation(); onPreviewCard?.(item, anchorOf(event), false); }} onMouseLeave={() => onPreviewCard?.(null)} onClick={(event) => { event.stopPropagation(); if (selectable) { onSelectGear?.(item.id); return; } onPreviewCard?.(item, anchorOf(event), true, false, event.currentTarget as HTMLElement); }}><CardTile card={item} /></span>; })}{player.inPlay.map((item) => { const color = CARD_DEFINITIONS[item.key]?.color ?? 'brown'; const selectable = Boolean(selectableGearIds?.has(item.id) && onSelectGear); return <button type="button" key={`chip-${item.id}`} className={`gear-chip gear-chip-${color} ${selectable ? 'is-targetable' : ''}`} onClick={(event) => { event.stopPropagation(); if (selectable) { onSelectGear?.(item.id); return; } onPreviewCard?.(item, anchorOf(event), true); }} onFocus={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>{cardLabel(item.key, language)}</button>; })}</div>
    </div>
    {canTarget && targetBadge && <span className="seat-target-badge">{targetBadge}</span>}
    {selectedTarget && <span className="seat-target-mark" aria-hidden="true">◎</span>}
    {!player.alive && <span className="seat-out">{t('game.out')}</span>}
  </div>;
}
function PendingPanel({ pending, view, choice, setChoice, selectedCards, setSelectedCards, busy, onSubmit }: {
  pending: PendingView; view: GameView; choice: PendingSelection; setChoice(value: PendingSelection): void; selectedCards: string[]; setSelectedCards(ids: string[]): void; busy: boolean; onSubmit(action: GameAction): void;
}) {
  const { language, t } = useLanguage();
  const hand = view.you.hand;
  const isMine = pending.playerId === view.you.userId;
  if (!isMine) return <div className="pending-wait"><span className="spinner" /><span>{t('game.waiting', { name: view.players.find((p) => p.userId === pending.playerId)?.username ?? t('game.otherPlayer') })}</span></div>;
  const submit = () => { const action = buildPendingActionExact(pending, choice, selectedCards); if (action) onSubmit(action); };
  const kind = pending.kind;
  const calamity = hasAbility(view.you, 'calamity-janet');
  const elena = hasAbility(view.you, 'elena-fuente');
  const activePlayer = view.players.find((player) => player.seat === view.currentSeat);
  const myInPlayDisabled = view.activeEvent === 'lasso' || Boolean(activePlayer && activePlayer.userId !== view.you.userId && hasAbility(activePlayer, 'belle-star'));
  const bangLike = hand.find((card) => card.key === 'bang') ?? (calamity ? hand.find((card) => card.key === 'missed') : undefined);
  const bigSpencer = hasAbility(view.you, 'big-spencer');
  const handMissedOptions = (elena ? hand : hand.filter((card) => card.key === 'missed' || card.key === 'dodge' || card.key === 'chay_nguoc' || (card.key === 'bang' && (calamity || view.activeEvent === 'showdown' || view.wwsActiveEvent === 'showdown')))).filter((card) => !(bigSpencer && card.key === 'missed'));
  const missedOptions = [...handMissedOptions, ...(myInPlayDisabled ? [] : view.you.inPlay.filter((card) => GREEN_REACTIVE_KEYS.has(card.key) && card.placedTurnId !== undefined && (view.turnId ?? 0) > card.placedTurnId))];
  return <div className="pending-panel"><span className="eyebrow">{t('game.pendingMe')}</span><h3>{pendingTitle(kind, t, pending)}</h3>
    {kind === 'bang_respond' && 'lucky' in pending && pending.lucky ? <div className="pending-choice-row">{(pending.lucky as { cards: CardInstance[]; outcomes: boolean[] }).cards.map((c: CardInstance, index: number) => <button type="button" key={c.id} className={`pending-option ${choice.cardId === c.id ? 'is-selected' : ''}`} onClick={() => { setChoice({ ...choice, choice: 'lucky_duke', cardId: c.id }); onSubmit({ type: 'lucky_duke_choice', cardId: c.id }); }}>{cardLabel(c.key, language)} · {t((pending.lucky as { outcomes: boolean[] }).outcomes[index] ? 'pending.luckySuccess' : 'pending.luckyFail')}</button>)}</div>
      : kind === 'bang_respond' ? <div className="pending-choice-row">{missedOptions.map((option) => <button key={option.id} type="button" className={`btn btn-primary btn-small ${choice.choice === 'play_missed' && choice.cardId === option.id ? 'is-selected' : ''}`} disabled={busy} onClick={() => setChoice({ choice: 'play_missed', cardId: option.id })}>{cardLabel(option.key, language)}</button>)}{(() => { const unusedBarrels = [...(hasAbility(view.you, 'jourdonnais') && !('barrelsUsed' in pending && pending.barrelsUsed.includes('innate')) ? ['innate'] : []), ...(myInPlayDisabled ? [] : view.you.inPlay.filter((card) => card.key === 'barrel' && !('barrelsUsed' in pending && pending.barrelsUsed.includes(card.id))).map((card) => card.id))]; return unusedBarrels.map((barrelId) => <button key={barrelId} type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => setChoice({ choice: 'use_barrel', barrelId })}>{barrelId === 'innate' ? t('pending.innateBarrel') : t('pending.barrel')}</button>); })()}{!('ricochetCardId' in pending) && hand.filter((card) => card.key === 'fuga').map((card) => <button key={card.id} type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'fuga_respond', cardId: card.id })}>{t('pending.fuga')}</button>)}{!('ricochetCardId' in pending) && hand.filter((card) => card.key === 'salvo').map((card) => <button key={card.id} type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'fuga_respond', cardId: card.id })}>{t('pending.salvoPlay')}</button>)}<button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'bang_respond', choice: 'pass' })}>{t('pending.pass')}</button></div>
      : kind === 'duel' || kind === 'indians_response' ? <div className="pending-choice-row">{bangLike ? <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: kind === 'duel' ? 'duel_choice' : 'indians_choice', choice: 'discard_bang', cardId: bangLike.id })}>{t('pending.discardCard', { card: bangLike.key === 'missed' ? cardLabel('missed', language) : cardLabel('bang', language) })}</button> : null}{kind === 'indians_response' && hasAbility(view.you, 'mick-defender') && missedOptions.map((option) => <button key={`mick-${option.id}`} type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'indians_choice', choice: 'play_missed', cardId: option.id })}>{t('pending.missed')}</button>)}<button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: kind === 'duel' ? 'duel_choice' : 'indians_choice', choice: 'take_damage' })}>{t('pending.damage')}</button></div>
      : kind === 'lethal_save' ? <div className="pending-actions-column">{hand.some((card) => card.key === 'beer') && view.players.filter((player) => player.alive).length > 2 ? <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'lethal_respond', choice: 'play_beer', cardId: hand.find((card) => card.key === 'beer')!.id })}>{t('pending.beerSave')}</button> : null}{hasAbility(view.you, 'sid-ketchum') && <><span className="hint">{t('pending.sidHint', { count: selectedCards.length })}</span><div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact selected={selectedCards.includes(card.id)} disabled={busy} onClick={() => setSelectedCards(selectedCards.includes(card.id) ? selectedCards.filter((id) => id !== card.id) : selectedCards.length < 2 ? [...selectedCards, card.id] : selectedCards)} />)}</div><button type="button" className="btn btn-secondary btn-small" disabled={busy || selectedCards.length !== 2} onClick={() => onSubmit({ type: 'lethal_respond', choice: 'sid_heal', cardIds: selectedCards })}>{t('pending.sidUse')}</button></>}<button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'lethal_respond', choice: 'pass' })}>{t('pending.accept')}</button></div>
      : kind === 'brawl_choice' ? (() => { const target = 'targetId' in pending ? view.players.find((p) => p.userId === pending.targetId) : undefined; return <div className="pending-choice-row">{target && target.handCount > 0 && <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'brawl_choice', targetMode: 'hand' })}>{t('pending.brawlHand')}</button>}{target?.inPlay.map((card) => <button type="button" key={card.id} className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'brawl_choice', targetMode: 'inPlay', targetCardId: card.id })}>{t('pending.discardCard', { card: cardLabel(card.key, language) })}</button>)}</div>; })()
      : kind === 'discard_excess' || kind === 'kit_choose' ? <div className="pending-card-picker">{(() => { const cards = kind === 'kit_choose' && 'cards' in pending ? pending.cards : hand; const need = kind === 'discard_excess' && 'count' in pending ? pending.count : kind === 'kit_choose' && 'chooseCount' in pending ? pending.chooseCount : 0; return <><p className="hint">{t('pending.pickCount', { count: need, selected: selectedCards.length })}</p><div className="pending-card-row">{cards.map((card) => { const sel = selectedCards.includes(card.id); return <CardTile key={card.id} card={card} compact selected={sel} disabled={busy} onClick={() => setSelectedCards(sel ? selectedCards.filter((id) => id !== card.id) : selectedCards.length < need ? [...selectedCards, card.id] : selectedCards)} />; })}</div><button type="button" className="btn btn-primary btn-small" disabled={busy || selectedCards.length !== need} onClick={() => kind === 'discard_excess' ? onSubmit({ type: 'discard_cards', cardIds: selectedCards }) : onSubmit({ type: 'kit_choose', cardIds: selectedCards })}>{t('pending.confirm')}</button></>; })()}</div>
      : kind === 'vera_custer_copy' ? <div className="pending-choice-row">{('options' in pending && Array.isArray(pending.options) ? pending.options : []).map((id) => <button key={id} type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'choose_vera_copy', characterId: id })}>{getCharacterName(id, language)}</button>)}<button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'choose_vera_copy', characterId: '' })}>{t('pending.veraSkip')}</button></div>
      : kind === 'pat_brennan_choice' ? <div className="pending-actions-column"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'pat_brennan_choice', choice: 'deck' })}>{t('pending.patDeck')}</button><div className="pending-card-row">{('cards' in pending && Array.isArray(pending.cards) ? pending.cards : []).map((entry) => <div className="pat-choice" key={`${entry.playerId}-${entry.card.id}`}><span className="hint">{view.players.find((player) => player.userId === entry.playerId)?.username}</span><CardTile card={entry.card} compact disabled={busy} onClick={() => onSubmit({ type: 'pat_brennan_choice', choice: 'inPlay', playerId: entry.playerId, cardId: entry.card.id })} /></div>)}</div></div>
      : kind === 'draw_modifier_choice' ? <div className="pending-choice-row">{('modifiers' in pending ? pending.modifiers : []).map((modifier) => <button type="button" key={modifier} className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'choose_draw_modifier', modifier })}>{modifierLabel(modifier, t)}</button>)}</div>
      : kind === 'jesse_source' ? <div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'jesse_source', source: 'deck' })}>{t('pending.deck')}</button>{('targets' in pending ? pending.targets : []).map((target) => <button type="button" key={target} className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'jesse_source', source: target })}>{t('pending.takeFromPlayer', { name: view.players.find((p) => p.userId === target)?.username ?? target })}</button>)}</div>
      : kind === 'pedro_source' ? <div className="pending-actions-column"><span className="hint">{t('pending.pedroPick')}</span><div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'pedro_source', source: 'deck' })}>{t('pending.deck')}</button></div>{view.discard.length > 0 && <div className="pending-card-row">{view.discard.map((card) => <CardTile key={card.id} card={card} compact disabled={busy} onClick={() => onSubmit({ type: 'pedro_source', source: 'discard', cardId: card.id })} />)}</div>}</div>
      : kind === 'general_store_pick' ? <div className="pending-card-row">{('cards' in pending ? pending.cards : []).map((card) => <CardTile key={card.id} card={card} compact onClick={() => onSubmit({ type: 'general_store_pick', cardId: card.id })} />)}</div>
      : kind === 'draw_check_choice' ? <div className="pending-card-row">{('cards' in pending ? pending.cards : []).map((card) => <CardTile key={card.id} card={card} compact selected={choice.cardId === card.id} onClick={() => setChoice({ cardId: card.id })} />)}</div>
      : kind === 'evelyn_draw_choice' ? <div className="pending-actions-column"><span className="hint">{t('pending.evelynDrawHint')}</span><div className="pending-choice-row">{[0, 1, 2].map((count) => <button key={count} type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'evelyn_draw_choice', choice: count as 0 | 1 | 2 })}>{t('pending.evelynDrawOption', { count, skip: 2 - count })}</button>)}</div></div>
      : kind === 'evelyn_target' ? <div className="pending-actions-column"><span className="hint">{t('pending.evelynTargetHint', { count: 'remaining' in pending ? pending.remaining : 0 })}</span><div className="pending-choice-row">{('targets' in pending && Array.isArray(pending.targets) ? pending.targets : []).map((id) => <button key={id} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'evelyn_target', targetId: id })}>{view.players.find((player) => player.userId === id)?.username ?? id}</button>)}</div></div>
      : kind === 'lemonade_jim' ? <div className="pending-actions-column"><span className="hint">{t('pending.lemonadeHint')}</span><div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact disabled={busy} onClick={() => onSubmit({ type: 'lemonade_jim_choice', cardId: card.id })} />)}</div><button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'lemonade_jim_choice' })}>{t('pending.skip')}</button></div>
      : kind === 'mick_defender' ? <div className="pending-actions-column"><span className="hint">{t('pending.mickHint', { card: 'cardKey' in pending ? cardLabel(String(pending.cardKey), language) : '' })}</span><div className="pending-choice-row">{missedOptions.map((option) => <button key={option.id} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'mick_defender_choice', useMissed: true, cardId: option.id })}>{cardLabel(option.key, language)}</button>)}</div><button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'mick_defender_choice', useMissed: false })}>{t('pending.takeEffect')}</button></div>
      : kind === 'youl_grinner_gift' ? <div className="pending-actions-column"><span className="hint">{t('pending.youlHint')}</span><div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact disabled={busy} onClick={() => onSubmit({ type: 'youl_grinner_gift', cardId: card.id })} />)}</div></div>
      : kind === 'lee_van_kliff' ? <div className="pending-actions-column"><span className="hint">{t('pending.leeHint', { card: 'cardKey' in pending ? cardLabel(String(pending.cardKey), language) : '' })}</span><div className="pending-choice-row">{hand.filter((card) => card.key === 'bang' || (hasAbility(view.you, 'calamity-janet') && card.key === 'missed')).map((card) => <button key={card.id} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'lee_van_kliff_choice', cardId: card.id })}>{cardLabel(card.key, language)}</button>)}</div><button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'lee_van_kliff_choice' })}>{t('pending.skip')}</button></div>
      : kind === 'bandidos_choice' ? (() => { const need = Math.min(2, hand.length); return <div className="pending-actions-column"><span className="hint">{t('pending.bandidosHint')}</span>{need > 0 && <div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact selected={selectedCards.includes(card.id)} onClick={() => setSelectedCards(selectedCards.includes(card.id) ? selectedCards.filter((id) => id !== card.id) : selectedCards.length < need ? [...selectedCards, card.id] : selectedCards)} />)}</div>}<div className="pending-choice-row">{need > 0 && <button type="button" className="btn btn-primary btn-small" disabled={busy || selectedCards.length !== need} onClick={() => onSubmit({ type: 'bandidos_choice', choice: 'discard', cardIds: selectedCards })}>{t('pending.bandidosDiscard')}</button>}<button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'bandidos_choice', choice: 'lose_life' })}>{t('pending.bandidosLife')}</button></div></div>; })()
      : kind === 'poker_discard' ? <div className="pending-actions-column"><span className="hint">{t('pending.pokerDiscardHint')}</span><div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact disabled={busy} onClick={() => onSubmit({ type: 'poker_discard', cardId: card.id })} />)}</div></div>
      : kind === 'poker_take' ? <div className="pending-actions-column"><span className="hint">{t('pending.pokerTakeHint')}</span><div className="pending-card-row">{('cards' in pending && Array.isArray(pending.cards) ? pending.cards : []).map((card) => <CardTile key={card.id} card={card} compact selected={selectedCards.includes(card.id)} onClick={() => setSelectedCards(selectedCards.includes(card.id) ? selectedCards.filter((id) => id !== card.id) : selectedCards.length < 2 ? [...selectedCards, card.id] : selectedCards)} />)}</div><button type="button" className="btn btn-primary btn-small" disabled={busy || selectedCards.length < 1} onClick={() => { const action = buildPendingActionExact(pending, choice, selectedCards); if (action) onSubmit(action); }}>{t('pending.confirm')}</button></div>
      : kind === 'saved_choice' ? <div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'saved_choice', choice: 'hand' })}>{t('pending.savedHand')}</button><button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'saved_choice', choice: 'deck' })}>{t('pending.savedDeck')}</button></div>
      : kind === 'shotgun_discard' ? <div className="pending-actions-column"><span className="hint">{t('pending.shotgunHint')}</span><div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact disabled={busy} onClick={() => onSubmit({ type: 'shotgun_discard', cardId: card.id })} />)}</div></div>
      : kind === 'fanning_target' ? <div className="pending-choice-row">{(('targets' in pending && Array.isArray(pending.targets) ? pending.targets : []) as string[]).map((id) => <button key={id} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'fanning_target', targetId: id })}>{view.players.find((p) => p.userId === id)?.username ?? id}</button>)}</div>
      : kind === 'salvo_offer' ? <div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy || !('savedId' in pending)} onClick={() => { const salvo = hand.find((c) => c.key === 'salvo'); if (salvo) onSubmit({ type: 'salvo_play', cardId: salvo.id }); }}>{t('pending.salvoPlay')}</button><button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'salvo_skip' })}>{t('pending.skip')}</button></div>
      : kind === 'daltons_discard' ? <div className="pending-actions-column"><span className="hint">{t('pending.daltonsHint')}</span><div className="pending-card-row">{view.you.inPlay.map((card) => <button key={card.id} type="button" className="target-gear-button" disabled={busy} onClick={() => onSubmit({ type: 'daltons_discard', cardId: card.id })}>{cardLabel(card.key, language)}</button>)}</div></div>
      : kind === 'blood_brothers' ? <div className="pending-actions-column"><span className="hint">{t('pending.bloodHint')}</span><div className="pending-choice-row">{('targets' in pending && Array.isArray(pending.targets) ? pending.targets : []).map((id) => <button key={String(id)} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'blood_brothers_choice', targetId: String(id) })}>{view.players.find((player) => player.userId === id)?.username ?? String(id)}</button>)}</div></div>
      : kind === 'hard_liquor' ? <div className="pending-actions-column"><span className="hint">{t('pending.hardLiquorHint')}</span><div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'hard_liquor_choice', choice: 'heal' })}>{t('pending.hardLiquorHeal')}</button><button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'hard_liquor_choice', choice: 'draw' })}>{t('pending.hardLiquorDraw')}</button></div></div>
      : kind === 'ranch_choice' ? <div className="pending-actions-column"><span className="hint">{t('pending.ranchHint')}</span><div className="pending-card-row">{hand.map((card) => <CardTile key={card.id} card={card} compact selected={selectedCards.includes(card.id)} onClick={() => setSelectedCards(selectedCards.includes(card.id) ? selectedCards.filter((id) => id !== card.id) : [...selectedCards, card.id])} />)}</div><div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'ranch_choice', cardIds: selectedCards })}>{t('pending.confirm')}</button><button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onSubmit({ type: 'ranch_choice', cardIds: [] })}>{t('pending.skip')}</button></div></div>
      : kind === 'peyote_guess' ? <div className="pending-actions-column"><span className="hint">{t('pending.peyoteHint')}</span><div className="pending-choice-row"><button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'peyote_guess', color: 'red' })}>{t('pending.red')}</button><button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'peyote_guess', color: 'black' })}>{t('pending.black')}</button>{('allowDraw' in pending && pending.allowDraw) && <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'peyote_guess', draw: true })}>{t('pending.peyoteDraw')}</button>}</div></div>
      : kind === 'russian_roulette' ? (() => { const options = hand.filter((card) => card.key === 'missed' || card.key === 'dodge' || card.key === 'chay_nguoc' || (card.key === 'bang' && (calamity || view.activeEvent === 'showdown' || view.wwsActiveEvent === 'showdown')) || elena); return <div className="pending-actions-column"><span className="hint">{options.length > 0 ? t('pending.russianHint') : t('pending.russianNoCard')}</span><div className="pending-choice-row">{options.length > 0 ? options.map((card) => <button key={card.id} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'russian_roulette_choice', choice: 'play_missed', cardId: card.id })}>{cardLabel(card.key, language)}</button>) : <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => onSubmit({ type: 'russian_roulette_choice', choice: 'take_damage' })}>{t('pending.russianDamage')}</button>}</div></div>; })()
      : null}
    {(['play_missed', 'use_barrel'].includes(choice.choice ?? '') || (kind === 'draw_check_choice' && choice.cardId)) && <button type="button" className="btn btn-primary btn-small" disabled={busy || !buildPendingActionExact(pending, choice, selectedCards)} onClick={submit}>{t('pending.confirm')}</button>}
  </div>;
}

function buildPendingActionExact(pending: PendingView, choice: PendingSelection, selectedCards: string[]): GameAction | null {
  if (pending.kind === 'discard_excess' && 'count' in pending) {
    return selectedCards.length === pending.count && new Set(selectedCards).size === selectedCards.length
      ? { type: 'discard_cards', cardIds: selectedCards }
      : null;
  }
  if (pending.kind === 'kit_choose' && 'chooseCount' in pending) {
    return buildPendingAction(pending, { ...choice, cardIds: selectedCards });
  }
  if (pending.kind === 'poker_take') {
    return buildPendingAction(pending, { ...choice, cardIds: selectedCards });
  }
  return buildPendingAction(pending, choice);
}

function pendingTitle(kind: PendingView['kind'], t: (key: TranslationKey) => string, pending?: PendingView): string {
  switch (kind) {
    case 'bang_respond': return pending && 'ricochetCardId' in pending ? t('pending.ricochet') : t('pending.bang');
    case 'duel': return t('pending.duel');
    case 'indians_response': return t('pending.indians');
    case 'lethal_save': return t('pending.lethal');
    case 'discard_excess': return t('pending.discard');
    case 'draw_modifier_choice': return t('pending.modifier');
    case 'kit_choose': return t('pending.kit');
    case 'jesse_source': return t('pending.jesse');
    case 'pedro_source': return t('pending.pedro');
    case 'general_store_pick': return t('pending.store');
    case 'draw_check_choice': return t('pending.lucky');
    case 'brawl_choice': return t('pending.brawl');
    case 'vera_custer_copy': return t('pending.vera');
    case 'pat_brennan_choice': return t('pending.pat');
    case 'evelyn_draw_choice': return t('pending.evelynDraw');
    case 'evelyn_target': return t('pending.evelynTarget');
    case 'lemonade_jim': return t('pending.lemonadeJim');
    case 'mick_defender': return t('pending.mick');
    case 'youl_grinner_gift': return t('pending.youl');
    case 'lee_van_kliff': return t('pending.lee');
    case 'bandidos_choice': return t('pending.bandidos');
    case 'poker_discard': return t('pending.pokerDiscard');
    case 'poker_take': return t('pending.pokerTake');
    case 'saved_choice': return t('pending.saved');
    case 'shotgun_discard': return t('pending.shotgun');
    case 'fanning_target': return t('pending.fanning');
    case 'salvo_offer': return t('pending.salvo');
    case 'daltons_discard': return t('pending.daltons');
    case 'blood_brothers': return t('pending.blood');
    case 'hard_liquor': return t('pending.hardLiquor');
    case 'ranch_choice': return t('pending.ranch');
    case 'peyote_guess': return t('pending.peyote');
    case 'russian_roulette': return t('pending.russian');
  }
  return kind;
}

function modifierLabel(modifier: string, t: (key: TranslationKey) => string): string {
  const keys: Record<string, TranslationKey> = {
    'black-jack': 'pending.modifier.blackJack', 'jesse-jones': 'pending.modifier.jesse',
    'kit-carlson': 'pending.modifier.kit', 'pedro-ramirez': 'pending.modifier.pedro',
    'bill-noface': 'pending.modifier.billNoface', 'pixie-pete': 'pending.modifier.pixiePete',
    'pat-brennan': 'pending.modifier.patBrennan',
  };
  const key = keys[modifier];
  return key ? t(key) : modifier;
}

function RicochetPanel({ view, busy, onGameAction, onClose }: {
  view: GameView; busy: boolean; onGameAction(action: GameAction): Promise<boolean>; onClose(): void;
}) {
  const { language, t } = useLanguage();
  const [cardId, setCardId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [targetCardId, setTargetCardId] = useState('');
  const calamity = hasAbility(view.you, 'calamity-janet');
  const bangCards = view.you.hand.filter((card) => card.key === 'bang' || (calamity && card.key === 'missed'));
  const owners = view.players.filter((player) => player.alive && !player.leftTable && player.inPlay.length > 0);
  const owner = owners.find((player) => player.userId === ownerId);
  async function submit() {
    if (!cardId || !ownerId || !targetCardId) return;
    if (await onGameAction({ type: 'ricochet_attack', cardId, targetPlayerId: ownerId, targetCardId })) onClose();
  }
  return <div className="pending-overlay">
    <div className="pending-panel" role="dialog" aria-label={t('game.ricochetTitle')}>
      <span className="eyebrow">{t('game.ricochetEyebrow')}</span>
      <h3>{t('game.ricochetTitle')}</h3>
      <p className="hint">{t('game.ricochetHint')}</p>
      <label className="field"><span>{t('game.ricochetBang')}</span>
        <select value={cardId} onChange={(event) => setCardId(event.target.value)}>
          <option value="">—</option>
          {bangCards.map((card) => <option key={card.id} value={card.id}>{cardLabel(card.key, language)} · {card.rank}</option>)}
        </select>
      </label>
      <label className="field"><span>{t('game.ricochetOwner')}</span>
        <select value={ownerId} onChange={(event) => { setOwnerId(event.target.value); setTargetCardId(''); }}>
          <option value="">—</option>
          {owners.map((player) => <option key={player.userId} value={player.userId}>{player.username}</option>)}
        </select>
      </label>
      {owner && <label className="field"><span>{t('game.ricochetCard')}</span>
        <select value={targetCardId} onChange={(event) => setTargetCardId(event.target.value)}>
          <option value="">—</option>
          {owner.inPlay.map((card) => <option key={card.id} value={card.id}>{cardLabel(card.key, language)}</option>)}
        </select>
      </label>}
      <div className="pending-choice-row">
        <button type="button" className="btn btn-primary btn-small" disabled={busy || !cardId || !ownerId || !targetCardId} onClick={() => void submit()}>{t('game.ricochetConfirm')}</button>
        <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={onClose}>{t('game.cancel')}</button>
      </div>
    </div>
  </div>;
}

const DOROTHY_TARGET_KEYS = new Set([
  'bang', 'missed', 'jail', 'duel', 'panic', 'cat_balou', 'punch', 'tequila', 'rag_time', 'springfield',
  'can_can', 'conestoga', 'knife', 'derringer', 'pepperbox', 'buffalo_rifle', 'mira', 'sventagliata', 'tomahawk', 'fantasma',
]);

function DorothyPanel({ view, busy, onGameAction, onClose }: {
  view: GameView; busy: boolean; onGameAction(action: GameAction): Promise<boolean>; onClose(): void;
}) {
  const { language, t } = useLanguage();
  const [targetPlayerId, setTargetPlayerId] = useState('');
  const [cardKey, setCardKey] = useState('');
  const [cardTargetId, setCardTargetId] = useState('');
  const targets = view.players.filter((player) => player.alive && player.userId !== view.you.userId);
  const needsTarget = DOROTHY_TARGET_KEYS.has(cardKey);
  const aliveTargets = cardKey === 'fantasma' ? view.players.filter((player) => !player.alive && !player.leftTable) : view.players.filter((player) => player.alive);
  const cardKeys = Object.keys(CARD_DEFINITIONS).sort((a, b) => cardLabel(a, language).localeCompare(cardLabel(b, language), language));
  async function submit() {
    if (!targetPlayerId || !cardKey) return;
    const action: GameAction = { type: 'dorothy_rage', targetPlayerId, cardKey, ...(needsTarget && cardTargetId ? { targetId: cardTargetId } : {}) };
    if (await onGameAction(action)) onClose();
  }
  return <div className="pending-overlay">
    <div className="pending-panel" role="dialog" aria-label={t('game.dorothyTitle')}>
      <span className="eyebrow">{t('game.dorothyEyebrow')}</span>
      <h3>{t('game.dorothyTitle')}</h3>
      <p className="hint">{t('game.dorothyHint')}</p>
      <label className="field"><span>{t('game.dorothyTarget')}</span>
        <select value={targetPlayerId} onChange={(event) => { setTargetPlayerId(event.target.value); setCardTargetId(''); }}>
          <option value="">—</option>
          {targets.map((player) => <option key={player.userId} value={player.userId}>{player.username}</option>)}
        </select>
      </label>
      <label className="field"><span>{t('game.dorothyCard')}</span>
        <select value={cardKey} onChange={(event) => { setCardKey(event.target.value); setCardTargetId(''); }}>
          <option value="">—</option>
          {cardKeys.map((key) => <option key={key} value={key}>{cardLabel(key, language)}</option>)}
        </select>
      </label>
      {needsTarget && <div className="target-card-picker"><span className="hint">{t('game.dorothyCardTarget')}</span>
        <div className="pending-choice-row">
          {aliveTargets.map((player) => <button key={player.userId} type="button" className={`btn ${cardTargetId === player.userId ? 'btn-primary' : 'btn-secondary'} btn-small`} onClick={() => setCardTargetId(player.userId)}>{player.username}</button>)}
        </div>
      </div>}
      <div className="pending-choice-row">
        <button type="button" className="btn btn-primary btn-small" disabled={busy || !targetPlayerId || !cardKey || (needsTarget && !cardTargetId)} onClick={() => void submit()}>{t('game.dorothyConfirm')}</button>
        <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={onClose}>{t('game.cancel')}</button>
      </div>
    </div>
  </div>;
}

export function GameTable({ room, payload, userId, connected, error, busy, onGameAction, onLeave }: {
  room: RoomView; payload: GameUpdatePayload; userId: string; connected: boolean; error: string; busy: boolean;
  onGameAction(action: GameAction): Promise<boolean>; onLeave(): void;
}) {
  const { language, t } = useLanguage();
  const [intent, setIntent] = useState<IntentSelection | null>(null);
  const [selectedPendingCards, setSelectedPendingCards] = useState<string[]>([]);
  const [pendingChoice, setPendingChoice] = useState<PendingSelection>({});
  const view = payload.view;
  const mode = MODE_CONFIGS[view.mode];
  const activePlayer = view.players.find((p) => p.seat === view.currentSeat);
  const myTurn = view.currentSeat === view.you.seat && view.pending === null && view.turnStep === 'play' && view.you.alive;
  const [lematMode, setLematMode] = useState(false);
  const [showdownMode, setShowdownMode] = useState(false);
  const [sniperMode, setSniperMode] = useState(false);
  const [dorothyMode, setDorothyMode] = useState(false);
  const [ricochetMode, setRicochetMode] = useState(false);
  const selectedCard = intent ? [...view.you.hand, ...view.you.inPlay].find((c) => c.id === intent.cardId) ?? null : null;
  const lematActive = view.activeEvent !== 'lasso' && view.you.inPlay.some((card) => card.key === 'lemat');
  const showdownActive = view.activeEvent === 'showdown' || view.wwsActiveEvent === 'showdown';
  const sniperActive = view.activeEvent === 'sniper';
  const dorothyActive = view.activeEvent === 'dorothy-rage' || view.wwsActiveEvent === 'dorothy-rage';
  const ricochetActive = view.activeEvent === 'ricochet';
  const selectedInHand = Boolean(selectedCard && view.you.hand.some((item) => item.id === selectedCard.id));
  const candidates = selectedCard ? (showdownMode ? getBangTargetCandidates(view) : lematMode ? getLeMatTargetCandidates(view) : getPlayTargetCandidates(view, selectedCard)) : [];
  const targeted = selectedCard ? (lematMode || showdownMode || requiresPlayerTarget(selectedCard, view)) : false;
  const needsCostCard = Boolean(selectedCard && !showdownMode && !lematMode && COST_CARD_KEYS.has(selectedCard.key));
  const needsTargetMode = Boolean(selectedCard && !showdownMode && !lematMode && TARGET_MODE_KEYS.has(selectedCard.key));
  const costReady = !needsCostCard || Boolean(intent?.discardCardId);
  const activeCandidates = selectedCard && targeted && costReady ? candidates : [];
  const targetPlayer = intent?.targetId ? view.players.find((player) => player.userId === intent.targetId) ?? null : null;
  const targetCandidate = targetPlayer ? candidates.find((candidate) => candidate.userId === targetPlayer.userId) : undefined;
  const targetModes = targetCandidate?.availableModes ?? [];
  const selectingSource = Boolean(intent && selectedCard && targeted && needsTargetMode && costReady && intent.targetId);
  const canSelectTargetHand = Boolean(selectingSource && targetPlayer && targetModes.includes('hand') && targetPlayer.handCount > 0);
  const selectableGearIds = selectingSource && targetPlayer && targetModes.includes('inPlay')
    ? new Set(targetPlayer.inPlay.map((item) => item.id))
    : undefined;
  function isBangLikeForMira(card: CardInstance): boolean {
    if (view.activeEvent === 'showdown' || view.wwsActiveEvent === 'showdown') return true;
    return card.key === 'bang' || (card.key === 'missed' && hasAbility(view.you, 'calamity-janet'));
  }
  function canPayCost(card: CardInstance, cost: CardInstance): boolean {
    if (cost.id === card.id) return false;
    if (card.key === 'mira') return isBangLikeForMira(cost);
    return true;
  }
  const validCostCards = selectedCard && needsCostCard && selectedInHand
    ? view.you.hand.filter((item) => canPayCost(selectedCard, item))
    : [];
  const validCostIds = new Set(validCostCards.map((item) => item.id));
  const costPickerActive = Boolean(intent && selectedCard && needsCostCard && !intent.targetId && !lematMode && !showdownMode);
  function playSelection(card: CardInstance, current: IntentSelection | null): PlaySelection {
    const calamity = hasAbility(view.you, 'calamity-janet');
    const normalBang = card.key === 'bang' || (card.key === 'missed' && calamity);
    const sniper = sniperMode && normalBang;
    return {
      targetId: current?.targetId,
      targetMode: showdownMode || lematMode ? undefined : current?.targetMode,
      targetCardId: showdownMode || lematMode ? undefined : current?.targetCardId,
      discardCardId: showdownMode || lematMode ? undefined : current?.discardCardId,
      ...(lematMode ? { useLeMat: true } : {}),
      ...(showdownMode && !normalBang ? { asBang: true } : {}),
      ...(sniper ? { sniper: true } : {}),
    };
  }
  const hasPendingForMe = view.pending?.playerId === userId;
  const [showLog, setShowLog] = useState(false);
  const [sidMode, setSidMode] = useState(false);
  const [sidCards, setSidCards] = useState<string[]>([]);
  const [joseMode, setJoseMode] = useState(false);
  const [joseCards, setJoseCards] = useState<string[]>([]);
  const [docMode, setDocMode] = useState(false);
  const [docCards, setDocCards] = useState<string[]>([]);
  const [flintMode, setFlintMode] = useState(false);
  const [flintCardId, setFlintCardId] = useState<string | null>(null);
  const [blackFlowerMode, setBlackFlowerMode] = useState(false);
  const [blackFlowerCardId, setBlackFlowerCardId] = useState<string | null>(null);
  const [derSpotMode, setDerSpotMode] = useState(false);
  const [preview, setPreview] = useState<TablePreview | null>(null);
  const [previewSheet, setPreviewSheet] = useState(false);
  const [revealedHand, setRevealedHand] = useState<{ playerId?: string; cards: CardInstance[] } | null>(null);
  const previewOrigin = useRef<HTMLElement | null>(null);
  const previewPinned = useRef(false);
  const feltViewportRef = useRef<HTMLDivElement | null>(null);
  const feltRef = useRef<HTMLElement | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [peekHandCardId, setPeekHandCardId] = useState<string | null>(null);
  const [animQueue, setAnimQueue] = useState<GameAnimation[]>([]);
  const lastAnimVersion = useRef<number | null>(null);
  const checkCardsCache = useRef(new Map<string, CardInstance[]>());
  const usableGreen = view.you.inPlay.filter((card) => GREEN_ACTIVE_KEYS.has(card.key) && card.placedTurnId !== undefined && (view.turnId ?? 0) > card.placedTurnId);

  useEffect(() => {
    setIntent(null);
    setSelectedPendingCards([]);
    setPendingChoice({});
    setSidCards([]);
    setSidMode(false);
    setJoseMode(false);
    setJoseCards([]);
    setDocMode(false);
    setDocCards([]);
    setFlintMode(false);
    setFlintCardId(null);
    setBlackFlowerMode(false);
    setBlackFlowerCardId(null);
    setDerSpotMode(false);
    setLematMode(false);
    setShowdownMode(false);
    setSniperMode(false);
    setDorothyMode(false);
    setRicochetMode(false);
    previewPinned.current = false;
    setPreview(null);
    setPreviewSheet(false);
  }, [view.version, setIntent, setSelectedPendingCards, setPendingChoice]);

  useEffect(() => {
    const reveal = payload.events.find((event) => event.type === 'hand_revealed' && Array.isArray(event.cards));
    if (reveal) {
      setRevealedHand({ playerId: typeof reveal.playerId === 'string' ? reveal.playerId : undefined, cards: reveal.cards as CardInstance[] });
    }
  }, [view.version]);

  useEffect(() => {
    if (!revealedHand) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRevealedHand(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [revealedHand]);

  useEffect(() => {
    if (!myTurn) {
      setIntent(null);
      setSidCards([]);
      setSidMode(false);
      setJoseMode(false);
      setJoseCards([]);
      setDocMode(false);
      setDocCards([]);
      setFlintMode(false);
      setFlintCardId(null);
      setBlackFlowerMode(false);
      setBlackFlowerCardId(null);
      setDerSpotMode(false);
      setLematMode(false);
      setShowdownMode(false);
      setSniperMode(false);
      setDorothyMode(false);
      setRicochetMode(false);
    }
  }, [myTurn, setIntent]);

  async function commitPlay(card: CardInstance, selection: IntentSelection | null, clearIntent = true): Promise<boolean> {
    const action = buildPlayAction(view, card, playSelection(card, selection));
    if (!action) return false;
    const ok = await onGameAction(action);
    if (ok && clearIntent) setIntent(null);
    return ok;
  }

  async function chooseCard(card: CardInstance) {
    if (!myTurn) return;
    const inHand = view.you.hand.some((item) => item.id === card.id);
    if (lematMode || showdownMode) {
      if (!inHand) return;
      setIntent(intent?.cardId === card.id ? null : { cardId: card.id });
      return;
    }
    if (joseMode) {
      if (!inHand || CARD_DEFINITIONS[card.key]?.color !== 'blue') return;
      setJoseCards((current) => current.includes(card.id) ? current.filter((id) => id !== card.id) : current.length < 2 ? [...current, card.id] : current);
      return;
    }
    if (docMode) {
      if (!inHand) return;
      setDocCards((current) => current.includes(card.id) ? current.filter((id) => id !== card.id) : current.length < 2 ? [...current, card.id] : current);
      return;
    }
    if (flintMode) {
      if (!inHand) return;
      setFlintCardId((current) => current === card.id ? null : card.id);
      return;
    }
    if (blackFlowerMode) {
      if (!inHand || card.suit !== 'spades') return;
      setBlackFlowerCardId((current) => current === card.id ? null : card.id);
      return;
    }
    if (derSpotMode) {
      if (!inHand || !(card.key === 'bang' || (card.key === 'missed' && hasAbility(view.you, 'calamity-janet')))) return;
      if (await onGameAction({ type: 'character_ability', ability: 'der-spot-burst-ringer', cardId: card.id })) setDerSpotMode(false);
      return;
    }
    if (sidMode) {
      setSidCards((current) => current.includes(card.id) ? current.filter((id) => id !== card.id) : current.length < 2 ? [...current, card.id] : current);
      return;
    }
    if (inHand && card.key === 'missed' && !hasAbility(view.you, 'calamity-janet')) return;
    if (intent && selectedCard) {
      if (intent.cardId === card.id) {
        setIntent(null);
        return;
      }
      if (costPickerActive && inHand && validCostIds.has(card.id)) {
        const next = { ...intent, discardCardId: card.id };
        if (!targeted) {
          await commitPlay(selectedCard, next);
        } else {
          setIntent(next);
        }
      }
      return;
    }
    if (inHand && COST_CARD_KEYS.has(card.key)) {
      setIntent({ cardId: card.id });
      return;
    }
    if (!requiresPlayerTarget(card, view)) {
      await commitPlay(card, null, false);
      return;
    }
    setIntent({ cardId: card.id });
  }

  async function useDocHoliday(targetId: string) {
    if (docCards.length !== 2 || !targetId) return;
    if (await onGameAction({ type: 'character_ability', ability: 'doc-holiday', cardIds: docCards, targetId })) {
      setDocCards([]);
      setDocMode(false);
    }
  }

  async function useJoseDelgado() {
    if (joseCards.length !== 2) return;
    if (await onGameAction({ type: 'character_ability', ability: 'jose-delgado', cardIds: joseCards })) {
      setJoseCards([]);
      setJoseMode(false);
    }
  }

  async function useFlintWestwood(targetId: string) {
    if (!flintCardId || !targetId) return;
    if (await onGameAction({ type: 'character_ability', ability: 'flint-westwood', cardId: flintCardId, targetId })) {
      setFlintCardId(null);
      setFlintMode(false);
    }
  }

  async function useBlackFlower(targetId: string) {
    if (!blackFlowerCardId || !targetId) return;
    if (await onGameAction({ type: 'character_ability', ability: 'black-flower', cardId: blackFlowerCardId, targetId })) {
      setBlackFlowerCardId(null);
      setBlackFlowerMode(false);
    }
  }

  async function confirmSidHeal() {
    if (sidCards.length !== 2) return;
    if (await onGameAction({ type: 'sid_heal', cardIds: sidCards })) {
      setSidCards([]);
      setSidMode(false);
    }
  }

  async function chooseTarget(candidate: TargetCandidate) {
    if (!intent || !selectedCard) return;
    if (needsCostCard && !intent.discardCardId) return;
    const next = { ...intent, targetId: candidate.userId, targetMode: undefined, targetCardId: undefined };
    if (needsTargetMode) {
      setIntent(next);
      return;
    }
    await commitPlay(selectedCard, next);
  }

  async function chooseTargetSource(source: 'hand' | 'inPlay', targetCardId?: string) {
    if (!intent || !selectedCard || !intent.targetId || !needsTargetMode) return;
    await commitPlay(selectedCard, { ...intent, targetMode: source, targetCardId: source === 'inPlay' ? targetCardId : undefined });
  }

  function clearHoverPreview() {
    if (previewPinned.current) return;
    setPreview(null);
    setPreviewSheet(false);
  }
  function showCardPreview(card: CardInstance | null, _anchor?: PreviewAnchor, pinned = false, sheet = false, origin?: HTMLElement | null) {
    if (!card) { clearHoverPreview(); return; }
    if (pinned && origin) previewOrigin.current = origin;
    previewPinned.current = pinned;
    setPreview({ kind: 'card', card });
    setPreviewSheet(sheet || isMobilePreview());
  }
  function showCharacterPreview(player: PublicPlayerView, _anchor?: PreviewAnchor, pinned = false, sheet = false, origin?: HTMLElement | null) {
    if (!player.characterIds[0]) return;
    if (pinned && origin) previewOrigin.current = origin;
    previewPinned.current = pinned;
    setPreview({ kind: 'character', player });
    setPreviewSheet(sheet || isMobilePreview());
  }
  const closePreview = () => {
    previewPinned.current = false;
    setPreview(null);
    setPreviewSheet(false);
    const origin = previewOrigin.current;
    previewOrigin.current = null;
    requestAnimationFrame(() => origin?.focus());
  };
  async function playFromPreview(card: CardInstance) {
    if (!myTurn) return;
    closePreview();
    await chooseCard(card);
  }
  function openDiscardPile() {
    setDiscardOpen(true);
  }
  function closeDiscardPile() {
    setDiscardOpen(false);
  }
  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePreview();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview]);

  useEffect(() => {
    if (!intent) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIntent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [intent]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(max-width: 767px)');
    const onChange = () => closePreview();
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (!discardOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDiscardPile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [discardOpen]);
  useEffect(() => {
    if (lastAnimVersion.current === view.version) return;
    lastAnimVersion.current = view.version;
    if (payload.events.length === 0) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const items = buildGameAnimations({
      events: payload.events,
      view,
      language,
      t,
      version: view.version,
      checkCards: checkCardsCache.current,
    });
    if (items.length > 0) setAnimQueue((current) => [...current, ...items]);
  }, [view.version]);
  const currentAnimation = animQueue[0] ?? null;
  const animating = currentAnimation !== null;
  useEffect(() => {
    if (!currentAnimation) return;
    const timer = window.setTimeout(() => setAnimQueue((current) => current.slice(1)), currentAnimation.duration);
    return () => window.clearTimeout(timer);
  }, [currentAnimation?.id]);
  const playerCount = view.players.length;
  useEffect(() => {
    const viewport = feltViewportRef.current;
    const felt = feltRef.current;
    if (!viewport || !felt) return;
    const update = () => {
      if (window.innerWidth < 768) {
        felt.style.removeProperty('--seat-scale');
        felt.style.minWidth = '';
        felt.style.minHeight = '';
        return;
      }
      const seat = felt.querySelector<HTMLElement>('.seat-ring>.seat-card') ?? felt.querySelector<HTMLElement>('.self-area>.seat-card');
      const self = felt.querySelector<HTMLElement>('.self-area>.seat-card');
      const seatWidth = seat?.offsetWidth ?? 0;
      const seatHeight = seat?.offsetHeight ?? 0;
      const selfHeight = self?.offsetHeight ?? seatHeight;
      if (!seatWidth || !seatHeight) return;
      const desktop = window.innerWidth >= 1280;
      let requiredWidth: number;
      if (playerCount <= 2) requiredWidth = seatWidth + 140;
      else if (playerCount === 3) requiredWidth = (seatWidth / 2 + 12) / (desktop ? 0.19 : 0.152);
      else if (playerCount === 4) requiredWidth = Math.max((seatWidth / 2 + 12) / (desktop ? 0.19 : 0.152), (seatWidth + 14) / (desktop ? 0.31 : 0.348));
      else {
        const spacing = 80 / (playerCount - 2) / 100;
        requiredWidth = Math.max((seatWidth / 2 + 12) / 0.10, (seatWidth + 12) / spacing);
      }
      const styles = getComputedStyle(felt);
      const borderX = (parseFloat(styles.borderLeftWidth) || 0) + (parseFloat(styles.borderRightWidth) || 0);
      const borderY = (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
      const availableWidth = Math.max(0, viewport.clientWidth - borderX);
      const availableHeight = Math.max(0, viewport.clientHeight - borderY);
      const rawWidth = requiredWidth > 0 ? availableWidth / requiredWidth : 1;
      const eventHeight = felt.querySelector<HTMLElement>('.event-stack-panel')?.offsetHeight ?? 0;
      const centerHeight = felt.querySelector<HTMLElement>('.table-center')?.offsetHeight ?? 0;
      const centerTop = playerCount === 2 || playerCount === 4;
      const compact = playerCount >= 5;
      const centerFrac = centerTop ? 0.55 : compact ? 0.60 : 0.43;
      const hasTopSeat = playerCount !== 3;
      const topFrac = centerTop ? 0.24 : playerCount === 3 ? 0.31 : 0.26;
      const gap = 8;
      const bottom = 8;
      const eventClear = eventHeight + 26;
      const heightAtFloor = (s: number) => {
        const terms = [
          (centerHeight / 2 + gap + bottom + selfHeight * s) / (1 - centerFrac),
          (centerHeight / 2 + eventClear) / centerFrac,
        ];
        if (hasTopSeat) {
          terms.push((eventClear + (seatHeight * s) / 2) / topFrac);
          terms.push((((seatHeight * s) / 2) + gap + centerHeight / 2) / (centerFrac - topFrac));
        }
        return Math.max(...terms);
      };
      const selfBound = ((1 - centerFrac) * availableHeight - centerHeight / 2 - gap - bottom) / Math.max(1, selfHeight);
      let rawHeight = selfBound;
      if (hasTopSeat) {
        const topCenterBound = 2 * (centerFrac * availableHeight - centerHeight / 2 - gap - topFrac * availableHeight) / Math.max(1, seatHeight);
        const topEventBound = 2 * (topFrac * availableHeight - eventClear) / Math.max(1, seatHeight);
        rawHeight = Math.min(rawHeight, topCenterBound, topEventBound);
      }
      if (availableHeight < heightAtFloor(0)) rawHeight = 0;
      const floor = 0.6;
      const scale = Math.min(1, Math.max(floor, Math.min(rawWidth, rawHeight)));
      felt.style.setProperty('--seat-scale', scale.toFixed(4));
      felt.style.minWidth = rawWidth < floor ? `${Math.ceil(requiredWidth * floor + borderX)}px` : '';
      felt.style.minHeight = rawHeight < floor ? `${Math.ceil(heightAtFloor(floor) + borderY)}px` : '';
    };
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(viewport);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      felt.style.minWidth = '';
      felt.style.minHeight = '';
      felt.style.removeProperty('--seat-scale');
    };
  }, [playerCount]);
  const bangRange = getBangRange(view);
  const opponents = view.players.filter((player) => player.userId !== userId);
  const seatPosition = (player: PublicPlayerView) => {
    const offset = (player.seat - view.you.seat + playerCount) % playerCount;
    if (playerCount <= 2) {
      return { '--seat-x': '50%', '--seat-y': '25%' } as CSSProperties;
    }
    if (playerCount >= 5) {
      const span = Math.max(1, playerCount - 2);
      const index = Math.max(0, Math.min(span, offset - 1));
      return {
        '--seat-x': `${10 + (index * 80) / span}%`,
        '--seat-y': '26%',
      } as CSSProperties;
    }
    const angle = Math.PI * (200 + ((offset - 1) * 140) / Math.max(1, playerCount - 2)) / 180;
    return {
      '--seat-x': `${50 + 37 * Math.cos(angle)}%`,
      '--seat-y': `${50 + 27 * Math.sin(angle)}%`,
    } as CSSProperties;
  };
  const cardCount = view.you.hand.length;
  const hasSidAbility = hasAbility(view.you, 'sid-ketchum');
  const hasChuckAbility = hasAbility(view.you, 'chuck-wengam');
  const hasJoseAbility = hasAbility(view.you, 'jose-delgado');
  const hasDocAbility = hasAbility(view.you, 'doc-holiday');
  const hasFlintAbility = hasAbility(view.you, 'flint-westwood');
  const hasBlackFlowerAbility = hasAbility(view.you, 'black-flower');
  const hasDerSpotAbility = hasAbility(view.you, 'der-spot-burst-ringer');
  const blueCardsInHand = view.you.hand.filter((card) => CARD_DEFINITIONS[card.key]?.color === 'blue').length;
  const docTargets = docMode && docCards.length === 2
    ? view.players.filter((player) => player.alive && player.userId !== view.you.userId)
    : [];
  const flintTargets = flintMode && flintCardId
    ? view.players.filter((player) => player.alive && player.userId !== view.you.userId && player.handCount > 0)
    : [];
  const bangRangeNow = getBangRange(view);
  const blackFlowerTargets = blackFlowerMode && blackFlowerCardId
    ? view.players.filter((player) => player.alive && player.userId !== view.you.userId && getSeatDistance(view, player) <= bangRangeNow)
    : [];
  const hasBangLikeCard = view.you.hand.some((card) => card.key === 'bang' || (hasAbility(view.you, 'calamity-janet') && card.key === 'missed'));

  const selfPlayer = getSeatViewForPlayer(view, userId);
  const selectionHint = !intent || !selectedCard ? '' : needsCostCard && !intent.discardCardId
    ? t('game.selectCost')
    : targeted && !intent.targetId
      ? t('game.selectTargetHint')
      : selectingSource
        ? t('game.selectSourceHint', { name: targetPlayer?.username ?? '' })
        : '';
  return <div className="game-shell" onClick={(event) => { if (event.target === event.currentTarget) setIntent(null); if (previewPinned.current) closePreview(); }}>
    <header className="game-topbar"><button className="btn btn-quiet btn-small" onClick={onLeave}>{t('game.leave')}</button><div className="game-title"><span className="eyebrow">{getModeLabel(view.mode, language)} · {t('game.room', { code: room.code })}</span><strong>{t('game.turn', { name: activePlayer?.username ?? '—' })}</strong></div><div className="game-status"><span className="deck-pill">{t('game.deck')} <b>{view.deckCount}</b></span><span className="deck-pill">{t('game.hand')} <b>{view.you.hand.length}</b></span><RoomDeckPreview selectedPacks={room.selectedPacks} /><button className="btn btn-quiet btn-small" onClick={() => setShowLog((v) => !v)}>{t('game.log')}</button><span className={`connection-pill ${busy ? 'is-busy' : connected ? 'is-online' : 'is-offline'}`}>{busy ? t('game.sending') : connected ? t('game.online') : t('game.reconnecting')}</span></div></header>
    {error && <p className="error game-error" role="alert">{error}</p>}
    <div className="table-layout">
      <aside className="table-preview-rail" aria-live="polite">
        <section className="role-panel" aria-label={t('game.yourRole')}>
          <span className="eyebrow">{t('game.yourRole')}</span>
          <div className="role-panel-body">
            {view.you.role ? <img className="role-panel-art" src={ROLE_ASSETS[view.you.role]} alt="" /> : <span className="role-panel-art role-panel-art-free">FFA</span>}
            <div className="role-panel-copy">
              <strong>{view.you.role ? roleLabel(view.you.role, language, t) : t('game.noRole')}</strong>
              <p className="hint">{roleObjective(view.you.role, t)}</p>
            </div>
          </div>
        </section>
        {preview && <section className="preview-panel">
          <span className="eyebrow">{t('game.previewLabel')}</span>
          {preview.kind === 'card' ? <><CardTile card={preview.card} /><p className="preview-description">{cardDescription(preview.card.key, language)}</p></> : <CharacterCard characterId={preview.player.characterIds[0]!} hp={preview.player.hp} maxHp={preview.player.maxHp} />}
        </section>}
      </aside>
      <div className="felt-viewport" ref={feltViewportRef}>
      <main ref={feltRef} className={`felt-table players-${playerCount}`} onClick={(event) => { if (event.target === event.currentTarget) setIntent(null); }}>
        <div className="table-pattern" aria-hidden="true" />
        {((view.activeEvent || (view.eventDeckCount ?? 0) > 0) || (view.wwsActiveEvent || (view.wwsDeckCount ?? 0) > 0)) && <div className="event-stack-panel">
          {(view.activeEvent || (view.eventDeckCount ?? 0) > 0) && <><span className="eyebrow">{t('game.eventPile')}</span><strong>{view.activeEvent ? getEventName(view.activeEvent, language) : t('game.noActiveEvent')}</strong>{view.activeEvent && <small>{getEventDescription(view.activeEvent, language)}</small>}{(view.eventDeckCount ?? 0) > 0 && <span className="event-stack-count">{t('game.eventRemaining', { count: view.eventDeckCount ?? 0 })}</span>}</>}
          {(view.wwsActiveEvent || (view.wwsDeckCount ?? 0) > 0) && <><span className="eyebrow">{t('game.wwsPile')}</span><strong>{view.wwsActiveEvent ? getEventName(view.wwsActiveEvent, language) : t('game.noActiveEvent')}</strong>{view.wwsActiveEvent && <small>{getEventDescription(view.wwsActiveEvent, language)}</small>}{(view.wwsDeckCount ?? 0) > 0 && <span className="event-stack-count">{t('game.eventRemaining', { count: view.wwsDeckCount ?? 0 })}</span>}</>}
        </div>}
        <div className="table-center"><div className="table-deck"><button type="button" className="pile-button" aria-label={t('game.draw', { count: view.deckCount })}><CardBack count={view.deckCount} /></button><span>{view.deckCount}</span></div><div className="table-deck discard-pile-trigger"><span>{view.discard.length}</span>{view.discard.length > 0 ? <button type="button" className="discard-card pile-button" onClick={(event) => { event.stopPropagation(); openDiscardPile(); }}><CardTile card={view.discard[view.discard.length - 1]!} /></button> : <div className="discard-empty">∅</div>}</div></div>
        <div className="seat-ring">{opponents.map((player) => {
          const distance = player.alive ? getSeatDistance(view, player) : undefined;
          const inBangRange = distance !== undefined && distance <= bangRange;
          const targetable = Boolean(myTurn && selectedCard && costReady && targeted && activeCandidates.some((candidate) => candidate.userId === player.userId));
          const targetBadge = targetable ? t('game.targetBadge') : undefined;
          const isSelectedTarget = intent?.targetId === player.userId;
          const seatStyle = seatPosition(player);
          const side = parseFloat(String((seatStyle as Record<string, unknown>)['--seat-x'])) < 50 ? 'left' as const : 'right' as const;
          return <SeatCard key={player.userId} player={player} isSelf={false} isTurn={player.seat === view.currentSeat} selectedTarget={isSelectedTarget} canTarget={targetable} distance={distance} bangRange={bangRange} inBangRange={inBangRange} targetBadge={targetBadge} style={seatStyle} side={side} horizontal={playerCount <= 4} onPreviewCard={showCardPreview} onPreviewCharacter={showCharacterPreview} onSelect={() => { const candidate = activeCandidates.find((c) => c.userId === player.userId); if (candidate) void chooseTarget(candidate); }} canSelectHand={Boolean(canSelectTargetHand && isSelectedTarget)} onSelectHand={() => void chooseTargetSource('hand')} selectableGearIds={isSelectedTarget ? selectableGearIds : undefined} onSelectGear={(cardId) => void chooseTargetSource('inPlay', cardId)} />;
        })}</div>
        {!animating && hasPendingForMe && view.pending && <div className="pending-overlay"><motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}><PendingPanel pending={view.pending} view={view} choice={pendingChoice} setChoice={setPendingChoice} selectedCards={selectedPendingCards} setSelectedCards={setSelectedPendingCards} busy={busy} onSubmit={(action) => void onGameAction(action)} /></motion.div></div>}
        {myTurn && dorothyMode && <DorothyPanel view={view} busy={busy} onGameAction={onGameAction} onClose={() => setDorothyMode(false)} />}
        {myTurn && ricochetMode && <RicochetPanel view={view} busy={busy} onGameAction={onGameAction} onClose={() => setRicochetMode(false)} />}
        {myTurn && view.mustPlayCardId && view.you.hand.some((card) => card.id === view.mustPlayCardId) && <div className="pending-banner"><span>{t('game.mustPlayCard', { card: cardLabel(view.you.hand.find((card) => card.id === view.mustPlayCardId)!.key, language) })}</span></div>}
        {!animating && !hasPendingForMe && view.pending && <div className="pending-banner"><span className="spinner"/><span>{t('game.waiting', { name: view.players.find((p) => p.userId === view.pending!.playerId)?.username ?? t('game.otherPlayer') })}</span></div>}
        <div className="self-area"><SeatCard player={selfPlayer} isSelf side="left" horizontal isTurn={myTurn} selectedTarget={intent?.targetId === userId} canTarget={Boolean(myTurn && selectedCard && costReady && targeted && activeCandidates.some((candidate) => candidate.userId === userId))} targetBadge={myTurn && selectedCard && costReady && targeted && activeCandidates.some((candidate) => candidate.userId === userId) ? t('game.targetBadge') : undefined} onPreviewCard={showCardPreview} onPreviewCharacter={showCharacterPreview} onSelect={() => { const candidate = activeCandidates.find((item) => item.userId === userId); if (candidate) void chooseTarget(candidate); }} canSelectHand={Boolean(canSelectTargetHand && intent?.targetId === userId)} onSelectHand={() => void chooseTargetSource('hand')} selectableGearIds={intent?.targetId === userId ? selectableGearIds : undefined} onSelectGear={(cardId) => void chooseTargetSource('inPlay', cardId)} /></div>
        {currentAnimation && typeof document !== 'undefined' && createPortal(<GameAnimationOverlay item={currentAnimation} skipLabel={t('anim.skip')} onSkip={() => setAnimQueue((current) => current.slice(1))} />, document.body)}
      </main>
      </div>
      <aside className={`log-drawer ${showLog ? 'is-open' : ''}`}><button type="button" className="log-close" aria-label={t('game.closeLog')} onClick={() => setShowLog(false)}>×</button><EventLog events={payload.events} view={view} /><div className="log-help"><h3>{t('game.status')}</h3><p className="hint">{t('game.deckStatus', { deck: view.deckCount, discard: view.discard.length })}</p>{view.you.characterIds.length > 0 && <p className="hint">{t('game.character', { names: view.you.characterIds.map((id) => characterName(id, language)).join(' · ') })}</p>}</div></aside>
      <div className="hand-dock">
        {intent && selectedCard && selectionHint && <div className="selection-banner" role="status"><strong>{cardLabel(selectedCard.key, language)}</strong><span>{selectionHint}</span><button type="button" className="btn btn-quiet btn-small" onClick={(event) => { event.stopPropagation(); setIntent(null); }}>{t('game.cancel')}</button></div>}
        <div className="hand-area" onClick={(event) => { if (event.target === event.currentTarget) setIntent(null); }}><div className="hand-header"><span className={`badge ${myTurn ? 'badge-ready' : 'badge-waiting'}`}>{myTurn ? sidMode ? t('game.sidPick', { count: sidCards.length }) : t('game.yourTurn') : view.pending?.playerId === userId ? t('game.waitResponse') : t('game.notTurn')}</span></div>{usableGreen.length > 0 && <div className="table-play-row"><span className="eyebrow">{t('game.tableCards')}</span><div className="pending-card-row">{usableGreen.map((card) => <span key={card.id} className="table-play-item" onMouseEnter={(event) => showCardPreview(card, anchorOf(event))} onMouseLeave={clearHoverPreview} onFocus={() => { if (!isMobilePreview()) showCardPreview(card); }} onBlur={clearHoverPreview} onClickCapture={(event) => { if (!intent && isMobilePreview()) { event.stopPropagation(); event.preventDefault(); showCardPreview(card, null, true, true, event.currentTarget.querySelector('button')); } }}><CardTile card={card} compact selected={intent?.cardId === card.id} disabled={busy || !myTurn || Boolean(view.pending)} onClick={() => void chooseCard(card)} /></span>)}</div></div>}{view.you.hand.length === 0 ? <div className="hand-empty">{t('game.noCards')}</div> : <div className="hand-row">{view.you.hand.map((card, index) => { const fanAngle = cardCount <= 1 ? 0 : (index / (cardCount - 1) - .5) * 16; const selected = sidMode ? sidCards.includes(card.id) : joseMode ? joseCards.includes(card.id) : docMode ? docCards.includes(card.id) : flintMode ? flintCardId === card.id : blackFlowerMode ? blackFlowerCardId === card.id : intent?.cardId === card.id; const costEligible = Boolean(costPickerActive && validCostIds.has(card.id)); const costSelected = Boolean(intent?.discardCardId === card.id); const costDimmed = Boolean(costPickerActive && !selected && !costEligible && validCostIds.size > 0); return <div key={card.id} className={`hand-fan-item ${selected ? 'is-selected' : ''} ${peekHandCardId === card.id ? 'is-peeked' : ''} ${costEligible ? 'is-cost-eligible' : ''} ${costSelected ? 'is-cost-selected' : ''} ${costDimmed ? 'is-cost-dimmed' : ''}`} style={{ '--fan-angle': `${fanAngle}deg`, '--fan-lift': `${Math.abs(fanAngle) * .35}px` } as CSSProperties} onMouseEnter={(event) => { setPeekHandCardId(card.id); showCardPreview(card, anchorOf(event)); }} onMouseLeave={clearHoverPreview} onFocus={() => { setPeekHandCardId(card.id); if (!isMobilePreview()) showCardPreview(card); }} onBlur={clearHoverPreview} onClickCapture={(event) => { if (!intent && isMobilePreview() && !sidMode && !joseMode && !docMode && !flintMode && !blackFlowerMode && !derSpotMode && myTurn) { event.stopPropagation(); event.preventDefault(); showCardPreview(card, null, true, true, event.currentTarget.querySelector('button')); } }}><CardTile card={card} selected={selected} disabled={busy || !myTurn || Boolean(view.pending) || costDimmed} onClick={() => void chooseCard(card)} /></div>; })}</div>}{joseMode && <div className="ability-panel"><span className="hint">{t('game.joseHint', { count: joseCards.length })}</span>{joseCards.length === 2 && <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void useJoseDelgado()}>{t('game.joseConfirm')}</button>}</div>}{docMode && <div className="ability-panel"><span className="hint">{t('game.docHint', { count: docCards.length })}</span>{docCards.length === 2 && docTargets.map((player) => <button key={player.userId} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void useDocHoliday(player.userId)}>{player.username}</button>)}{docCards.length === 2 && docTargets.length === 0 && <span className="hint">{t('game.noTarget')}</span>}</div>}{flintMode && <div className="ability-panel"><span className="hint">{t('game.flintHint', { count: flintCardId ? 1 : 0 })}</span>{flintCardId && flintTargets.map((player) => <button key={player.userId} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void useFlintWestwood(player.userId)}>{player.username}</button>)}{flintCardId && flintTargets.length === 0 && <span className="hint">{t('game.noTarget')}</span>}</div>}{blackFlowerMode && <div className="ability-panel"><span className="hint">{t('game.blackFlowerHint', { count: blackFlowerCardId ? 1 : 0 })}</span>{blackFlowerCardId && blackFlowerTargets.map((player) => <button key={player.userId} type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void useBlackFlower(player.userId)}>{player.username}</button>)}{blackFlowerCardId && blackFlowerTargets.length === 0 && <span className="hint">{t('game.noTarget')}</span>}</div>}{derSpotMode && <div className="ability-panel"><span className="hint">{t('game.derSpotHint')}</span></div>}</div>
        <div className="turn-controls">{myTurn && <>{hasSidAbility && view.you.hp < view.you.maxHp && <button type="button" className={`btn ${sidMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.hand.length < 2} onClick={() => { setSidMode((value) => !value); setSidCards([]); setJoseMode(false); setJoseCards([]); setDocMode(false); setDocCards([]); setFlintMode(false); setFlintCardId(null); setIntent(null); }}>{sidMode ? t('game.sidCancel') : t('game.sidHeal')}</button>}{sidMode && <button type="button" className="btn btn-primary btn-small" disabled={busy || sidCards.length !== 2} onClick={() => void confirmSidHeal()}>{t('game.sidConfirm')}</button>}{hasChuckAbility && <button type="button" className="btn btn-secondary btn-small" disabled={busy || view.you.hp <= 1} onClick={() => void onGameAction({ type: 'character_ability', ability: 'chuck-wengam' })}>{t('game.chuckAbility')}</button>}{hasJoseAbility && <button type="button" className={`btn ${joseMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.joseDelgadoUsedThisTurn >= 1 || blueCardsInHand < 2} onClick={() => { setJoseMode((value) => !value); setJoseCards([]); setSidMode(false); setSidCards([]); setDocMode(false); setDocCards([]); setFlintMode(false); setFlintCardId(null); setIntent(null); }}>{joseMode ? t('game.cancel') : t('game.joseAbility')}</button>}{hasDocAbility && <button type="button" className={`btn ${docMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.hand.length < 2} onClick={() => { setDocMode((value) => !value); setDocCards([]); setSidMode(false); setSidCards([]); setJoseMode(false); setJoseCards([]); setFlintMode(false); setFlintCardId(null); setIntent(null); }}>{docMode ? t('game.cancel') : t('game.docAbility')}</button>}{hasFlintAbility && <button type="button" className={`btn ${flintMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.flintWestwoodUsedThisTurn || view.you.hand.length < 1 || !view.players.some((player) => player.alive && player.userId !== view.you.userId && player.handCount > 0)} onClick={() => { setFlintMode((value) => !value); setFlintCardId(null); setSidMode(false); setSidCards([]); setJoseMode(false); setJoseCards([]); setDocMode(false); setDocCards([]); setIntent(null); }}>{flintMode ? t('game.cancel') : t('game.flintAbility')}</button>}{hasBlackFlowerAbility && <button type="button" className={`btn ${blackFlowerMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.blackFlowerUsedThisTurn || !view.you.hand.some((card) => card.suit === 'spades')} onClick={() => { setBlackFlowerMode((value) => !value); setBlackFlowerCardId(null); setSidMode(false); setSidCards([]); setJoseMode(false); setJoseCards([]); setDocMode(false); setDocCards([]); setFlintMode(false); setFlintCardId(null); setDerSpotMode(false); setIntent(null); }}>{blackFlowerMode ? t('game.cancel') : t('game.blackFlowerAbility')}</button>}{hasDerSpotAbility && <button type="button" className={`btn ${derSpotMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.derSpotUsedThisTurn || !hasBangLikeCard} onClick={() => { setDerSpotMode((value) => !value); setSidMode(false); setSidCards([]); setJoseMode(false); setJoseCards([]); setDocMode(false); setDocCards([]); setFlintMode(false); setFlintCardId(null); setBlackFlowerMode(false); setBlackFlowerCardId(null); setIntent(null); }}>{derSpotMode ? t('game.cancel') : t('game.derSpotAbility')}</button>}{lematActive && <button type="button" className={`btn ${lematMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || (!hasAbility(view.you, 'willy-the-kid') && !view.you.inPlay.some((c) => c.key === 'volcanic') && view.you.bangUsedThisTurn >= (view.activeEvent === 'shootout' ? 2 : 1)) || view.you.hand.length === 0} onClick={() => { setLematMode((value) => !value); setIntent(null); setShowdownMode(false); setSniperMode(false); setDorothyMode(false); setRicochetMode(false); setSidMode(false); setSidCards([]); setJoseMode(false); setJoseCards([]); setDocMode(false); setDocCards([]); setFlintMode(false); setFlintCardId(null); setBlackFlowerMode(false); setBlackFlowerCardId(null); setDerSpotMode(false); }}>{lematMode ? t('game.cancel') : t('game.lematAbility')}</button>}{(view.activeEvent === 'lady-rose-of-texas' || view.wwsActiveEvent === 'lady-rose-of-texas') && <button type="button" className="btn btn-secondary btn-small" disabled={busy || view.players.length < 2} onClick={() => void onGameAction({ type: 'lady_rose_swap' })}>{t('game.ladyRose')}</button>}{showdownActive && <button type="button" className={`btn ${showdownMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.hand.length === 0} onClick={() => { setShowdownMode((value) => !value); setIntent(null); setLematMode(false); setSniperMode(false); setDorothyMode(false); setRicochetMode(false); }}>{showdownMode ? t('game.cancel') : t('game.showdownAbility')}</button>}{sniperActive && <button type="button" className={`btn ${sniperMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.you.hand.filter((card) => card.key === 'bang' || (card.key === 'missed' && hasAbility(view.you, 'calamity-janet'))).length < 2} onClick={() => { setSniperMode((value) => !value); setIntent(null); setLematMode(false); setShowdownMode(false); setDorothyMode(false); setRicochetMode(false); }}>{sniperMode ? t('game.cancel') : t('game.sniperAbility')}</button>}{dorothyActive && <button type="button" className={`btn ${dorothyMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || view.players.filter((player) => player.alive && player.userId !== view.you.userId).length === 0} onClick={() => { setDorothyMode((value) => !value); setIntent(null); setLematMode(false); setShowdownMode(false); setSniperMode(false); setRicochetMode(false); }}>{dorothyMode ? t('game.cancel') : t('game.dorothyAbility')}</button>}{ricochetActive && <button type="button" className={`btn ${ricochetMode ? 'btn-primary' : 'btn-secondary'} btn-small`} disabled={busy || !view.you.hand.some((card) => card.key === 'bang' || (card.key === 'missed' && hasAbility(view.you, 'calamity-janet'))) || !view.players.some((player) => player.alive && player.inPlay.length > 0)} onClick={() => { setRicochetMode((value) => !value); setIntent(null); setLematMode(false); setShowdownMode(false); setSniperMode(false); setDorothyMode(false); }}>{ricochetMode ? t('game.cancel') : t('game.ricochetAbility')}</button>}<button type="button" className="btn btn-secondary btn-small" onClick={() => void onGameAction({ type: 'end_turn' })} disabled={busy || sidMode || joseMode || docMode || flintMode || blackFlowerMode || derSpotMode || lematMode || showdownMode || sniperMode || dorothyMode || ricochetMode}>{t('game.endTurn')}</button></>}</div>
      </div>
    </div>
    {discardOpen && view.discard.length > 0 && <div className="discard-pile-layer" onClick={closeDiscardPile}>
      <div className="discard-pile-panel" role="dialog" aria-modal="true" aria-label={t('game.discardPile')} onClick={(event) => event.stopPropagation()}>
        <div className="discard-pile-head"><span className="eyebrow">{view.discard.length}</span><button type="button" className="discard-pile-close" aria-label={t('game.closePreview')} onClick={closeDiscardPile}>×</button></div>
        <div className="discard-pile-grid">{[...view.discard].reverse().map((card) => <CardTile key={card.id} card={card} />)}</div>
      </div>
    </div>}
    {revealedHand && <div className="hand-reveal-layer" onClick={() => setRevealedHand(null)}>
      <div className="hand-reveal-panel" role="dialog" aria-label={t('game.handRevealedTitle', { name: view.players.find((player) => player.userId === revealedHand.playerId)?.username ?? t('game.gunslinger') })} onClick={(event) => event.stopPropagation()}>
        <header className="hand-reveal-head">
          <span className="eyebrow">{t('game.handRevealedTitle', { name: view.players.find((player) => player.userId === revealedHand.playerId)?.username ?? t('game.gunslinger') })}</span>
          <button type="button" className="discard-pile-close" aria-label={t('game.closePreview')} onClick={() => setRevealedHand(null)}>×</button>
        </header>
        <div className="hand-reveal-cards">{revealedHand.cards.length === 0 ? <p className="hint">{t('game.noCards')}</p> : revealedHand.cards.map((card) => <CardTile key={card.id} card={card} />)}</div>
      </div>
    </div>}
    {preview && previewSheet && <div className="table-preview-layer preview-sheet-layer" onClick={closePreview}>
      <div className={`table-preview-sheet table-preview-${preview.kind}`} role="dialog" aria-label={t('game.previewLabel')} onClick={(event) => event.stopPropagation()}>
        <button type="button" className="preview-close" aria-label={t('game.closePreview')} onClick={closePreview}>×</button>
        {preview.kind === 'card' ? <CardTile card={preview.card} /> : <CharacterCard characterId={preview.player.characterIds[0]!} hp={preview.player.hp} maxHp={preview.player.maxHp} />}
        {preview.kind === 'card' && myTurn && (view.you.hand.some((item) => item.id === preview.card.id) || view.you.inPlay.some((item) => item.id === preview.card.id)) && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void playFromPreview(preview.card)}>{view.you.inPlay.some((item) => item.id === preview.card.id) ? t('game.previewUse') : t('game.previewPlay')}</button>}
      </div>
    </div>}
  </div>;
}

export function GameResult({ room, view, userId, busy, error, onRematch, onLeave }: { room: RoomView; view: GameView; userId: string; busy: boolean; error: string; onRematch(): void; onLeave(): void; }) {
  const { language, t } = useLanguage();
  const isHost = room.hostId === userId;
  const winner = view.winner;
  const won = winner?.winnerUserIds.includes(userId) ?? false;
  return <motion.div className="result-screen stack" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
    <div className={`result-hero ${won ? 'result-win' : 'result-lose'}`}><span className="eyebrow">{getModeLabel(view.mode, language)} · {t('result.finished')}</span><h1>{won ? t('result.win') : t('result.lose')}</h1><p>{winner?.winningSide === 'sheriff' ? t('result.sheriff') : winner?.winningSide === 'outlaws' ? t('result.outlaws') : winner?.winningSide === 'renegade' ? t('result.renegade') : t('result.ffa')}</p><div className="winner-list">{winner?.winnerUserIds.map((id) => <span className="winner-chip" key={id}>{view.players.find((p) => p.userId === id)?.username ?? id}</span>)}</div></div>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="panel result-roster"><h2>{t('result.roles')}</h2><div className="result-grid">{view.players.map((player) => <div className={`result-player ${!player.alive ? 'is-out' : ''}`} key={player.userId}><div className="result-avatar">{player.characterIds[0] && CHARACTER_PORTRAIT_ASSETS[player.characterIds[0]] ? <img src={CHARACTER_PORTRAIT_ASSETS[player.characterIds[0]]} alt={characterName(player.characterIds[0], language)} /> : <span>♠</span>}</div><div><strong>{player.username}</strong><small>{player.characterIds.map((id) => characterName(id, language)).join(' · ')}</small><span className="result-role">{player.role ? ({ sheriff: t('role.sheriff'), deputy: t('role.deputy'), outlaw: t('role.outlaw'), renegade: t('role.renegade') } as const)[player.role] : t('result.noRole')} · {t('result.hp', { hp: player.hp })}</span></div></div>)}</div></section>
    <div className="result-actions">{isHost && <button className="btn btn-primary" disabled={busy} onClick={onRematch}>{t('result.rematch')}</button>}<RoomDeckPreview selectedPacks={room.selectedPacks} /><button className="btn btn-secondary" disabled={busy} onClick={onLeave}>{t('room.leave')}</button></div>
  </motion.div>;
}
