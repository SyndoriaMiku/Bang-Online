import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../lib/i18n';
import { LanguageSelector } from './LanguageSelector';

describe('LanguageSelector', () => {
  it('renders a labelled selector with Vietnamese and English options', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <LanguageSelector />
      </LanguageProvider>,
    );
    expect(html).toContain('aria-label="Ngôn ngữ"');
    expect(html).toContain('<option value="vi" selected="">Tiếng Việt</option>');
    expect(html).toContain('<option value="en">English</option>');
  });
});
