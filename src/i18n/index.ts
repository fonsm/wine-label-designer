// All the app's texts at once, German and English, with the graphics' names: for the tests and the
// tools. The app itself starts without those names (app.ts).
import type { i18n } from 'i18next';
import { graphicsMessages } from '../graphics/messages';
import { libraryMessages } from '../templates/libraryMessages';
import { addMessages, createAppI18n } from './app';
import type { Language } from './core';

export { DEFAULT_LANGUAGE, LANGUAGES, detectLanguage, type Language } from './core';
export { addMessages } from './app';

/** Creates a ready-to-use i18next instance with all texts. */
export function createI18n(language: Language): i18n {
  addMessages('graphics', graphicsMessages);
  addMessages('library', libraryMessages);
  return createAppI18n(language);
}
