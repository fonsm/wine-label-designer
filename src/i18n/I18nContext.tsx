import { useMemo, type ReactNode } from 'react';
import { TranslationProvider } from './context';
import { createI18n, type Language } from './index';

export { useT } from './context';

/** Makes all translations of `language` available to all components below via useT(). */
export function I18nProvider({ language, children }: { language: Language; children: ReactNode }) {
  const t = useMemo(() => createI18n(language).t, [language]);
  return <TranslationProvider t={t}>{children}</TranslationProvider>;
}
