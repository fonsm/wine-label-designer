// The texts the app starts with, German and English: all but the graphics' names (about 200 in
// two languages), which I18nProvider adds right after the editor is there (since 2026-12-18). The
// shop's product page does without any of them: its block brings only its own
// (src/embed/blockMessages.ts) and the designer these, when it loads.
import type { i18n } from 'i18next';
import { appMessages } from '../app/messages';
import { editorMessages } from '../editor/messages';
import { exportMessages } from '../export/messages';
import { designMessages } from '../model/messages';
import { previewMessages } from '../preview/messages';
import { templateMessages } from '../templates/messages';
import { uploadMessages } from '../upload/messages';
import { blockMessages } from '../embed/blockMessages';
import { createI18nWith, type Language } from './core';

/**
 * Texts only one part of the app needs (the admin page's), added by that part before it
 * renders, so the shop and the workshop do not carry them; and texts that load later.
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

/** Creates a ready-to-use i18next instance with the texts the app has so far. */
export function createAppI18n(language: Language): i18n {
  const resources = (each: Language) => ({
    app: appMessages[each],
    upload: uploadMessages[each],
    design: designMessages[each],
    editor: editorMessages[each],
    preview: previewMessages[each],
    export: exportWithBlock(each),
    templates: templateMessages[each],
    ...addedFor(each),
  });
  return createI18nWith(language, { en: resources('en'), de: resources('de') });
}
