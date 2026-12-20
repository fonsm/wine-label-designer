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
  /** "Add from library": the app's own templates, several at once. */
  addLibrary: string;
  libraryTitle: string;
  libraryHint: string;
  /** The bottle has every template of the library. */
  libraryNone: string;
  /** The library has nothing in the bottle's label size. */
  libraryNoSize: string;
  libraryAdd: string;
  libraryAdding: string;
  libraryNothing: string;
  libraryAdded: string;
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
  stylesTitle: string;
  stylesIntro: string;
  stylesRuntime: string;
  stylesInstalled: string;
  stylesMissing: string;
  stylesInstall: string;
  stylesInstalling: string;
  stylesDone: string;
  stylesLoading: string;
  stylesFailed: string;
  stylesInstallFailed: string;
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
  ideasTitle: string;
  ideasIntro: string;
  ideasOpen: string;
  ideasWaiting: string;
  ideasSetup: string;
  ideasLoading: string;
  ideasFailed: string;
  ideasPageIntro: string;
  ideasFilter: string;
  ideasAllBottles: string;
  ideasNone: string;
  ideasBroken: string;
  bottleIdeasTitle: string;
  bottleIdeasIntro: string;
  bottleIdeasNoSize: string;
  requestIdeas: string;
  showBottleIdeas: string;
  requestBrief: string;
  requestBriefHint: string;
  requestCount: string;
  requestBottles: string;
  requestBottlesHint: string;
  requestBottleNoSize: string;
  requestSend: string;
  requestSending: string;
  requestNeedsBrief: string;
  requestNeedsBottle: string;
  requestSaved: string;
  requestHeading: string;
  requestFor: string;
  requestOpen: string;
  requestWorking: string;
  requestDone: string;
  requestNote: string;
  requestNoIdeas: string;
  ideaMeta: string;
  ideaPreview: string;
  ideaStressPreview: string;
  ideaChecking: string;
  ideaCheckFailed: string;
  ideaPassed: string;
  ideaFailed: string;
  ideaTechnical: string;
  ideaIssueSchema: string;
  ideaIssueLabelSize: string;
  ideaIssueTemplateId: string;
  ideaIssueImage: string;
  ideaIssueGraphic: string;
  ideaIssueBounds: string;
  ideaIssueFont: string;
  ideaIssueFontSize: string;
  ideaIssueEmptyText: string;
  ideaIssueContrast: string;
  ideaIssueFields: string;
  ideaIssueHierarchy: string;
  ideaIssueNearDuplicate: string;
  ideaIssueTextFit: string;
  ideaIssueOther: string;
  ideaDescription: string;
  ideaRationale: string;
  ideaShowOnBottle: string;
  ideaHideBottle: string;
  ideaName: string;
  ideaBottles: string;
  ideaResized: string;
  ideaNoFittingBottle: string;
  ideaApprove: string;
  ideaApproveHint: string;
  ideaCannotApprove: string;
  ideaNeedsBottle: string;
  ideaFeedback: string;
  ideaFeedbackHint: string;
  ideaRevise: string;
  ideaReject: string;
  ideaNeedsComment: string;
  ideaSaving: string;
  ideaApproved: string;
  ideaRevisionRequested: string;
  ideaRejected: string;
  ideaDelete: string;
  ideaDeleteHint: string;
  ideaDeleteConfirm: string;
  ideaDeleting: string;
  ideaDeleted: string;
  ideaDeleteFailed: string;
  ideaNotLinked: string;
  ideaDecisionFailed: string;
  recreate: string;
  recreateHint: string;
  recreateNone: string;
  recreateAsked: string;
  recreateSend: string;
  recreateCancel: string;
  recreateSent: string;
  recreateBrief: string;
  recreateSetup: string;
  chatTitle: string;
  chatYou: string;
  chatClaude: string;
  chatVersion: string;
  chatWaiting: string;
  chatSend: string;
  chatEmpty: string;
  chatFull: string;
  chatSetup: string;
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
  addLibrary: 'Add from library',
  libraryTitle: 'Template library',
  libraryHint:
    'Choose the templates this bottle should offer. Shoppers see them as soon as they are added; you can edit each one afterwards.',
  libraryNone: 'This bottle already has every library template of its label size.',
  libraryNoSize: 'The library has no templates for a label of {{size}} yet.',
  libraryAdd: 'Add chosen templates',
  libraryAdding: 'Adding…',
  libraryNothing: 'Choose at least one template.',
  libraryAdded: 'Templates added: {{number}}',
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
  stylesTitle: 'Photo styles',
  stylesIntro:
    'Shoppers can turn a photo on their label into a painting (Udnie) or a black line drawing (Sketch, Ink) in their own browser. For this, the style files (about 28 MB) are put into the shop’s Files once. Then switch on "Photo styles" in the theme block’s settings.',
  stylesRuntime: 'Style runtime',
  stylesInstalled: 'In the shop’s Files',
  stylesMissing: 'Not installed',
  stylesInstall: 'Install',
  stylesInstalling: 'Installing the style files (about 28 MB) …',
  stylesDone:
    'Installed. Switch on "Photo styles" in the theme block’s settings to offer them in the shop.',
  stylesLoading: 'Checking the shop’s Files …',
  stylesFailed: 'The shop’s Files could not be checked: {{details}}',
  stylesInstallFailed: 'The style files could not be installed: {{details}}',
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
  ideasTitle: 'Template ideas',
  ideasIntro:
    'Ask Claude for new label templates for your bottles, then approve, revise or reject each idea.',
  ideasOpen: 'Show template ideas',
  ideasWaiting: 'Ideas waiting for your review: {{count}}',
  ideasSetup:
    'To use template ideas, add the metaobject definitions "Template request" and "Template idea" to your shop, as the app\'s setup guide describes.',
  ideasLoading: 'Loading the ideas…',
  ideasFailed: 'The ideas could not be loaded. Details: {{details}}',
  ideasPageIntro:
    'Each idea is checked and drawn here, in your browser, as designed and with long buyer texts. An idea becomes a template only when you approve it.',
  ideasFilter: 'Bottle',
  ideasAllBottles: 'All bottles',
  ideasNone: "No requests yet. Request label ideas on a bottle's page.",
  ideasBroken: 'An entry could not be read (field "{{field}}"): {{id}}',
  bottleIdeasTitle: 'Label ideas',
  bottleIdeasIntro: "Claude makes ideas at exactly this bottle's label size ({{size}}).",
  bottleIdeasNoSize:
    "Set this bottle's label width and height first: ideas are made at exactly that size.",
  requestIdeas: 'Request label ideas',
  showBottleIdeas: 'Show the ideas for this bottle',
  requestBrief: 'What should the labels be like?',
  requestBriefHint: 'For example: weddings, playful, with a little gold.',
  requestCount: 'Ideas per label size',
  requestBottles: 'For these bottles',
  requestBottlesHint: 'Bottles with the same label size share their ideas.',
  requestBottleNoSize: '{{name}} (no label size)',
  requestSend: 'Save request',
  requestSending: 'Saving…',
  requestNeedsBrief: 'Please describe the labels you want.',
  requestNeedsBottle: 'Choose at least one bottle.',
  requestSaved:
    'Request saved. Claude Code makes the ideas the next time it runs; they then appear under "Template ideas".',
  requestHeading: 'Request of {{date}}',
  requestFor: 'For: {{bottles}}',
  requestOpen: 'Waiting for Claude Code.',
  requestWorking: 'Claude Code is working on it.',
  requestDone: 'Done.',
  requestNote: 'Note from Claude Code: {{note}}',
  requestNoIdeas: 'No ideas.',
  ideaMeta: 'Version {{version}} · made for {{size}}',
  ideaPreview: 'As designed',
  ideaStressPreview: 'With long buyer texts',
  ideaChecking: 'Checking…',
  ideaCheckFailed: 'This idea could not be checked: {{details}}',
  ideaPassed: 'All checks passed',
  ideaFailed: 'Checks failed: {{count}}',
  ideaTechnical: 'Technical details',
  ideaIssueSchema: 'The design file is not valid',
  ideaIssueLabelSize: 'Not the label size it was made for',
  ideaIssueTemplateId: 'The design does not belong to this idea',
  ideaIssueImage: 'Contains a picture (not allowed in ideas)',
  ideaIssueGraphic: 'Uses a graphic that is not in the library',
  ideaIssueBounds: 'Something lies outside the safe area',
  ideaIssueFont: 'Uses a font that is not built in',
  ideaIssueFontSize: 'A text is too small to print',
  ideaIssueEmptyText: 'A text is empty',
  ideaIssueContrast: 'A text is hard to read against its background',
  ideaIssueFields: 'A text has no purpose for buyers',
  ideaIssueHierarchy: 'Needs at least three texts, one a name',
  ideaIssueNearDuplicate: 'Almost the same as an existing template',
  ideaIssueTextFit: 'A text does not fit its box',
  ideaIssueOther: 'Another check failed',
  ideaDescription: 'Description',
  ideaRationale: 'Why it works for buyers',
  ideaShowOnBottle: 'Show on the bottle',
  ideaHideBottle: 'Hide the bottle',
  ideaName: 'Template name',
  ideaBottles: 'Add to these bottles',
  ideaResized:
    "{{name}}: made for {{size}}, the bottle's label is now {{now}}. Ask for a revision to get it at the new size.",
  ideaNoFittingBottle: 'No bottle has this label size any more.',
  ideaApprove: 'Approve and add',
  ideaApproveHint: 'Shoppers see the new template on these bottles at once.',
  ideaCannotApprove:
    'Only an idea that passes every check can be approved. Ask for a revision instead.',
  ideaNeedsBottle: 'Choose at least one bottle.',
  ideaFeedback: 'Feedback',
  ideaFeedbackHint:
    'Send a message to discuss the idea with Claude; nothing is decided yet. For a new version, choose "Ask for a revision": Claude follows the whole conversation. Claude also reads it for the next ideas.',
  ideaRevise: 'Ask for a revision',
  ideaReject: 'Reject',
  ideaNeedsComment: 'Please write why, so the next ideas get better.',
  ideaSaving: 'Saving…',
  ideaApproved: 'Approved on {{date}}.',
  ideaRevisionRequested: 'Revision asked for on {{date}}: {{comment}}',
  ideaRejected: 'Rejected on {{date}}: {{comment}}',
  ideaDelete: 'Delete',
  ideaDeleteHint:
    'The idea is deleted from the shop for good, with its earlier versions and the conversation. Claude then no longer knows why you rejected it and may suggest something similar again.',
  ideaDeleteConfirm: 'Yes, delete it for good',
  ideaDeleting: 'Deleting…',
  ideaDeleted: '"{{name}}" was deleted.',
  ideaDeleteFailed: 'The idea could not be deleted: {{details}}',
  ideaNotLinked:
    'The template "{{name}}" was created, but {{bottles}} did not take it. Add it there with "Add existing template".',
  ideaDecisionFailed: 'The template was added, but the decision could not be saved: {{details}}',
  recreate: 'Recreate for other bottles',
  recreateHint:
    'Claude lays this design out again for each label size you choose. Bottles with the same label size share one label.',
  recreateNone:
    'No other bottle has another label size. Bottles with this label size can use the template as it is ("Add existing template" on the bottle\'s page).',
  recreateAsked: '{{bottle}}, requested before',
  recreateSend: 'Send request',
  recreateCancel: 'Cancel',
  recreateSent:
    'Request sent. Claude Code starts within a few minutes if your computer is on; the new labels then appear here for your review.',
  recreateBrief: 'Recreate "{{title}}" for other bottles.',
  recreateSetup:
    'Your shop is not ready for this yet: add the field "source_idea" (Metaobject, Template idea) to the metaobject definition "Template request", as the app\'s setup guide describes.',
  chatTitle: 'Conversation',
  chatYou: 'You',
  chatClaude: 'Claude wrote',
  chatVersion: 'for version {{version}}',
  chatWaiting: 'Claude answers within a few minutes if your computer is on.',
  chatSend: 'Send message',
  chatEmpty: 'Please write a message first.',
  chatFull: 'This conversation is full. Ask for a revision to go on with a new version.',
  chatSetup:
    'Your shop is not ready for messages yet: add the fields "chat_shop" and "chat_claude" (JSON) to the metaobject definition "Template idea", as the app\'s setup guide describes.',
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
  addLibrary: 'Aus der Bibliothek hinzufügen',
  libraryTitle: 'Vorlagenbibliothek',
  libraryHint:
    'Wählen Sie die Vorlagen, die diese Flasche anbieten soll. Kunden sehen sie, sobald sie hinzugefügt sind; danach können Sie jede bearbeiten.',
  libraryNone: 'Diese Flasche hat schon alle Vorlagen aus der Bibliothek in ihrer Etikettengröße.',
  libraryNoSize: 'Für ein Etikett von {{size}} gibt es noch keine Vorlagen in der Bibliothek.',
  libraryAdd: 'Gewählte Vorlagen hinzufügen',
  libraryAdding: 'Wird hinzugefügt …',
  libraryNothing: 'Wählen Sie mindestens eine Vorlage.',
  libraryAdded: 'Hinzugefügte Vorlagen: {{number}}',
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
  stylesTitle: 'Fotostile',
  stylesIntro:
    'Kundinnen und Kunden können ein Foto auf ihrem Etikett in ihrem eigenen Browser in ein Gemälde (Udnie) oder eine schwarze Strichzeichnung (Skizze, Tusche) verwandeln. Dafür kommen die Stildateien (etwa 28 MB) einmal in die Dateien des Shops. Schalten Sie danach „Fotostile“ in den Einstellungen des Theme-Blocks ein.',
  stylesRuntime: 'Stil-Laufzeit',
  stylesInstalled: 'In den Dateien des Shops',
  stylesMissing: 'Nicht installiert',
  stylesInstall: 'Installieren',
  stylesInstalling: 'Die Stildateien werden installiert (etwa 28 MB) …',
  stylesDone:
    'Installiert. Schalten Sie „Fotostile“ in den Einstellungen des Theme-Blocks ein, um sie im Shop anzubieten.',
  stylesLoading: 'Die Dateien des Shops werden geprüft …',
  stylesFailed: 'Die Dateien des Shops konnten nicht geprüft werden: {{details}}',
  stylesInstallFailed: 'Die Stildateien konnten nicht installiert werden: {{details}}',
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
  ideasTitle: 'Vorlagen-Ideen',
  ideasIntro:
    'Lassen Sie Claude neue Etikettenvorlagen für Ihre Flaschen entwerfen, und nehmen Sie jede Idee an, lassen Sie sie überarbeiten oder lehnen Sie sie ab.',
  ideasOpen: 'Vorlagen-Ideen anzeigen',
  ideasWaiting: 'Ideen, die auf Ihre Prüfung warten: {{count}}',
  ideasSetup:
    'Für Vorlagen-Ideen legen Sie in Ihrem Shop die Metaobjekt-Definitionen „Template request“ und „Template idea“ an, wie in der Einrichtungsanleitung der App beschrieben.',
  ideasLoading: 'Die Ideen werden geladen …',
  ideasFailed: 'Die Ideen konnten nicht geladen werden. Details: {{details}}',
  ideasPageIntro:
    'Jede Idee wird hier in Ihrem Browser geprüft und gezeichnet, wie entworfen und mit langen Käufertexten. Eine Idee wird erst zur Vorlage, wenn Sie sie annehmen.',
  ideasFilter: 'Flasche',
  ideasAllBottles: 'Alle Flaschen',
  ideasNone: 'Noch keine Anfragen. Fragen Sie Etikett-Ideen auf der Seite einer Flasche an.',
  ideasBroken: 'Ein Eintrag konnte nicht gelesen werden (Feld „{{field}}“): {{id}}',
  bottleIdeasTitle: 'Etikett-Ideen',
  bottleIdeasIntro: 'Claude entwirft Ideen genau in der Etikettengröße dieser Flasche ({{size}}).',
  bottleIdeasNoSize:
    'Legen Sie zuerst Breite und Höhe des Etiketts dieser Flasche fest: Ideen werden genau in dieser Größe entworfen.',
  requestIdeas: 'Etikett-Ideen anfragen',
  showBottleIdeas: 'Ideen für diese Flasche anzeigen',
  requestBrief: 'Wie sollen die Etiketten sein?',
  requestBriefHint: 'Zum Beispiel: Hochzeiten, verspielt, mit etwas Gold.',
  requestCount: 'Ideen je Etikettengröße',
  requestBottles: 'Für diese Flaschen',
  requestBottlesHint: 'Flaschen mit derselben Etikettengröße teilen sich ihre Ideen.',
  requestBottleNoSize: '{{name}} (keine Etikettengröße)',
  requestSend: 'Anfrage speichern',
  requestSending: 'Wird gespeichert …',
  requestNeedsBrief: 'Bitte beschreiben Sie die gewünschten Etiketten.',
  requestNeedsBottle: 'Wählen Sie mindestens eine Flasche.',
  requestSaved:
    'Anfrage gespeichert. Claude Code entwirft die Ideen, wenn es das nächste Mal läuft; sie erscheinen dann unter „Vorlagen-Ideen“.',
  requestHeading: 'Anfrage vom {{date}}',
  requestFor: 'Für: {{bottles}}',
  requestOpen: 'Wartet auf Claude Code.',
  requestWorking: 'Claude Code arbeitet daran.',
  requestDone: 'Fertig.',
  requestNote: 'Hinweis von Claude Code: {{note}}',
  requestNoIdeas: 'Keine Ideen.',
  ideaMeta: 'Version {{version}} · entworfen für {{size}}',
  ideaPreview: 'Wie entworfen',
  ideaStressPreview: 'Mit langen Käufertexten',
  ideaChecking: 'Wird geprüft …',
  ideaCheckFailed: 'Diese Idee konnte nicht geprüft werden: {{details}}',
  ideaPassed: 'Alle Prüfungen bestanden',
  ideaFailed: 'Nicht bestandene Prüfungen: {{count}}',
  ideaTechnical: 'Technische Details',
  ideaIssueSchema: 'Die Entwurfsdatei ist ungültig',
  ideaIssueLabelSize: 'Nicht die Etikettengröße, für die sie entworfen wurde',
  ideaIssueTemplateId: 'Der Entwurf gehört nicht zu dieser Idee',
  ideaIssueImage: 'Enthält ein Bild (in Ideen nicht erlaubt)',
  ideaIssueGraphic: 'Verwendet eine Grafik, die nicht in der Bibliothek ist',
  ideaIssueBounds: 'Etwas liegt außerhalb des sicheren Bereichs',
  ideaIssueFont: 'Verwendet eine Schrift, die nicht eingebaut ist',
  ideaIssueFontSize: 'Ein Text ist zu klein für den Druck',
  ideaIssueEmptyText: 'Ein Text ist leer',
  ideaIssueContrast: 'Ein Text ist vor seinem Hintergrund schwer lesbar',
  ideaIssueFields: 'Ein Text hat keinen Zweck für Käufer',
  ideaIssueHierarchy: 'Braucht mindestens drei Texte, einer davon ein Name',
  ideaIssueNearDuplicate: 'Fast gleich wie eine vorhandene Vorlage',
  ideaIssueTextFit: 'Ein Text passt nicht in sein Feld',
  ideaIssueOther: 'Eine andere Prüfung ist fehlgeschlagen',
  ideaDescription: 'Beschreibung',
  ideaRationale: 'Warum sie bei Käufern ankommt',
  ideaShowOnBottle: 'Auf der Flasche zeigen',
  ideaHideBottle: 'Flasche ausblenden',
  ideaName: 'Name der Vorlage',
  ideaBottles: 'Zu diesen Flaschen hinzufügen',
  ideaResized:
    '{{name}}: entworfen für {{size}}, das Etikett der Flasche ist jetzt {{now}}. Lassen Sie die Idee überarbeiten, um sie in der neuen Größe zu erhalten.',
  ideaNoFittingBottle: 'Keine Flasche hat mehr diese Etikettengröße.',
  ideaApprove: 'Annehmen und hinzufügen',
  ideaApproveHint: 'Käufer sehen die neue Vorlage sofort auf diesen Flaschen.',
  ideaCannotApprove:
    'Nur eine Idee, die alle Prüfungen besteht, kann angenommen werden. Lassen Sie sie stattdessen überarbeiten.',
  ideaNeedsBottle: 'Wählen Sie mindestens eine Flasche.',
  ideaFeedback: 'Rückmeldung',
  ideaFeedbackHint:
    'Senden Sie eine Nachricht, um die Idee mit Claude zu besprechen; damit ist noch nichts entschieden. Für eine neue Version wählen Sie „Überarbeiten lassen“: Claude folgt der ganzen Unterhaltung. Claude liest sie auch für die nächsten Ideen.',
  ideaRevise: 'Überarbeiten lassen',
  ideaReject: 'Ablehnen',
  ideaNeedsComment: 'Bitte schreiben Sie, warum, damit die nächsten Ideen besser werden.',
  ideaSaving: 'Wird gespeichert …',
  ideaApproved: 'Angenommen am {{date}}.',
  ideaRevisionRequested: 'Überarbeitung angefragt am {{date}}: {{comment}}',
  ideaRejected: 'Abgelehnt am {{date}}: {{comment}}',
  ideaDelete: 'Löschen',
  ideaDeleteHint:
    'Die Idee wird endgültig aus dem Shop gelöscht, mit ihren früheren Versionen und der Unterhaltung. Claude weiß dann nicht mehr, warum Sie sie abgelehnt haben, und schlägt vielleicht wieder etwas Ähnliches vor.',
  ideaDeleteConfirm: 'Ja, endgültig löschen',
  ideaDeleting: 'Wird gelöscht …',
  ideaDeleted: '„{{name}}“ wurde gelöscht.',
  ideaDeleteFailed: 'Die Idee konnte nicht gelöscht werden: {{details}}',
  ideaNotLinked:
    'Die Vorlage „{{name}}“ wurde angelegt, aber {{bottles}} hat sie nicht übernommen. Fügen Sie sie dort mit „Vorhandene Vorlage hinzufügen“ hinzu.',
  ideaDecisionFailed:
    'Die Vorlage wurde hinzugefügt, aber die Entscheidung konnte nicht gespeichert werden: {{details}}',
  recreate: 'Für andere Flaschen übernehmen',
  recreateHint:
    'Claude ordnet diesen Entwurf für jede gewählte Etikettengröße neu an. Flaschen mit derselben Etikettengröße teilen sich ein Etikett.',
  recreateNone:
    'Keine andere Flasche hat eine andere Etikettengröße. Flaschen mit dieser Etikettengröße können die Vorlage unverändert nutzen („Vorhandene Vorlage hinzufügen“ auf der Seite der Flasche).',
  recreateAsked: '{{bottle}}, bereits angefragt',
  recreateSend: 'Anfrage senden',
  recreateCancel: 'Abbrechen',
  recreateSent:
    'Anfrage gesendet. Claude Code beginnt innerhalb weniger Minuten, wenn Ihr Computer eingeschaltet ist; die neuen Etiketten erscheinen dann hier zur Prüfung.',
  recreateBrief: '„{{title}}“ für andere Flaschen übernehmen.',
  recreateSetup:
    'Ihr Shop ist dafür noch nicht bereit: Ergänzen Sie in der Metaobjekt-Definition „Template request“ das Feld „source_idea“ (Metaobjekt, Template idea), wie in der Einrichtungsanleitung der App beschrieben.',
  chatTitle: 'Unterhaltung',
  chatYou: 'Sie',
  chatClaude: 'Claude schrieb',
  chatVersion: 'zu Version {{version}}',
  chatWaiting: 'Claude antwortet innerhalb weniger Minuten, wenn Ihr Computer eingeschaltet ist.',
  chatSend: 'Nachricht senden',
  chatEmpty: 'Bitte schreiben Sie zuerst eine Nachricht.',
  chatFull:
    'Diese Unterhaltung ist voll. Lassen Sie die Idee überarbeiten, um mit einer neuen Version weiterzumachen.',
  chatSetup:
    'Ihr Shop ist für Nachrichten noch nicht bereit: Ergänzen Sie in der Metaobjekt-Definition „Template idea“ die Felder „chat_shop“ und „chat_claude“ (JSON), wie in der Einrichtungsanleitung der App beschrieben.',
};

export const adminMessages = { en, de } as const;
