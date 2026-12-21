// User-facing texts of the PDF export, German and English.
// Loaded into i18next as the "export" namespace (see src/i18n/index.ts). The calibration texts
// are printed with a standard PDF font: only Latin-1 style characters (checked by a test).

export interface ExportMessages {
  title: string;
  layoutLabel: string;
  layout: { printer: string; shop: string };
  bleed: string;
  /** A photo spot without a photo: said before the label is saved or downloaded. */
  emptyPhotoSpot: string;
  instructions: string;
  instructionsDetail: string;
  download: string;
  downloadCalibration: string;
  working: string;
  done: string;
  lowResolution_one: string;
  lowResolution_other: string;
  failed: string;
  labelTitle: string;
  /** The personalised label in a shop page (src/embed/LabelOption.tsx, SaveLabelPanel.tsx). */
  paper: {
    title: string;
    matt: string;
    glossy: string;
    hint: string;
  };
  steps: {
    label: string;
    template: string;
    design: string;
    finish: string;
    next: string;
    back: string;
    pickTitle: string;
    pickHint: string;
    designTitle: string;
    finishTitle: string;
  };
  label: {
    saveTitle: string;
    saveNotice: string;
    save: string;
    saving: string;
    failed: string;
    tooLarge: string;
  };
  /** The full cover in the shop's popup (docs/specs/full-cover-label.md). */
  fullCover: {
    emptyTemplate: string;
    loading: string;
    notOffered: string;
    back: string;
    backHint: string;
    panel: string;
    swatches: string;
    swatch: string;
    anyColor: string;
  };
  calibration: {
    title: string;
    line1: string;
    line2: string;
    line3: string;
    square: string;
    ruler: string;
  };
}

const en: ExportMessages = {
  title: 'Print PDF',
  layoutLabel: 'Page layout',
  layout: {
    printer: 'For my printer: label on A4 with crop marks',
    shop: 'For a print shop: page is the label size',
  },
  bleed: 'Add {{mm}} mm bleed',
  emptyPhotoSpot: 'Your photo is still missing. This place will stay empty in print.',
  instructions: 'Print at 100%, no scaling.',
  instructionsDetail:
    'In the print dialog, choose “Actual size” or “100%” and turn off “Fit to page”. Check your printer with the calibration page first.',
  download: 'Download PDF',
  downloadCalibration: 'Download calibration page',
  working: 'Creating the PDF …',
  done: 'The PDF was created.',
  lowResolution_one:
    '{{count}} image has less than {{dpi}} dpi at its size on the label and may look blurry in print.',
  lowResolution_other:
    '{{count}} images have less than {{dpi}} dpi at their size on the label and may look blurry in print.',
  failed: 'The PDF could not be created. Please try again.',
  labelTitle: 'Wine label',
  paper: {
    title: 'Paper',
    matt: 'Matt',
    glossy: 'Glossy',
    hint: 'Matt paper looks soft and calm; glossy paper shines and makes colours stronger. The bottle shows the difference.',
  },
  steps: {
    label: 'Steps',
    template: 'Pick a template',
    design: 'Edit design',
    finish: 'Finish',
    next: 'Next',
    back: 'Back',
    pickTitle: 'Pick a template',
    pickHint: 'You can change everything in the next step.',
    designTitle: 'Create your label',
    finishTitle: 'Finish your label',
  },
  label: {
    saveTitle: 'Save label',
    saveNotice:
      'Your label (print PDF and design file, including any photos) is attached to this product and sent to the shop only with your cart. The shop stores it to print your order and to open your design again.',
    save: 'Save label',
    saving: 'Saving the label …',
    failed: 'The label could not be saved. Please try again.',
    tooLarge:
      'Your label is too large to send with the order ({{size}} MB, at most {{max}} MB). Please use fewer photos, or make large photos smaller on the label, then save again.',
  },
  fullCover: {
    emptyTemplate: 'Empty full cover',
    loading: 'Preparing the full-cover label …',
    notOffered:
      'The full-cover label is not available for this wine. Please close this window and choose another label.',
    back: 'Back of the bottle',
    backHint:
      "The wine's mandatory details are printed here from the shop's data and cannot be changed. You can choose the colour around them.",
    panel: "Back of the bottle, with the wine's details (fixed): choose its colour",
    swatches: 'Colours of your label',
    swatch: 'Colour {{color}}',
    anyColor: 'Any colour',
  },
  calibration: {
    title: 'Calibration page',
    line1: 'Print this page at 100%, no scaling (“Actual size”, “Fit to page” turned off).',
    line2:
      'Then measure with a ruler: the square must be exactly {{square}} × {{square}} mm, and the ruler from 0 to {{cm}} exactly {{ruler}} mm.',
    line3:
      'If a size is wrong, check the scaling in the print dialog and in the printer settings, and print again. Only print labels once the sizes are right.',
    square: 'Square: {{square}} × {{square}} mm',
    ruler: 'Ruler: 0 to {{cm}} cm = {{ruler}} mm',
  },
};

const de: ExportMessages = {
  title: 'Druck-PDF',
  layoutLabel: 'Seitenaufteilung',
  layout: {
    printer: 'Für meinen Drucker: Etikett auf A4 mit Schnittmarken',
    shop: 'Für eine Druckerei: Seite in Etikettengröße',
  },
  bleed: '{{mm}} mm Beschnitt hinzufügen',
  emptyPhotoSpot: 'Ihr Foto fehlt noch. Dieser Platz bleibt im Druck leer.',
  instructions: 'Mit 100 % drucken, ohne Skalierung.',
  instructionsDetail:
    'Wählen Sie im Druckdialog „Tatsächliche Größe“ oder „100 %“ und schalten Sie „An Seite anpassen“ aus. Prüfen Sie Ihren Drucker vorher mit der Kalibrierseite.',
  download: 'PDF herunterladen',
  downloadCalibration: 'Kalibrierseite herunterladen',
  working: 'Das PDF wird erstellt …',
  done: 'Das PDF wurde erstellt.',
  lowResolution_one:
    '{{count}} Bild hat in seiner Größe auf dem Etikett weniger als {{dpi}} dpi und kann im Druck unscharf aussehen.',
  lowResolution_other:
    '{{count}} Bilder haben in ihrer Größe auf dem Etikett weniger als {{dpi}} dpi und können im Druck unscharf aussehen.',
  failed: 'Das PDF konnte nicht erstellt werden. Bitte versuchen Sie es erneut.',
  labelTitle: 'Weinetikett',
  paper: {
    title: 'Papier',
    matt: 'Matt',
    glossy: 'Glänzend',
    hint: 'Mattes Papier wirkt weich und ruhig, glänzendes glänzt und lässt Farben kräftiger wirken. Die Flasche zeigt den Unterschied.',
  },
  steps: {
    label: 'Schritte',
    template: 'Vorlage wählen',
    design: 'Design bearbeiten',
    finish: 'Fertigstellen',
    next: 'Weiter',
    back: 'Zurück',
    pickTitle: 'Wählen Sie eine Vorlage',
    pickHint: 'Im nächsten Schritt können Sie alles ändern.',
    designTitle: 'Gestalten Sie Ihr Etikett',
    finishTitle: 'Ihr Etikett fertigstellen',
  },
  label: {
    saveTitle: 'Etikett speichern',
    saveNotice:
      'Ihr Etikett (Druck-PDF und Design-Datei mit allen Fotos) wird an dieses Produkt angehängt und erst mit dem Warenkorb an den Shop gesendet. Der Shop speichert es, um Ihre Bestellung zu drucken und Ihr Design wieder öffnen zu können.',
    save: 'Etikett speichern',
    saving: 'Das Etikett wird gespeichert …',
    failed: 'Das Etikett konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.',
    tooLarge:
      'Ihr Etikett ist zu groß, um es mit der Bestellung zu senden ({{size}} MB, höchstens {{max}} MB). Bitte verwenden Sie weniger Fotos oder machen Sie große Fotos auf dem Etikett kleiner und speichern Sie dann erneut.',
  },
  fullCover: {
    emptyTemplate: 'Leeres Rundum-Etikett',
    loading: 'Das Rundum-Etikett wird vorbereitet …',
    notOffered:
      'Das Rundum-Etikett ist für diesen Wein nicht verfügbar. Bitte schließen Sie dieses Fenster und wählen Sie ein anderes Etikett.',
    back: 'Rückseite',
    backHint:
      'Hier stehen die Pflichtangaben des Weins aus den Daten des Shops; sie lassen sich nicht ändern. Die Farbe drumherum können Sie wählen.',
    panel: 'Rückseite mit den Angaben zum Wein (fest): Farbe wählen',
    swatches: 'Farben Ihres Etiketts',
    swatch: 'Farbe {{color}}',
    anyColor: 'Eigene Farbe',
  },
  calibration: {
    title: 'Kalibrierseite',
    line1:
      'Drucken Sie diese Seite mit 100 %, ohne Skalierung („Tatsächliche Größe“, „An Seite anpassen“ ausgeschaltet).',
    line2:
      'Messen Sie dann mit einem Lineal nach: Das Quadrat muss genau {{square}} × {{square}} mm groß sein, das Lineal von 0 bis {{cm}} genau {{ruler}} mm lang.',
    line3:
      'Stimmt eine Größe nicht, prüfen Sie die Skalierung im Druckdialog und in den Druckereinstellungen und drucken Sie erneut. Drucken Sie Etiketten erst, wenn die Größen stimmen.',
    square: 'Quadrat: {{square}} × {{square}} mm',
    ruler: 'Lineal: 0 bis {{cm}} cm = {{ruler}} mm',
  },
};

export const exportMessages = { en, de } as const;
