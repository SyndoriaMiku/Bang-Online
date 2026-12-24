import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../lib/i18n';
import { card } from '../../lib/testUtils';
import { CardTile } from './CardTile';

function renderTile(value: ReturnType<typeof card>, onClick?: () => void, compact = false): string {
  return renderToStaticMarkup(
    <LanguageProvider>
      <CardTile card={value} onClick={onClick} compact={compact} />
    </LanguageProvider>,
  );
}

describe('CardTile scanned faces and artwork', () => {
  it('renders the scanned card image for a card present in the sample scan', () => {
    const html = renderTile(card('bang', 'hearts', 'A'));
    expect(html).toContain('card-scanned');
    expect(html).not.toContain('card-artwork');
    expect(html).toContain('card-scan-face');
    expect(html).toContain('<img');
    expect(html).toContain('Bắn!');
  });

  it('uses reusable key artwork for another rank/suit of the same card', () => {
    const html = renderTile(card('beer', 'spades', '2'));
    expect(html).not.toContain('card-scan-face');
    expect(html).toContain('card-artwork');
    expect(html).toContain('card-artwork-image');
    expect(html).toContain('card-title');
    expect(html).toContain('card-description');
    expect(html).toContain('Bia');
    expect(html).toContain('2');
  });

  it('hides long description in compact artwork cards but keeps it accessible', () => {
    const html = renderTile(card('beer', 'spades', '2'), undefined, true);
    expect(html).toContain('card-artwork-compact');
    expect(html).not.toContain('<span class="card-description"');
    expect(html).toContain('title="Hồi 1 máu');
  });

  it('uses the scanned face for Scope A♠', () => {
    const html = renderTile(card('scope', 'spades', 'A'));
    expect(html).toContain('card-scan-face');
    expect(html).toContain('Ống ngắm');
  });

  it('keeps the generated data face for a card without scan or artwork', () => {
    const html = renderTile(card('appaloosa', 'spades', 'A'));
    expect(html).not.toContain('card-scan-face');
    expect(html).not.toContain('card-artwork');
    expect(html).toContain('card-corner');
  });

  it('keeps scanned faces selectable with accessible pressed state', () => {
    const html = renderTile(card('duel', 'spades', 'J'), () => undefined);
    expect(html).toContain('card-scan-face');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-label');
  });
});
