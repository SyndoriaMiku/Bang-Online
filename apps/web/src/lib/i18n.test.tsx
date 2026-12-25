import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  LANGUAGE_STORAGE_KEY,
  applyLanguageToDocument,
  LanguageProvider,
  persistLanguage,
  readLanguage,
  translate,
  useLanguage,
} from './i18n';

const originalLocalStorage = globalThis.localStorage;

afterEach(() => {
  if (originalLocalStorage === undefined) {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  } else {
    globalThis.localStorage = originalLocalStorage;
  }
});

function Probe() {
  const { language, t } = useLanguage();
  return <span data-lang={language}>{t('app.opening')}</span>;
}

describe('language provider', () => {
  it('defaults to Vietnamese when no preference is stored', () => {
    expect(readLanguage(null)).toBe('vi');
    expect(translate('vi', 'app.opening')).toBe('Đang mở trang…');
  });

  it('reads English from stored preference and ignores invalid values', () => {
    const storage = { getItem: (key: string) => (key === LANGUAGE_STORAGE_KEY ? 'en' : null) };
    expect(readLanguage(storage)).toBe('en');
    expect(readLanguage({ getItem: () => 'fr' })).toBe('vi');
  });

  it('persists the chosen language and survives storage errors', () => {
    let saved: [string, string] | null = null;
    persistLanguage('en', {
      setItem: (key, value) => {
        saved = [key, value];
      },
    });
    expect(saved).toEqual([LANGUAGE_STORAGE_KEY, 'en']);
    expect(() =>
      persistLanguage('en', {
        setItem: () => {
          throw new Error('storage unavailable');
        },
      }),
    ).not.toThrow();
    expect(() =>
      readLanguage({
        getItem: () => {
          throw new Error('storage unavailable');
        },
      }),
    ).not.toThrow();
  });

  it('sets the document language for assistive technology', () => {
    const root = { lang: '' };
    applyLanguageToDocument('en', root);
    expect(root.lang).toBe('en');
  });

  it('interpolates translated values', () => {
    expect(translate('en', 'lobby.roomCount', { count: 2 })).toBe('2 tables');
    expect(translate('vi', 'lobby.roomCount', { count: 2 })).toBe('2 phòng');
  });

  it('renders provider content using the stored language', () => {
    globalThis.localStorage = {
      getItem: (key: string) => (key === LANGUAGE_STORAGE_KEY ? 'en' : null),
      setItem: () => undefined,
    } as unknown as Storage;
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>,
    );
    expect(html).toContain('data-lang="en"');
    expect(html).toContain('Opening…');
  });
});
