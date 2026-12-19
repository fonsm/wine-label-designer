import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { addMessages, createAppI18n } from './app';
import { TranslationProvider } from './context';
import type { Language } from './core';

export { useT } from './context';

let graphicTexts: Promise<void> | null = null;
/** The graphics' names and categories, loaded once as their own file. */
function loadGraphicTexts(): Promise<void> {
  graphicTexts ??= import('../graphics/messages').then(
    ({ graphicsMessages }) => {
      addMessages('graphics', graphicsMessages);
    },
    (error: unknown) => {
      // Offline, for example: may be tried again later.
      graphicTexts = null;
      throw error;
    },
  );
  return graphicTexts;
}

/**
 * Makes the translations of `language` available to all components below via useT(). The
 * graphics' names come a moment later, with the code of their gallery: until then a graphic in
 * the layers is called "Graphic".
 */
export function I18nProvider({ language, children }: { language: Language; children: ReactNode }) {
  const [complete, setComplete] = useState(false);
  useEffect(() => {
    let active = true;
    loadGraphicTexts().then(
      () => {
        if (active) setComplete(true);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);
  // Made again once the names are there, so that everything shows them.
  const texts = useMemo(() => ({ t: createAppI18n(language).t, complete }), [language, complete]);
  return <TranslationProvider t={texts.t}>{children}</TranslationProvider>;
}
