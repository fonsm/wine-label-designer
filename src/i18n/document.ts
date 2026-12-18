import { createAppI18n } from './app';
import type { Language } from './core';

interface DocumentLike {
  documentElement: { lang: string };
  title: string;
}

/** Sets <html lang> (pronunciation, hyphenation) and the translated page title. */
export function applyDocumentLanguage(doc: DocumentLike, language: Language): void {
  doc.documentElement.lang = language;
  doc.title = createAppI18n(language).t('app:title');
}
