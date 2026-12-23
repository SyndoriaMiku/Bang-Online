import { motion } from 'framer-motion';
import { CARD_DEFINITIONS, type CardInstance } from '@bang/game';
import { CARD_BACK, getCardArtworkAsset, getCardFaceAsset } from '../../lib/assets';
import { cardDescription, cardLabel, SUIT_SYMBOLS } from '../../lib/cardPresentation';
import { useLanguage } from '../../lib/i18n';

export function CardTile({ card, onClick, selected = false, disabled = false, compact = false }: {
  card: CardInstance; onClick?: () => void; selected?: boolean; disabled?: boolean; compact?: boolean;
}) {
  const { language } = useLanguage();
  const suit = SUIT_SYMBOLS[card.suit];
  const red = card.suit === 'hearts' || card.suit === 'diamonds';
  const color = CARD_DEFINITIONS[card.key]?.color ?? 'brown';
  const label = cardLabel(card.key, language);
  const description = cardDescription(card.key, language);
  const faceUrl = getCardFaceAsset(card);
  const artworkUrl = getCardArtworkAsset(card.key);
  const content = faceUrl
    ? <img className="card-scan-face" src={faceUrl} alt={`${label} ${card.rank}${suit}`} draggable={false} />
    : artworkUrl
      ? <>
        <span className={`card-corner ${red ? 'suit-red' : ''}`}><b>{card.rank}</b>{suit}</span>
        <span className="card-title">{label}</span>
        <img className="card-artwork-image" src={artworkUrl} alt="" draggable={false} />
        {!compact && description && <span className="card-description">{description}</span>}
        <span className={`card-corner card-corner-bottom ${red ? 'suit-red' : ''}`}><b>{card.rank}</b>{suit}</span>
      </>
      : <>
        <span className={`card-corner ${red ? 'suit-red' : ''}`}><b>{card.rank}</b>{suit}</span>
        <span className="card-title">{label}</span>
        <span className={`card-center-suit ${red ? 'suit-red' : ''}`}>{suit}</span>
        <span className={`card-corner card-corner-bottom ${red ? 'suit-red' : ''}`}><b>{card.rank}</b>{suit}</span>
      </>;
  const faceClass = faceUrl ? 'card-scanned' : artworkUrl ? `card-artwork ${compact ? 'card-artwork-compact' : ''}` : '';
  const className = `playing-card card-${color} ${compact ? 'card-compact' : ''} ${red ? 'card-red' : ''} ${faceClass}`;
  const accessibleName = `${label} ${card.rank}${suit}${description ? ` — ${description}` : ''}`;
  if (!onClick) return <div className={className} role="img" title={description} aria-label={accessibleName}>{content}</div>;
  return <motion.button type="button" className={`${className} card-button ${selected ? 'is-selected' : ''}`} whileHover={disabled ? undefined : { y: -8, rotate: -1 }} whileTap={disabled ? undefined : { scale: 0.98 }} onClick={onClick} disabled={disabled} aria-pressed={selected} title={description} aria-label={accessibleName}>{content}</motion.button>;
}

export function CardBack({ count, compact = false }: { count?: number; compact?: boolean }) {
  const { t } = useLanguage();
  return <div className={`playing-card card-back-face ${compact ? 'card-compact' : ''}`} style={{ backgroundImage: `url(${CARD_BACK})` }} aria-label={count === undefined ? t('game.hiddenCard') : t('game.hiddenCards', { count })} />;
}
