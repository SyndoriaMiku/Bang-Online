import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { characterPoolForPacks, createDeckForPacks } from '@bang/game';
import { LanguageProvider } from '../../lib/i18n';
import { groupDeckCards, RoomDeckPreview } from './DeckPreview';

describe('RoomDeckPreview', () => {
  it('groups the exact room deck by card key and keeps every copy', () => {
    const basic = createDeckForPacks(['basic']);
    const withDodge = createDeckForPacks(['basic', 'dodge-city']);
    const groups = groupDeckCards(withDodge);
    expect(withDodge.length).toBeGreaterThan(basic.length);
    expect(groups.reduce((sum, group) => sum + group.cards.length, 0)).toBe(withDodge.length);
    expect(groups.map((group) => group.key)).toContain('bible');
    expect(groupDeckCards(basic).map((group) => group.key)).not.toContain('bible');
    for (const group of groups) {
      expect(group.cards.every((card) => card.key === group.key)).toBe(true);
    }
  });

  it('lists the character pool enabled by the room packs', () => {
    const basic = characterPoolForPacks(['basic']);
    const withDodge = characterPoolForPacks(['basic', 'dodge-city']);
    expect(basic.length).toBe(16);
    expect(withDodge.length).toBe(31);
    expect(withDodge.map((character) => character.id)).toContain('doc-holiday');
  });

  it('renders the preview trigger in the room', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <RoomDeckPreview selectedPacks={['basic', 'dodge-city']} />
      </LanguageProvider>,
    );
    expect(html).toContain('Xem bộ bài &amp; nhân vật');
    expect(html).not.toContain('deck-preview-layer');
  });
});
