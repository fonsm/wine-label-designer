// The translate function for the components below, without any texts of its own: the shop's
// product page gives it only the block's texts (src/embed/main.tsx), everything else all texts
// (I18nProvider in I18nContext.tsx).
import type { TFunction } from 'i18next';
import { createContext, useContext, type ReactNode } from 'react';

const TranslationContext = createContext<TFunction | null>(null);

/** Makes `t` available to all components below via useT(). */
export function TranslationProvider({ t, children }: { t: TFunction; children: ReactNode }) {
  return <TranslationContext.Provider value={t}>{children}</TranslationContext.Provider>;
}

/** The translate function of the current language. */
export function useT(): TFunction {
  const t = useContext(TranslationContext);
  if (!t) throw new Error('useT() must be used inside <I18nProvider>');
  return t;
}
