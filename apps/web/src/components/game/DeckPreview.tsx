import { useState } from 'react';
import { createPortal } from 'react-dom';
import { characterPoolForPacks, createDeckForPacks, createEventDeckForPacks, createWwsDeckForPacks, type CardInstance } from '@bang/game';
import { cardDescription, cardLabel, getEventDescription, getEventName, SUIT_SYMBOLS } from '../../lib/cardPresentation';
import { useLanguage } from '../../lib/i18n';
import { CardTile } from './CardTile';
import { CharacterCard } from './CharacterCard';

const PACK_LABELS: Record<string, string> = {
  basic: 'Basic',
  'dodge-city': 'Dodge City',
  tvos: 'Valley of Shadows',
  wws: 'Wild West Show',
  'high-noon': 'High Noon',
  'fistful-of-cards': 'A Fistful of Cards',
};

export interface DeckCardGroup {
  key: string;
  cards: CardInstance[];
}

export function groupDeckCards(cards: CardInstance[]): DeckCardGroup[] {
  const groups = new Map<string, CardInstance[]>();
  for (const card of cards) {
    const group = groups.get(card.key);
    if (group) group.push(card);
    else groups.set(card.key, [card]);
  }
  return [...groups.entries()].map(([key, grouped]) => ({ key, cards: grouped }));
}

export function RoomDeckPreview({ selectedPacks, wide = false }: {
  selectedPacks: readonly string[];
  wide?: boolean;
}) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'deck' | 'characters'>('deck');
  const deck = createDeckForPacks(selectedPacks);
  const groups = groupDeckCards(deck);
  const characters = characterPoolForPacks(selectedPacks);
  const eventKeys = [...createEventDeckForPacks(selectedPacks), ...createWwsDeckForPacks(selectedPacks)];
  const packSummary = selectedPacks.map((pack) => PACK_LABELS[pack] ?? pack).join(' + ');

  return <>
    <button type="button" className={`btn btn-secondary ${wide ? 'btn-wide' : 'btn-small'}`} onClick={() => setOpen(true)}>
      {t('deckPreview.open')}
    </button>
    {open && createPortal(
      <div className="deck-preview-layer" onClick={() => setOpen(false)}>
        <div className="deck-preview-panel" role="dialog" aria-modal="true" aria-label={t('deckPreview.title')} onClick={(event) => event.stopPropagation()}>
          <header className="deck-preview-head">
            <div>
              <span className="eyebrow">{t('deckPreview.eyebrow')}</span>
              <h2>{t('deckPreview.title')}</h2>
            </div>
            <button type="button" className="discard-pile-close" aria-label={t('game.closePreview')} onClick={() => setOpen(false)}>×</button>
          </header>
          <div className="deck-preview-tabs">
            <button type="button" className={`btn btn-small ${tab === 'deck' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('deck')}>
              {t('deckPreview.deckTab', { count: deck.length })}
            </button>
            <button type="button" className={`btn btn-small ${tab === 'characters' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('characters')}>
              {t('deckPreview.charactersTab', { count: characters.length })}
            </button>
          </div>
          {tab === 'deck' ? (
            <div className="deck-preview-body">
              <p className="hint">{t('deckPreview.deckSummary', { packs: packSummary, count: deck.length })}</p>
              {eventKeys.length > 0 && <div className="deck-preview-events">
                <p className="hint">{t('deckPreview.eventsSummary', { count: eventKeys.length })}</p>
                <div className="deck-preview-event-grid">
                  {eventKeys.map((key) => <article className="deck-preview-event" key={key}>
                    <strong>{getEventName(key, language)}</strong>
                    <p className="hint">{getEventDescription(key, language)}</p>
                  </article>)}
                </div>
              </div>}
              <div className="deck-preview-deck-grid">
                {groups.map((group) => {
                  const first = group.cards[0]!;
                  return <article className="deck-preview-group" key={group.key}>
                    <div className="deck-preview-card">
                      <CardTile card={first} compact />
                      <span className="deck-preview-count">×{group.cards.length}</span>
                    </div>
                    <div className="deck-preview-meta">
                      <strong>{cardLabel(group.key, language)}</strong>
                      {cardDescription(group.key, language) && <p className="hint">{cardDescription(group.key, language)}</p>}
                      <div className="deck-preview-signs">
                        {group.cards.map((card) => {
                          const red = card.suit === 'hearts' || card.suit === 'diamonds';
                          return <span key={card.id} className={`deck-preview-sign ${red ? 'is-red' : ''}`}>{card.rank}{SUIT_SYMBOLS[card.suit]}</span>;
                        })}
                      </div>
                    </div>
                  </article>;
                })}
              </div>
            </div>
          ) : (
            <div className="deck-preview-body">
              <p className="hint">{t('deckPreview.charactersSummary', { count: characters.length })}</p>
              <div className="deck-preview-characters">
                {characters.map((character) => <CharacterCard key={character.id} characterId={character.id} />)}
              </div>
            </div>
          )}
        </div>
      </div>,
      document.body,
    )}
  </>;
}
