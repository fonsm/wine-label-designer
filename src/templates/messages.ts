// User-facing texts of the template and bottle gallery, German and English.
// Loaded into i18next as the "templates" namespace (see src/i18n/index.ts).
// Every template and bottle file needs a name here (checked by a test).

export interface TemplateMessages {
  title: string;
  /** The heading without the bottle choice (embedded in a shop). */
  titleTemplatesOnly: string;
  /** The block's cross. */
  close: string;
  closeTemplatesOnly: string;
  templates: string;
  bottles: string;
  replaceHint: string;
  templateNames: Record<string, string>;
  bottleNames: Record<string, string>;
}

const en: TemplateMessages = {
  title: 'Templates and bottle',
  titleTemplatesOnly: 'Templates',
  close: 'Close Templates and bottle',
  closeTemplatesOnly: 'Close Templates',
  templates: 'Template',
  bottles: 'Bottle',
  replaceHint: 'A template replaces the label. Undo brings your previous label back.',
  templateNames: {
    blank: 'Empty label',
    classic: 'Classic',
    elegant: 'Elegant',
    modern: 'Modern',
    'gemalte-liebe': 'Painted Love',
    grillmeister: 'King of the Grill',
    'hallo-welt': 'Hello World',
    neonnacht: 'Neon Night',
    'papa-sonne': 'Dad in the Sun',
    'prost-block': 'Cheers!',
    sofortbild: 'Instant Photo',
    'sommer-am-meer': 'Summer by the Sea',
    titelseite: 'Cover Story',
    vierzig: 'Forty',
    'wellen-rose': 'Waves Rosé',
    'zwei-farben': 'Two Colours',
  },
  bottleNames: {
    'schlegel-750': 'Schlegel (Riesling)',
    'champagne-750': 'Champagne',
    'bordeaux-750': 'Bordeaux',
  },
};

const de: TemplateMessages = {
  title: 'Vorlagen und Flasche',
  titleTemplatesOnly: 'Vorlagen',
  close: 'Vorlagen und Flasche schließen',
  closeTemplatesOnly: 'Vorlagen schließen',
  templates: 'Vorlage',
  bottles: 'Flasche',
  replaceHint:
    'Eine Vorlage ersetzt das Etikett. Mit „Rückgängig“ erhalten Sie Ihr vorheriges Etikett zurück.',
  templateNames: {
    blank: 'Leeres Etikett',
    classic: 'Klassisch',
    elegant: 'Elegant',
    modern: 'Modern',
    'gemalte-liebe': 'Gemalte Liebe',
    grillmeister: 'Grillmeister',
    'hallo-welt': 'Hallo Welt',
    neonnacht: 'Neonnacht',
    'papa-sonne': 'Papa in der Sonne',
    'prost-block': 'Prost!',
    sofortbild: 'Sofortbild',
    'sommer-am-meer': 'Sommer am Meer',
    titelseite: 'Titelseite',
    vierzig: 'Vierzig',
    'wellen-rose': 'Wellen Rosé',
    'zwei-farben': 'Zwei Farben',
  },
  bottleNames: {
    'schlegel-750': 'Schlegel (Riesling)',
    'champagne-750': 'Champagner',
    'bordeaux-750': 'Bordeaux',
  },
};

export const templateMessages = { en, de } as const;
