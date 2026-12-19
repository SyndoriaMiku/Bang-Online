import { motion } from 'framer-motion';
import { CARD_DEFINITIONS, type CardInstance } from '@bang/game';
import { CARD_BACK } from '../../lib/assets';
import { CARD_LABELS, SUIT_SYMBOLS } from '../../lib/cardPresentation';

export function CardTile({ card, onClick, selected = false, disabled = false, compact = false }: {
  card: CardInstance; onClick?: () => void; selected?: boolean; disabled?: boolean; compact?: boolean;
}) {
  const suit = SUIT_SYMBOLS[card.suit];
  const red = card.suit === 'hearts' || card.suit === 'diamonds';
  const color = CARD_DEFINITIONS[card.key]?.color ?? 'brown';
  const content = <>
    <span className={`card-corner ${red ? 'suit-red' : ''}`}><b>{card.rank}</b>{suit}</span>
    <span className="card-title">{CARD_LABELS[card.key] ?? CARD_DEFINITIONS[card.key]?.name ?? card.key}</span>
    <span className={`card-center-suit ${red ? 'suit-red' : ''}`}>{suit}</span>
    <span className={`card-corner card-corner-bottom ${red ? 'suit-red' : ''}`}><b>{card.rank}</b>{suit}</span>
  </>;
  if (!onClick) return <div className={`playing-card card-${color} ${compact ? 'card-compact' : ''} ${red ? 'card-red' : ''}`}>{content}</div>;
  return <motion.button type="button" className={`playing-card card-${color} card-button ${selected ? 'is-selected' : ''} ${compact ? 'card-compact' : ''} ${red ? 'card-red' : ''}`} whileHover={disabled ? undefined : { y: -8, rotate: -1 }} whileTap={disabled ? undefined : { scale: 0.98 }} onClick={onClick} disabled={disabled} aria-pressed={selected}>{content}</motion.button>;
}

export function CardBack({ count, compact = false }: { count?: number; compact?: boolean }) {
  return <div className={`playing-card card-back-face ${compact ? 'card-compact' : ''}`} style={{ backgroundImage: `url(${CARD_BACK})` }} aria-label={count === undefined ? 'Lá bài úp' : `${count} lá bài úp`} />;
}
