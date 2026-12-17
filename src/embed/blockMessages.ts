// The texts of the block on a shop's product page ("Design label", its notice, the popup's frame),
// German and English: all the product page carries (decided by the project owner, 2026-12-17; the
// page was at 97.3 of its 100 kB with all of the app's texts). The designer brings the others when
// it loads (Designer.tsx). They keep their keys in the "export" namespace (`export:label.…`), next
// to the label's saving texts there; src/i18n/index.ts puts them together for the rest of the app.
// The block's small bottle preview (after saving) uses the preview texts, which are small.
import { createI18nWith, type Language } from '../i18n/core';
import { previewMessages } from '../preview/messages';

export interface BlockMessages {
  label: {
    /** The privacy notice below "Design label" (AGENTS.md, "Order upload"). */
    notice: string;
    design: string;
    useDesign: string;
    useDesignFailed: string;
    saved: string;
    edit: string;
    required: string;
    dialogTitle: string;
    loading: string;
    close: string;
  };
}

const en: BlockMessages = {
  label: {
    notice:
      'Your label and its design file, including any photos, are sent to the shop with your order.',
    design: 'Design label',
    useDesign: 'Use your design from order {{order}}',
    useDesignFailed: 'Your saved design could not be loaded. You can design a new label.',
    saved: 'Your personalised label is saved.',
    edit: 'Edit label',
    required: 'Please design your personalised label first.',
    dialogTitle: 'Design your label',
    loading: 'Loading the designer…',
    close: 'Close',
  },
};

const de: BlockMessages = {
  label: {
    notice:
      'Ihr Etikett und seine Design-Datei werden mit allen Fotos zusammen mit Ihrer Bestellung an den Shop gesendet.',
    design: 'Etikett gestalten',
    useDesign: 'Ihr Design aus Bestellung {{order}} verwenden',
    useDesignFailed:
      'Ihr gespeichertes Design konnte nicht geladen werden. Sie können ein neues Etikett gestalten.',
    saved: 'Ihr personalisiertes Etikett ist gespeichert.',
    edit: 'Etikett bearbeiten',
    required: 'Bitte gestalten Sie zuerst Ihr personalisiertes Etikett.',
    dialogTitle: 'Etikett gestalten',
    loading: 'Der Designer wird geladen …',
    close: 'Schließen',
  },
};

export const blockMessages: Record<Language, BlockMessages> = { en, de };

/** The block's i18next instance: its own texts and the preview's. */
export function createBlockI18n(language: Language) {
  const resources = (each: Language) => ({
    export: blockMessages[each],
    preview: previewMessages[each],
  });
  return createI18nWith(language, { en: resources('en'), de: resources('de') });
}
