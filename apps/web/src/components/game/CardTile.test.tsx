import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../lib/i18n';
import { card } from '../../lib/testUtils';
import { CardBack, CardTile } from './CardTile';

function renderTile(value: ReturnType<typeof card>, onClick?: () => void, compact = false): string {
  return renderToStaticMarkup(
    <LanguageProvider>
      <CardTile card={value} onClick={onClick} compact={compact} />
    </LanguageProvider>,
  );
}

describe('CardTile rebuilt frame', () => {
  it('renders the shared key artwork inside the coloured frame instead of the scanned face', () => {
    const html = renderTile(card('beer', 'spades', '2'));
    expect(html).toContain('playing-card');
    expect(html).toContain('card-brown');
    expect(html).not.toContain('card-scan-face');
    expect(html).not.toContain('card-scanned');
    expect(html).toContain('card-artwork-image');
    expect(html).toContain('card-title');
    expect(html).toContain('Bia');
    expect(html).toContain('card-corner');
    expect(html).toContain('>2<');
    expect(html).toContain('♠');
  });

  it('colours the frame by card group and marks red suits', () => {
    expect(renderTile(card('scope', 'spades', 'A'))).toContain('card-blue');
    expect(renderTile(card('beer', 'hearts', '6'))).toContain('card-red');
    expect(renderTile(card('bible', 'hearts', '10'))).toContain('card-green');
  });

  it('shows only the printed icon formula for icon-only cards', () => {
    const html = renderTile(card('bang', 'spades', '8'));
    expect(html).toContain('card-content-icons');
    expect(html).toContain('card-formula-svg');
    expect(html).not.toContain('class="card-description"');
    expect(html).toContain('aria-label="Bang! 8♠ — Bắn một người chơi trong tầm');
  });

  it('shows the localized rule text for text-only cards', () => {
    const html = renderTile(card('duel', 'spades', 'J'));
    expect(html).toContain('card-content-text');
    expect(html).toContain('class="card-description"');
    expect(html).toContain('Thách đấu một người chơi');
    expect(html).not.toContain('card-formula-svg');
  });

  it('shows both the printed icon formula and localized text for hybrid cards', () => {
    const jail = renderTile(card('jail', 'spades', 'J'));
    expect(jail).toContain('card-content-hybrid-side');
    expect(jail).toContain('card-formula-svg');
    expect(jail).toContain('class="card-description"');
    const volcanic = renderTile(card('volcanic', 'spades', '10'));
    expect(volcanic).toContain('card-content-hybrid-bottom');
    expect(volcanic).toContain('card-formula-svg');
    expect(volcanic).toContain('class="card-description"');
  });

  it('keeps compact cards to the frame, title, artwork and rank corner', () => {
    const html = renderTile(card('beer', 'hearts', '6'), undefined, true);
    expect(html).toContain('card-compact');
    expect(html).toContain('card-artwork-image');
    expect(html).toContain('card-corner');
    expect(html).not.toContain('card-content');
    expect(html).not.toContain('title=');
    expect(html).toContain('aria-label="Bia 6♥ — Hồi 1 máu');
  });

  it('falls back to a suit face when artwork is unavailable', () => {
    const html = renderTile(card('appaloosa', 'spades', 'A'));
    expect(html).toContain('card-art-fallback');
    expect(html).not.toContain('card-artwork-image');
    expect(html).toContain('card-corner');
  });

  it('keeps selectable cards as buttons with accessible pressed state', () => {
    const html = renderTile(card('duel', 'spades', 'J'), () => undefined);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('card-button');
  });

  it('reuses the scanned card back asset', () => {
    const html = renderToStaticMarkup(<LanguageProvider><CardBack count={5} /></LanguageProvider>);
    expect(html).toContain('card-back-face');
    expect(html).toContain('card-back.webp');
  });
});
