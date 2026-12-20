import { useLanguage, type Language } from '../lib/i18n';

export function LanguageSelector({ className = '' }: { className?: string }) {
  const { language, setLanguage, t } = useLanguage();
  return (
    <select
      className={`language-select ${className}`}
      aria-label={t('language.label')}
      value={language}
      onChange={(event) => setLanguage(event.target.value as Language)}
    >
      <option value="vi">{t('language.vi')}</option>
      <option value="en">{t('language.en')}</option>
    </select>
  );
}
