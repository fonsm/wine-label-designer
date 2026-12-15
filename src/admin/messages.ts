// User-facing texts of the template editor in the Shopify admin, German and English.
// Loaded into i18next as the "admin" namespace (see src/i18n/index.ts).

export interface AdminMessages {
  title: string;
  intro: string;
  loading: string;
  bottles: string;
  noBottles: string;
  shape: string;
  labelSize: string;
  sizeMissing: string;
  failed: string;
  failedHint: string;
  back: string;
  templates: string;
  loadingTemplates: string;
  noTemplates: string;
  sizeDefault: string;
  newTemplate: string;
  defaultName: string;
  edit: string;
  unlink: string;
  confirmUnlink: string;
  unlinkHint: string;
  cancel: string;
  templateName: string;
  save: string;
  saving: string;
  saved: string;
  saveFailed: string;
  tooLarge: string;
  brokenDesign: string;
  addExisting: string;
  otherTemplates: string;
  loadingOther: string;
  noOtherTemplates: string;
  search: string;
  add: string;
  otherSize: string;
  close: string;
  graphics: string;
  graphicsIntro: string;
  manageGraphics: string;
  rankingTitle: string;
  rankingIntro: string;
  rankingRank: string;
  rankingTemplate: string;
  rankingBottles: string;
  rankingSold: string;
  rankingLastSold: string;
  rankingNever: string;
  rankingNone: string;
  rankingLoading: string;
  rankingFailed: string;
  deletionTitle: string;
  deletionIntro: string;
  deletionFile: string;
  deletionReason: string;
  deletionDate: string;
  deletionRemoved: string;
  deletionOlder: string;
  deletionNone: string;
  deletionLoading: string;
  deletionFailed: string;
  deletionDelete_one: string;
  deletionDelete_other: string;
  deletionAsk_one: string;
  deletionAsk_other: string;
  deletionConfirm: string;
  deletionWorking: string;
  deletionDone_one: string;
  deletionDone_other: string;
  deletionNotFound: string;
  deletionDrop_one: string;
  deletionDrop_other: string;
  deletionError: string;
  loadingGraphics: string;
  noGraphics: string;
  graphicsMissing: string;
  uploadGraphic: string;
  graphicFile: string;
  graphicFileHint: string;
  graphicName: string;
  oneColour: string;
  oneColourShort: string;
  ownColours: string;
  upload: string;
  uploading: string;
  uploaded: string;
  refused: string;
  uploadFailed: string;
  draft: string;
  publish: string;
  storefrontOff: string;
  collarTemplates: string;
  collarNotOffered: string;
  noCollarTemplates: string;
  newCollarTemplate: string;
  addExistingCollar: string;
  otherCollarTemplates: string;
  noOtherCollarTemplates: string;
  collarBackground: string;
  collarSheet: string;
  brokenCollar: string;
  collarInvalid: string;
  notLinked: string;
  withSeal: string;
  sealPhoto: string;
  printTitle: string;
  printHint: string;
  printChoose: string;
  printReady: string;
  printNoId: string;
  printOtherBottle: string;
  printOtherSize: string;
  printDownload: string;
  printWorking: string;
  printFailed: string;
}

const en: AdminMessages = {
  title: 'Label templates',
  intro: "Your shop's bottles. Choose one to see and edit its label templates.",
  loading: "Loading your shop's bottles…",
  bottles: 'Bottles',
  noBottles: 'No bottles yet. Create entries of the "Bottle" metaobject first.',
  shape: 'Shape',
  labelSize: 'Label size',
  sizeMissing: 'not set',
  failed: "Your shop's bottles could not be loaded.",
  failedHint: 'Open this page from the app in the Shopify admin. Details: {{details}}',
  back: 'Back to the bottles',
  templates: 'Label templates',
  loadingTemplates: 'Loading the templates…',
  noTemplates: 'This bottle has no templates yet. Shoppers see only "Empty label".',
  sizeDefault:
    'This bottle has no label size (label_width_mm, label_height_mm); new templates use 90 × 120 mm.',
  newTemplate: 'New template',
  defaultName: 'New template',
  edit: 'Edit',
  unlink: 'Remove from this bottle',
  confirmUnlink: 'Yes, remove it',
  unlinkHint: 'The template stays in your shop and on other bottles.',
  cancel: 'Cancel',
  templateName: 'Template name',
  save: 'Save in the shop',
  saving: 'Saving…',
  saved: 'Saved in your shop.',
  saveFailed: 'The template could not be saved: {{details}}',
  tooLarge:
    'The template is too large for Shopify ({{size}} kB, at most {{max}} kB). Remove photos or make them smaller.',
  brokenDesign:
    'This template could not be opened: it is not a valid design. You can start it again from an empty label.',
  addExisting: 'Add existing template',
  otherTemplates: 'Templates in your shop',
  loadingOther: "Loading your shop's templates…",
  noOtherTemplates: 'Every template of your shop is already on this bottle.',
  search: 'Search by name',
  add: 'Add',
  otherSize: 'Made for {{size}}; it is fitted to this bottle.',
  close: 'Close',
  graphics: 'Shop graphics',
  graphicsIntro:
    'Your own drawings for labels (SVG). Shoppers and the template editor find them in the designer under "From the shop".',
  manageGraphics: 'Manage graphics',
  rankingTitle: 'Best-selling templates',
  rankingIntro:
    'How often each label template was ordered, counted by the shop’s Flow workflow "Save label designs" from the day it was switched on.',
  rankingRank: 'Place',
  rankingTemplate: 'Template',
  rankingBottles: 'Bottles',
  rankingSold: 'Labels sold',
  rankingLastSold: 'Last sold',
  rankingNever: 'not yet',
  rankingNone:
    'No sales counted yet. The counts come from the Flow workflow "Save label designs" (docs/specs/orders-and-designs.md, "Saved designs").',
  rankingLoading: 'Loading the sales …',
  rankingFailed: 'The sales could not be loaded: {{details}}',
  deletionTitle: 'Designs to delete',
  deletionIntro:
    'Design files the shop’s Flow workflows put here: designs customers removed in "My label designs" (they were told: within a few days), and older versions of a design 30 days after their order was fulfilled. Only these files are deleted, and deleting is permanent.',
  deletionFile: 'File',
  deletionReason: 'Reason',
  deletionDate: 'Listed on',
  deletionRemoved: 'Removed by the customer',
  deletionOlder: 'Older version',
  deletionNone: 'Nothing to delete.',
  deletionLoading: 'Loading the list …',
  deletionFailed: 'The list could not be loaded: {{details}}',
  deletionDelete_one: 'Delete {{count}} file',
  deletionDelete_other: 'Delete {{count}} files',
  deletionAsk_one: 'Delete {{count}} file permanently? This cannot be undone.',
  deletionAsk_other: 'Delete {{count}} files permanently? This cannot be undone.',
  deletionConfirm: 'Delete permanently',
  deletionWorking: 'Deleting …',
  deletionDone_one: '{{count}} file deleted.',
  deletionDone_other: '{{count}} files deleted.',
  deletionNotFound:
    'Not found in Files (already deleted?): {{names}}. Check Content → Files, then take them off the list.',
  deletionDrop_one: 'Take {{count}} name off the list',
  deletionDrop_other: 'Take {{count}} names off the list',
  deletionError: 'Deleting failed: {{details}}',
  loadingGraphics: 'Loading the graphics…',
  noGraphics: 'No graphics yet.',
  graphicsMissing:
    'This shop has no "Graphic" definition yet. In Settings → Custom data → Metaobjects, add one named "Graphic" with the fields name (single line text), file (file) and one_colour (true or false), and turn on storefront access.',
  uploadGraphic: 'Upload a graphic',
  graphicFile: 'SVG file',
  graphicFileHint:
    'Plain drawings only: no text, embedded images, scripts or styles. Convert text to outlines in your drawing program.',
  graphicName: 'Name of the graphic',
  oneColour: 'One colour (shoppers can choose the colour)',
  oneColourShort: 'One colour',
  ownColours: 'Own colours',
  upload: 'Upload to the shop',
  uploading: 'Uploading…',
  uploaded: 'Uploaded: {{name}}',
  refused: 'This file cannot be used: {{details}}',
  uploadFailed: 'The upload failed: {{details}}',
  draft: 'Draft: not shown in the shop',
  publish: 'Show in the shop',
  storefrontOff:
    'The shop page cannot read these graphics yet: in Settings → Custom data → Metaobjects → Graphic, turn on storefront access.',
  collarTemplates: 'Collar templates',
  collarNotOffered:
    'This bottle offers no collar label. For collar templates, set its field "Collar label" (collar) to true.',
  noCollarTemplates:
    'This bottle has no collar templates yet. Shoppers get the automatic collar label.',
  newCollarTemplate: 'New collar template',
  addExistingCollar: 'Add existing collar template',
  otherCollarTemplates: 'Collar templates in your shop',
  noOtherCollarTemplates: 'Every collar template of your shop is already on this bottle.',
  collarBackground: 'Background colour',
  collarSheet:
    'The collar as it is printed and cut, {{size}} with the seal’s room, fixed by the bottle. Texts and graphics may lie on the band, on the seal or across both. The dashed line is the safety margin: keep texts inside it. The background colour fills the whole collar; shoppers can change the texts and the background colour.',
  brokenCollar: 'This collar template cannot be read. Make a new one, or ask your developer.',
  collarInvalid:
    'A collar template holds no photos, and texts of at most 120 characters. Please change it and save again.',
  notLinked:
    'The template is saved in your shop, but it could not be added to this bottle. Shopify says: {{details}} Check that the Bottle field "{{field}}" is a list of "{{definition}}" entries, then save again.',
  withSeal: 'With a seal on the band',
  sealPhoto: 'Shoppers can fill the seal with their own photo',
  printTitle: 'Print from a design file',
  printHint:
    'Choose the design file of an order (Content → Files: order-…-design-….json). The print PDF is made here, from the design, with this bottle and its collar. Nothing is uploaded.',
  printChoose: 'Design file',
  printReady: 'Design {{id}}, template {{template}}',
  printNoId: 'without a design ID',
  printOtherBottle:
    'This design was made for another bottle ({{bottle}}). The PDF uses this bottle’s collar.',
  printOtherSize:
    'Its label is {{width}} × {{height}} mm, not this bottle’s size. It is printed at its own size.',
  printDownload: 'Download print PDF',
  printWorking: 'Making the print PDF …',
  printFailed: 'The print PDF could not be made. Please try again.',
};

const de: AdminMessages = {
  title: 'Etikettenvorlagen',
  intro:
    'Die Flaschen Ihres Shops. Wählen Sie eine, um ihre Etikettenvorlagen zu sehen und zu bearbeiten.',
  loading: 'Die Flaschen Ihres Shops werden geladen …',
  bottles: 'Flaschen',
  noBottles: 'Noch keine Flaschen. Legen Sie zuerst Einträge des Metaobjekts „Bottle“ an.',
  shape: 'Form',
  labelSize: 'Etikettengröße',
  sizeMissing: 'nicht festgelegt',
  failed: 'Die Flaschen Ihres Shops konnten nicht geladen werden.',
  failedHint: 'Öffnen Sie diese Seite über die App im Shopify-Adminbereich. Details: {{details}}',
  back: 'Zurück zu den Flaschen',
  templates: 'Etikettenvorlagen',
  loadingTemplates: 'Die Vorlagen werden geladen …',
  noTemplates: 'Diese Flasche hat noch keine Vorlagen. Kunden sehen nur „Leeres Etikett“.',
  sizeDefault:
    'Diese Flasche hat keine Etikettengröße (label_width_mm, label_height_mm); neue Vorlagen haben 90 × 120 mm.',
  newTemplate: 'Neue Vorlage',
  defaultName: 'Neue Vorlage',
  edit: 'Bearbeiten',
  unlink: 'Von dieser Flasche entfernen',
  confirmUnlink: 'Ja, entfernen',
  unlinkHint: 'Die Vorlage bleibt in Ihrem Shop und an anderen Flaschen.',
  cancel: 'Abbrechen',
  templateName: 'Name der Vorlage',
  save: 'Im Shop speichern',
  saving: 'Wird gespeichert …',
  saved: 'In Ihrem Shop gespeichert.',
  saveFailed: 'Die Vorlage konnte nicht gespeichert werden: {{details}}',
  tooLarge:
    'Die Vorlage ist zu groß für Shopify ({{size}} kB, höchstens {{max}} kB). Entfernen Sie Fotos oder machen Sie sie kleiner.',
  brokenDesign:
    'Diese Vorlage konnte nicht geöffnet werden: Sie ist kein gültiges Design. Sie können sie mit einem leeren Etikett neu beginnen.',
  addExisting: 'Vorhandene Vorlage hinzufügen',
  otherTemplates: 'Vorlagen in Ihrem Shop',
  loadingOther: 'Die Vorlagen Ihres Shops werden geladen …',
  noOtherTemplates: 'Alle Vorlagen Ihres Shops sind bereits an dieser Flasche.',
  search: 'Nach Name suchen',
  add: 'Hinzufügen',
  otherSize: 'Erstellt für {{size}}; wird an diese Flasche angepasst.',
  close: 'Schließen',
  graphics: 'Shop-Grafiken',
  graphicsIntro:
    'Ihre eigenen Zeichnungen für Etiketten (SVG). Kunden und der Vorlagen-Editor finden sie im Designer unter „Aus dem Shop“.',
  manageGraphics: 'Grafiken verwalten',
  rankingTitle: 'Meistverkaufte Vorlagen',
  rankingIntro:
    'Wie oft jede Etikettenvorlage bestellt wurde, gezählt vom Flow-Workflow „Save label designs“ des Shops, ab dem Tag, an dem er eingeschaltet wurde.',
  rankingRank: 'Platz',
  rankingTemplate: 'Vorlage',
  rankingBottles: 'Flaschen',
  rankingSold: 'Verkaufte Etiketten',
  rankingLastSold: 'Zuletzt verkauft',
  rankingNever: 'noch nicht',
  rankingNone:
    'Noch keine Verkäufe gezählt. Die Zahlen kommen vom Flow-Workflow „Save label designs“ (docs/specs/orders-and-designs.md, „Saved designs“).',
  rankingLoading: 'Die Verkäufe werden geladen …',
  rankingFailed: 'Die Verkäufe konnten nicht geladen werden: {{details}}',
  deletionTitle: 'Zu löschende Designs',
  deletionIntro:
    'Designdateien, die die Flow-Workflows des Shops hier eintragen: Designs, die Kundinnen und Kunden unter „Meine Etikettendesigns“ entfernt haben (ihnen wurde gesagt: innerhalb weniger Tage), und ältere Versionen eines Designs 30 Tage nach dem Versand ihrer Bestellung. Nur diese Dateien werden gelöscht, und das Löschen ist endgültig.',
  deletionFile: 'Datei',
  deletionReason: 'Grund',
  deletionDate: 'Eingetragen am',
  deletionRemoved: 'Im Kundenkonto entfernt',
  deletionOlder: 'Ältere Version',
  deletionNone: 'Nichts zu löschen.',
  deletionLoading: 'Die Liste wird geladen …',
  deletionFailed: 'Die Liste konnte nicht geladen werden: {{details}}',
  deletionDelete_one: '{{count}} Datei löschen',
  deletionDelete_other: '{{count}} Dateien löschen',
  deletionAsk_one: '{{count}} Datei endgültig löschen? Das lässt sich nicht rückgängig machen.',
  deletionAsk_other: '{{count}} Dateien endgültig löschen? Das lässt sich nicht rückgängig machen.',
  deletionConfirm: 'Endgültig löschen',
  deletionWorking: 'Wird gelöscht …',
  deletionDone_one: '{{count}} Datei gelöscht.',
  deletionDone_other: '{{count}} Dateien gelöscht.',
  deletionNotFound:
    'In den Dateien nicht gefunden (schon gelöscht?): {{names}}. Prüfen Sie Inhalte → Dateien und nehmen Sie die Namen dann von der Liste.',
  deletionDrop_one: '{{count}} Namen von der Liste nehmen',
  deletionDrop_other: '{{count}} Namen von der Liste nehmen',
  deletionError: 'Das Löschen ist fehlgeschlagen: {{details}}',
  loadingGraphics: 'Die Grafiken werden geladen …',
  noGraphics: 'Noch keine Grafiken.',
  graphicsMissing:
    'Dieser Shop hat noch keine Definition „Graphic“. Legen Sie unter Einstellungen → Benutzerdefinierte Daten → Metaobjekte eine mit dem Namen „Graphic“ an, mit den Feldern name (einzeiliger Text), file (Datei) und one_colour (wahr oder falsch), und schalten Sie den Storefront-Zugriff ein.',
  uploadGraphic: 'Grafik hochladen',
  graphicFile: 'SVG-Datei',
  graphicFileHint:
    'Nur reine Zeichnungen: kein Text, keine eingebetteten Bilder, Skripte oder Stile. Wandeln Sie Text in Ihrem Zeichenprogramm in Pfade um.',
  graphicName: 'Name der Grafik',
  oneColour: 'Einfarbig (Kunden können die Farbe wählen)',
  oneColourShort: 'Einfarbig',
  ownColours: 'Eigene Farben',
  upload: 'In den Shop hochladen',
  uploading: 'Wird hochgeladen …',
  uploaded: 'Hochgeladen: {{name}}',
  refused: 'Diese Datei kann nicht verwendet werden: {{details}}',
  uploadFailed: 'Das Hochladen ist fehlgeschlagen: {{details}}',
  draft: 'Entwurf: im Shop nicht sichtbar',
  publish: 'Im Shop zeigen',
  storefrontOff:
    'Die Shop-Seite kann diese Grafiken noch nicht lesen: Schalten Sie unter Einstellungen → Benutzerdefinierte Daten → Metaobjekte → Graphic den Storefront-Zugriff ein.',
  collarTemplates: 'Halsetikett-Vorlagen',
  collarNotOffered:
    'Diese Flasche bietet kein Halsetikett an. Für Halsetikett-Vorlagen setzen Sie ihr Feld „Collar label“ (collar) auf „true“.',
  noCollarTemplates:
    'Diese Flasche hat noch keine Halsetikett-Vorlagen. Kunden erhalten das automatische Halsetikett.',
  newCollarTemplate: 'Neue Halsetikett-Vorlage',
  addExistingCollar: 'Vorhandene Halsetikett-Vorlage hinzufügen',
  otherCollarTemplates: 'Halsetikett-Vorlagen in Ihrem Shop',
  noOtherCollarTemplates: 'Alle Halsetikett-Vorlagen Ihres Shops sind bereits an dieser Flasche.',
  collarBackground: 'Hintergrundfarbe',
  collarSheet:
    'Das Halsetikett so, wie es gedruckt und ausgeschnitten wird, {{size}} mit Platz für das Siegel, durch die Flasche festgelegt. Texte und Grafiken dürfen auf dem Band, auf dem Siegel oder über beiden liegen. Die gestrichelte Linie ist der Sicherheitsabstand: Texte bitte innerhalb halten. Die Hintergrundfarbe füllt das ganze Halsetikett; Kunden können die Texte und die Hintergrundfarbe ändern.',
  brokenCollar:
    'Diese Halsetikett-Vorlage kann nicht gelesen werden. Erstellen Sie eine neue oder fragen Sie Ihren Entwickler.',
  collarInvalid:
    'Eine Halsetikett-Vorlage enthält keine Fotos und nur Texte mit höchstens 120 Zeichen. Bitte ändern Sie sie und speichern Sie erneut.',
  notLinked:
    'Die Vorlage ist in Ihrem Shop gespeichert, konnte aber nicht zu dieser Flasche hinzugefügt werden. Shopify meldet: {{details}} Prüfen Sie, ob das Bottle-Feld „{{field}}“ eine Liste von „{{definition}}“-Einträgen ist, und speichern Sie erneut.',
  withSeal: 'Mit Siegel auf dem Band',
  sealPhoto: 'Kunden können das Siegel mit ihrem eigenen Foto füllen',
  printTitle: 'Aus einer Design-Datei drucken',
  printHint:
    'Wählen Sie die Design-Datei einer Bestellung (Inhalte → Dateien: order-…-design-….json). Das Druck-PDF wird hier aus dem Design erstellt, mit dieser Flasche und ihrem Halsetikett. Es wird nichts hochgeladen.',
  printChoose: 'Design-Datei',
  printReady: 'Design {{id}}, Vorlage {{template}}',
  printNoId: 'ohne Design-ID',
  printOtherBottle:
    'Dieses Design wurde für eine andere Flasche erstellt ({{bottle}}). Das PDF verwendet das Halsetikett dieser Flasche.',
  printOtherSize:
    'Sein Etikett ist {{width}} × {{height}} mm groß, nicht so groß wie bei dieser Flasche. Es wird in seiner eigenen Größe gedruckt.',
  printDownload: 'Druck-PDF herunterladen',
  printWorking: 'Das Druck-PDF wird erstellt …',
  printFailed: 'Das Druck-PDF konnte nicht erstellt werden. Bitte versuchen Sie es erneut.',
};

export const adminMessages = { en, de } as const;
