// i18next without any texts: the languages, and an instance from the texts a part of the app
// brings. The shop's product page gives it only the block's own texts (src/embed/blockMessages.ts);
// everything else uses all texts (index.ts).
import i18next, { type i18n } from 'i18next';

export const LANGUAGES = ['de', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

/** Texts by language, then by namespace. */
export type Resources = Record<Language, Record<string, object>>;

/** Picks the first supported language from the browser's preference list (navigator.languages). */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    const match = LANGUAGES.find((language) => language === base);
    if (match) return match;
  }
  return DEFAULT_LANGUAGE;
}

/** Creates a ready-to-use i18next instance with `resources`. They are bundled: init is synchronous. */
export function createI18nWith(language: Language, resources: Resources): i18n {
  const instance = i18next.createInstance();
  void instance.init({
    lng: language,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: LANGUAGES,
    ns: Object.keys(resources[DEFAULT_LANGUAGE]),
    resources,
    initAsync: false,
    // React escapes all text it renders, so escaping here would show "&lt;" to the user.
    // Never pass translated text to dangerouslySetInnerHTML (blocked by ESLint).
    interpolation: { escapeValue: false },
  });
  return instance;
}
