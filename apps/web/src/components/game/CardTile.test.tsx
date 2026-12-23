import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../lib/i18n';
import { card } from '../../lib/testUtils';
import { CardTile } from './CardTile';

function renderTile(value: ReturnType<typeof card>, onClick?: () => void): string {
  return renderToStaticMarkup(
    <LanguageProvider>
      <CardTile card={value} onClick={onClick} />
    </LanguageProvider>,
  );
}

describe('CardTile scanned faces', () => {
  it('renders the scanned card image for a card present in the sample scan', () => {
    const html = renderTile(card('bang', 'hearts', 'A'));
    expect(html).toContain('card-scanned');
    expect(html).toContain('card-scan-face');
    expect(html).toContain('<img');
    expect(html).toContain('Bắn!');
  });

  it('keeps the generated data face for a card not in the scan sample', () => {
    const html = renderTile(card('bang', 'spades', 'K'));
    expect(html).not.toContain('card-scan-face');
    expect(html).toContain('card-corner');
    expect(html).toContain('Bắn!');
  });

  it('keeps scanned faces selectable with accessible pressed state', () => {
    const html = renderTile(card('duel', 'spades', 'J'), () => undefined);
    expect(html).toContain('card-scan-face');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-label');
  });
});
