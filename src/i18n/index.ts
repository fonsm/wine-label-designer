// All the app's texts, German and English. The shop's product page does without them: its block
// brings only its own (src/embed/blockMessages.ts) and the designer these, when it loads.
import type { i18n } from 'i18next';
import { appMessages } from '../app/messages';
import { editorMessages } from '../editor/messages';
import { exportMessages } from '../export/messages';
import { graphicsMessages } from '../graphics/messages';
import { designMessages } from '../model/messages';
import { previewMessages } from '../preview/messages';
import { templateMessages } from '../templates/messages';
import { uploadMessages } from '../upload/messages';
import { blockMessages } from '../embed/blockMessages';
import { createI18nWith, type Language } from './core';

export { DEFAULT_LANGUAGE, LANGUAGES, detectLanguage, type Language } from './core';

/**
 * Texts only one part of the app needs (the admin page's), added by that part before it
 * renders, so the shop and the workshop do not carry them.
 */
const added: Record<string, Record<Language, object>> = {};

export function addMessages(namespace: string, messages: Record<Language, object>): void {
  added[namespace] = messages;
}

const addedFor = (language: Language) =>
  Object.fromEntries(Object.entries(added).map(([ns, messages]) => [ns, messages[language]]));

/** The export texts with the block's (which keep their keys, `export:label.…`). */
const exportWithBlock = (language: Language) => ({
  ...exportMessages[language],
  label: { ...exportMessages[language].label, ...blockMessages[language].label },
});

/** Creates a ready-to-use i18next instance with all texts. */
export function createI18n(language: Language): i18n {
  const resources = (each: Language) => ({
    app: appMessages[each],
    upload: uploadMessages[each],
    design: designMessages[each],
    editor: editorMessages[each],
    preview: previewMessages[each],
    export: exportWithBlock(each),
    templates: templateMessages[each],
    ...addedFor(each),
    graphics: graphicsMessages[each],
  });
  return createI18nWith(language, { en: resources('en'), de: resources('de') });
}
