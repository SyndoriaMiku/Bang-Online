import { motion } from 'framer-motion';
import { CARD_DEFINITIONS, type CardInstance } from '@bang/game';
import { CARD_BACK, getCardArtworkAsset } from '../../lib/assets';
import { cardDescription, cardLabel, SUIT_SYMBOLS } from '../../lib/cardPresentation';
import { useLanguage } from '../../lib/i18n';
import { CARD_FACE_LAYOUTS, type CardFaceIcon, type CardFaceLayout } from './cardFaceLayout';
import { CardFormulaIcon } from './CardIcons';

function FormulaRows({ rows }: { rows: CardFaceIcon[][] }) {
  return <div className="card-formula">
    {rows.map((row, index) => row.length === 1 && row[0] === 'divider'
      ? <span key={index} className="card-formula-divider" aria-hidden="true" />
      : <div key={index} className="card-formula-row">{row.map((icon, iconIndex) => <CardFormulaIcon key={iconIndex} name={icon} />)}</div>) }
  </div>;
}

function CardContent({ layout, description }: { layout: CardFaceLayout | undefined; description: string }) {
  if (!layout || layout.kind === 'text') {
    return description ? <div className="card-content card-content-text"><p className="card-description">{description}</p></div> : null;
  }
  const formula = <FormulaRows rows={layout.rows} />;
  if (layout.kind === 'icons') return <div className="card-content card-content-icons">{formula}</div>;
  if (layout.kind === 'hybridSide') return <div className="card-content card-content-hybrid-side">{formula}<p className="card-description">{description}</p></div>;
  return <div className="card-content card-content-hybrid-bottom"><p className="card-description">{description}</p>{formula}</div>;
}

export function CardTile({ card, onClick, selected = false, disabled = false, compact = false }: {
  card: CardInstance; onClick?: () => void; selected?: boolean; disabled?: boolean; compact?: boolean;
}) {
  const { language } = useLanguage();
  const suit = SUIT_SYMBOLS[card.suit];
  const red = card.suit === 'hearts' || card.suit === 'diamonds';
  const color = CARD_DEFINITIONS[card.key]?.color ?? 'brown';
  const label = cardLabel(card.key, language);
  const description = cardDescription(card.key, language);
  const artworkUrl = getCardArtworkAsset(card.key);
  const layout = CARD_FACE_LAYOUTS[card.key];
  const className = `playing-card card-${color} ${compact ? 'card-compact' : ''} ${red ? 'card-red' : ''}`;
  const accessibleName = `${label} ${card.rank}${suit}${description ? ` — ${description}` : ''}`;
  const content = <div className="card-frame">
    <span className="card-title">{label}</span>
    <div className="card-art">
      {artworkUrl ? <img className="card-artwork-image" src={artworkUrl} alt="" draggable={false} /> : <span className="card-art-fallback">{suit}</span>}
    </div>
    {!compact && <CardContent layout={layout} description={description} />}
    <span className={`card-corner ${red ? 'suit-red' : ''}`} aria-label={`${card.rank}${suit}`}><b>{card.rank}</b><i>{suit}</i></span>
  </div>;
  if (!onClick) return <div className={className} role="img" title={description} aria-label={accessibleName}>{content}</div>;
  return <motion.button type="button" className={`${className} card-button ${selected ? 'is-selected' : ''}`} whileHover={disabled ? undefined : { y: -8, rotate: -1 }} whileTap={disabled ? undefined : { scale: 0.98 }} onClick={onClick} disabled={disabled} aria-pressed={selected} title={description} aria-label={accessibleName}>{content}</motion.button>;
}

export function CardBack({ count, compact = false }: { count?: number; compact?: boolean }) {
  const { t } = useLanguage();
  return <div className={`playing-card card-back-face ${compact ? 'card-compact' : ''}`} style={{ backgroundImage: `url(${CARD_BACK})` }} aria-label={count === undefined ? t('game.hiddenCard') : t('game.hiddenCards', { count })} />;
}
