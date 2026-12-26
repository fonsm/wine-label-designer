// User-facing texts of the template editor in the Shopify admin, German and English.
// Loaded into i18next as the "admin" namespace (see src/i18n/index.ts).

export interface AdminMessages {
  title: string;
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
  unlinkAsk: string;
  cancel: string;
  templateName: string;
  save: string;
  saving: string;
  saved: string;
  saveFailed: string;
  tooLarge: string;
  brokenDesign: string;
  loadingOther: string;
  search: string;
  add: string;
  otherSize: string;
  close: string;
  graphics: string;
  graphicsIntro: string;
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
  collarHow: string;
  noCollarTemplates: string;
  newCollarTemplate: string;
  addExistingCollar: string;
  otherCollarTemplates: string;
  noOtherCollarTemplates: string;
  collarBackground: string;
  collarSheet: string;
  brokenCollar: string;
  collarInvalid: string;
  fullCoverTemplates: string;
  noFullCoverTemplates: string;
  newFullCoverTemplate: string;
  fullCoverDefaultName: string;
  fullCoverProblem: string;
  fullCoverSheet: string;
  fullCoverPreparing: string;
  fullCoverPanelProblem: string;
  brokenFullCover: string;
  kind: string;
  kindLabels: string;
  kindFullCovers: string;
  fullCoverMark: string;
  newFullCoverFor: string;
  adjustCoversFirst: string;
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
  bottleIdeasNoSize: string;
  requestIdeas: string;
  requestBrief: string;
  requestBriefHint: string;
  requestCount: string;
  requestBottlesHint: string;
  requestBottleNoSize: string;
  requestNoSize: string;
  requestSend: string;
  requestSending: string;
  requestNeedsBrief: string;
  requestNeedsBottle: string;
  requestSaved: string;
  requestHeading: string;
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
  ideaShowOnBottle: string;
  ideaHideBottle: string;
  ideaName: string;
  ideaBottles: string;
  ideaResized: string;
  ideaNoFittingBottle: string;
  ideaCannotApprove: string;
  ideaReplaceAsk: string;
  ideaReplace: string;
  ideaKeepBoth: string;
  ideaReplaceHint: string;
  ideaReplaceNowhere: string;
  ideaReplaceChanged: string;
  ideaReplaceConfirm: string;
  ideaStillOffered: string;
  ideaNeedsBottle: string;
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
  sections: string;
  tabTemplates: string;
  tabIdeas: string;
  tabOrders: string;
  tabSettings: string;
  backToTemplates: string;
  backToIdeas: string;
  backToReview: string;
  newFor: string;
  offeredOn: string;
  occasion: string;
  occasionSaved: string;
  occasionFailed: string;
  filterAll: string;
  noBottle: string;
  galleryNone: string;
  templatesFailed: string;
  openTemplate: string;
  brokenTemplate: string;
  stateOffered: string;
  stateReady: string;
  stateMissing: string;
  stateBroken: string;
  offer: string;
  takeOff: string;
  recreateOne: string;
  adjust: string;
  editDesign: string;
  editDesignSize: string;
  copyTemplate: string;
  copyFor: string;
  copyName: string;
  chosenTemplates: string;
  chosen_one: string;
  chosen_other: string;
  offerOn: string;
  clear: string;
  offeredOne: string;
  offeredMany: string;
  offeredAlready: string;
  takenOff: string;
  chooseFor: string;
  bottlesIntro: string;
  addTemplates: string;
  tooMany: string;
  moveFront: string;
  moveLeft: string;
  moveRight: string;
  orderHint: string;
  showFirst: string;
  shownFirst: string;
  showAll: string;
  showFewer: string;
  reviewTitle: string;
  reviewIntro: string;
  reviewNone: string;
  reviewOriginal: string;
  reviewNew: string;
  reviewPassed: string;
  reviewUnchecked: string;
  reviewLook: string;
  reviewLower: string;
  reviewHigher: string;
  reviewWidth: string;
  reviewReady_one: string;
  reviewReady_other: string;
  reviewSave_one: string;
  reviewSave_other: string;
  askClaude: string;
  askClaudeBrief: string;
  leaveOut: string;
  ideasNoneWaiting: string;
  draftsToReview: string;
  draftsWithClaude: string;
  draftsApproved: string;
  draftsRejected: string;
  draftsRequests: string;
  draftOpen: string;
  draftVersion: string;
  draftView: string;
  draftHistory: string;
  draftNewest: string;
  draftFromRequest: string;
  draftApprove: string;
  draftAddHint: string;
  draftApprovedOn: string;
  draftApprovedNowhere: string;
  draftOptions: string;
  draftChange: string;
  draftDiscard: string;
  draftAsk: string;
  draftChangeLabel: string;
  draftChangeHint: string;
  draftChangeLive: string;
  draftChangeSend: string;
  draftNeedsChange: string;
  draftDiscardLabel: string;
  draftDiscardHint: string;
  draftDiscardSend: string;
  draftDiscarded: string;
  draftAskLabel: string;
  draftAskHint: string;
  taskRevision: string;
  taskQuestion: string;
  stepSent: string;
  stepReadyLater: string;
  stepWorking: string;
  stepReady_one: string;
  stepReady_other: string;
  stepMissing: string;
  macRecent_one: string;
  macRecent_other: string;
  macAway: string;
  macUnknown: string;
  requestStepWhat: string;
  requestOccasion: string;
  requestStepBottles: string;
  requestStepCount: string;
  requestSummary_one: string;
  requestSummary_other: string;
  requestSummaryEach_one: string;
  requestSummaryEach_other: string;
  requestSummaryNone: string;
  printBottle: string;
}

const en: AdminMessages = {
  title: 'Wine labels',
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
  unlinkAsk: 'Remove from this bottle?',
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
  loadingOther: "Loading your shop's templates…",
  search: 'Search by name',
  add: 'Add',
  otherSize: 'Made for {{size}}; it is fitted to this bottle.',
  close: 'Close',
  graphics: 'Shop graphics',
  graphicsIntro:
    'Your own drawings for labels (SVG). Shoppers and the template editor find them in the designer under "From the shop".',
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
  collarNotOffered: 'no collar label',
  collarHow:
    'To offer a collar label on a bottle, set its field "Collar label" (collar) to true in Shopify.',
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
  fullCoverTemplates: 'Full-cover templates',
  noFullCoverTemplates:
    'This bottle has no full-cover templates yet. Shoppers start with an empty full cover.',
  newFullCoverTemplate: 'New full-cover template',
  fullCoverDefaultName: 'New full cover',
  fullCoverProblem:
    'This bottle has no full-cover label: {{problem}}. Check its full-cover fields in Shopify.',
  fullCoverSheet:
    'The front of the full-cover label, {{size}}. Left of it, the fixed panel holds each wine’s mandatory details from its product; here it shows a sample wine. Its colour, chosen in “Back of the bottle”, is the template’s panel colour; shoppers can change it.',
  fullCoverPreparing: 'Preparing the panel …',
  fullCoverPanelProblem: 'The panel cannot be drawn: {{problem}}.',
  brokenFullCover:
    'This full-cover template cannot be read. Make a new one, or ask your developer.',
  kind: 'Kind',
  kindLabels: 'Labels',
  kindFullCovers: 'Full covers',
  fullCoverMark: 'Full cover',
  newFullCoverFor: 'New full-cover template for:',
  adjustCoversFirst:
    'Made for another front size, so not offered on {{bottle}}: {{names}}. Open each one and choose “Adjust”.',
  notLinked:
    'The template is saved in your shop, but it could not be added to this bottle. Shopify says: {{details}} Check that the Bottle field "{{field}}" is a list of "{{definition}}" entries, then save again.',
  withSeal: 'With a seal on the band',
  sealPhoto: 'Shoppers can fill the seal with their own photo',
  printTitle: 'Print an order again',
  printHint:
    "Choose the order's design file (Content → Files: order-…-design-….json). The page finds the bottle by itself and makes the print PDF here, with the bottle's collar. Nothing is uploaded.",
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
  ideasTitle: 'Drafts from Claude',
  ideasOpen: 'Show the drafts',
  ideasWaiting: 'Drafts waiting for you: {{count}}',
  ideasSetup:
    'To use template ideas, add the metaobject definitions "Template request" and "Template idea" to your shop, as the app\'s setup guide describes.',
  ideasLoading: 'Loading the drafts…',
  ideasFailed: 'The drafts could not be loaded. Details: {{details}}',
  ideasPageIntro:
    'Claude designs new label templates for your bottles. Each draft is checked and drawn here, also with long buyer texts. It reaches your shop only when you approve it.',
  ideasFilter: 'Bottle',
  ideasAllBottles: 'All bottles',
  ideasNone: 'No requests yet. Choose "Ask Claude for drafts" to get new templates.',
  ideasBroken: 'An entry could not be read (field "{{field}}"): {{id}}',
  bottleIdeasNoSize:
    "Set this bottle's label width and height first: ideas are made at exactly that size.",
  requestIdeas: 'Ask Claude for drafts',
  requestBrief: 'In your own words',
  requestBriefHint: 'For example: playful, with a little gold. Optional if you chose an occasion.',
  requestCount: 'Drafts per label size',
  requestBottlesHint: 'Bottles with the same label size share their drafts.',
  requestBottleNoSize: '{{name}} (no label size)',
  requestNoSize: '(no label size)',
  requestSend: 'Send request',
  requestSending: 'Saving…',
  requestNeedsBrief: 'Please choose an occasion or describe the labels you want.',
  requestNeedsBottle: 'Choose at least one bottle.',
  requestSaved:
    'Sent. Claude starts within a few minutes if your computer is on; the drafts then appear under "Drafts".',
  requestHeading: 'Request of {{date}}',
  ideaPreview: 'As designed',
  ideaStressPreview: 'With long buyer texts',
  ideaChecking: 'Checking…',
  ideaCheckFailed: 'This draft could not be checked: {{details}}',
  ideaPassed: 'All checks passed',
  ideaFailed: 'Checks failed: {{count}}',
  ideaTechnical: 'Technical details',
  ideaIssueSchema: 'The design file is not valid',
  ideaIssueLabelSize: 'Not the label size it was made for',
  ideaIssueTemplateId: 'The design does not belong to this idea',
  ideaIssueImage: 'Has a picture (not allowed in drafts)',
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
  ideaShowOnBottle: 'Show on the bottle',
  ideaHideBottle: 'Hide the bottle',
  ideaName: 'Template name',
  ideaBottles: 'Add to these bottles',
  ideaResized:
    "{{name}}: made for {{size}}, the bottle's label is now {{now}}. Ask for changes to get it at the new size.",
  ideaNoFittingBottle: 'No bottle has this label size any more.',
  ideaReplaceAsk: 'The new version and the label in your shop',
  ideaReplace: 'Replace "{{name}}"',
  ideaKeepBoth: 'Keep both: add it as a second template',
  ideaReplaceHint:
    'Shoppers see the new version at once on: {{bottles}}. Its place in the order and its sales count stay.',
  ideaReplaceNowhere: 'No bottle offers this template at the moment.',
  ideaReplaceChanged:
    'You changed this template in the designer since. Please check that the new version has your changes.',
  ideaReplaceConfirm: 'Approve and replace',
  ideaStillOffered: 'The current label stays in the shop until you approve the new version.',
  ideaCannotApprove:
    'Only a draft that passes every check can be approved. Ask for changes instead.',
  ideaNeedsBottle: 'Choose at least one bottle.',
  ideaSaving: 'Saving…',
  ideaApproved: 'Approved on {{date}}.',
  ideaRevisionRequested: 'Changes asked for on {{date}}: {{comment}}',
  ideaRejected: 'Discarded on {{date}}: {{comment}}',
  ideaDelete: 'Delete',
  ideaDeleteHint:
    'The draft is deleted from the shop for good, with its earlier versions and the conversation. Claude then no longer knows why you discarded it and may suggest something similar again.',
  ideaDeleteConfirm: 'Yes, delete it for good',
  ideaDeleting: 'Deleting…',
  ideaDeleted: '"{{name}}" was deleted.',
  ideaDeleteFailed: 'The draft could not be deleted: {{details}}',
  ideaNotLinked:
    'The template "{{name}}" was created, but {{bottles}} did not take it. Offer it there under "Templates".',
  ideaDecisionFailed: 'The template was added, but the decision could not be saved: {{details}}',
  recreate: 'Recreate for other bottles',
  recreateHint:
    'Claude lays this design out again for each label size you choose. Bottles with the same label size share one label.',
  recreateNone:
    'No other bottle has another label size. Bottles with this label size can use the template as it is (offer it under "Templates").',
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
  sections: 'Sections',
  tabTemplates: 'Templates',
  tabIdeas: 'Drafts',
  tabOrders: 'Orders',
  tabSettings: 'Settings',
  backToTemplates: 'Back to the templates',
  backToIdeas: 'Back to the drafts',
  backToReview: 'Back to the check',
  newFor: 'New template for:',
  offeredOn: 'Offered on',
  occasion: 'Occasion',
  occasionSaved: 'Buyers now find "{{name}}" under "{{occasion}}".',
  occasionFailed:
    'The occasion was not saved. The definition "Label template" needs a field "Occasion" (key occasion, single line text): Settings → Metafields and metaobjects → Label template. Shopify says: {{details}}',
  filterAll: 'All',
  noBottle: 'No bottle yet',
  galleryNone: 'No template matches. Choose another bottle or occasion.',
  templatesFailed: "Your shop's templates could not be loaded: {{details}}",
  openTemplate: 'Open {{name}}',
  brokenTemplate: 'This template is not a valid design. Take it off its bottles.',
  stateOffered: 'Offered, {{size}}',
  stateReady: 'Not offered, {{size}}',
  stateMissing: 'No {{size}} version yet',
  stateBroken: 'Cannot be offered',
  offer: 'Offer',
  takeOff: 'Take off',
  recreateOne: 'Recreate',
  adjust: 'Adjust',
  editDesign: 'Edit design',
  editDesignSize: 'Edit design ({{size}})',
  copyTemplate: 'Copy as new template',
  copyFor: 'Copy for:',
  copyName: '{{name}}, copy',
  chosenTemplates: 'Chosen templates',
  chosen_one: '{{count}} template chosen',
  chosen_other: '{{count}} templates chosen',
  offerOn: 'Offer on:',
  clear: 'Clear',
  offeredOne: 'Now offered on {{bottle}}: {{name}}',
  offeredMany: '{{count}} templates are now offered on {{bottle}}.',
  offeredAlready: 'Already offered on {{bottle}}.',
  takenOff: 'No longer offered on {{bottle}}: {{name}}. The template stays under "Templates".',
  chooseFor:
    'Tick the templates for {{bottle}}, then choose "{{bottle}}" in the bar at the bottom.',
  bottlesIntro: 'What buyers see for each bottle, in this order.',
  addTemplates: 'Add templates',
  tooMany: 'This bottle has {{number}} templates. Buyers see only the first {{max}} of them.',
  moveFront: 'Move to the front',
  moveLeft: 'Move left',
  moveRight: 'Move right',
  orderHint: 'Drag a template to another place, or use its arrows.',
  showFirst: 'Show first:',
  shownFirst: 'Buyers now see these first on {{bottle}}: {{occasion}}',
  showAll: 'Show all {{count}} templates',
  showFewer: 'Show fewer',
  reviewTitle: 'Recreate for {{bottle}}',
  reviewIntro:
    "This bottle's label is {{size}}. The app has laid each template out again. Look at them, then save. The originals stay as they are.",
  reviewNone: 'Nothing left to recreate.',
  reviewOriginal: 'Original, {{size}}',
  reviewNew: 'New, {{size}}',
  reviewPassed: 'All checks passed: every text fits and is easy to read.',
  reviewUnchecked: 'This version could not be checked. Please look closely.',
  reviewLook: 'Please look closely:',
  reviewLower: 'A picture is {{percent}} % lower than before: round shapes may look squashed.',
  reviewHigher: 'A picture is {{percent}} % higher than before: round shapes may look stretched.',
  reviewWidth:
    "This bottle's label has another width, which the app cannot lay out by itself. Adjust it in the designer, or ask Claude.",
  reviewReady_one:
    '{{count}} more template already has this label size and is added too: {{names}}',
  reviewReady_other:
    '{{count}} more templates already have this label size and are added too: {{names}}',
  reviewSave_one: 'Save and offer on {{bottle}}',
  reviewSave_other: 'Save all {{count}} and offer on {{bottle}}',
  askClaude: 'Ask Claude instead',
  askClaudeBrief:
    'Please make our template "{{name}}" for this label size: keep its motif and colours, and lay it out anew.',
  leaveOut: 'Leave out',
  ideasNoneWaiting: 'No draft is waiting for you.',
  requestSummaryNone: 'Choose at least one bottle.',
  requestSummaryEach_other: 'Claude makes {{count}} drafts each for {{groups}}: {{total}} in all.',
  requestSummaryEach_one: 'Claude makes 1 draft each for {{groups}}: {{total}} in all.',
  requestSummary_other: 'Claude makes {{count}} drafts for {{groups}}.',
  requestSummary_one: 'Claude makes 1 draft for {{groups}}.',
  requestStepCount: '3. How many drafts?',
  requestStepBottles: '2. For which bottles?',
  requestOccasion: 'Occasion',
  requestStepWhat: '1. What are the labels for?',
  macUnknown: 'Claude works on your computer, while it is on.',
  macAway: 'Your computer was last active on {{time}}. Claude works only while it is on.',
  macRecent_other: 'Claude runs on your computer: last active {{count}} minutes ago.',
  macRecent_one: 'Claude runs on your computer: last active {{count}} minute ago.',
  stepMissing: 'No draft passed the checks for {{sizes}}.',
  stepReady_other: '{{count}} drafts ready',
  stepReady_one: '1 draft ready',
  stepWorking: 'Claude is working on it',
  stepSent: 'Sent',
  stepReadyLater: 'Drafts ready',
  taskQuestion: '{{name}}: Claude is answering your question.',
  taskRevision: '{{name}}: Claude is making a new version.',
  draftAskHint: 'A question decides nothing: the draft stays as it is.',
  draftAskLabel: 'Your question',
  draftDiscarded: 'Discarded on {{date}}.',
  draftDiscardSend: 'Discard the draft',
  draftDiscardHint: 'A reason helps Claude make better drafts next time.',
  draftDiscardLabel: 'Why not? (optional)',
  draftNeedsChange: 'Please write what Claude should change.',
  draftChangeSend: 'Send to Claude',
  draftChangeLive:
    'Claude makes a new version. Its label stays in your shop until you approve the new one.',
  draftChangeHint: 'Claude makes a new version, following your conversation too.',
  draftChangeLabel: 'What should Claude change?',
  draftAsk: 'Ask Claude something',
  draftDiscard: 'Discard',
  draftChange: 'Ask for changes',
  draftOptions: 'More options',
  draftApprovedNowhere:
    'Approved. It is a label template now, on no bottle yet: offer it under "Bottles".',
  draftApprovedOn: 'Now offered on {{bottles}}. You find it under "Bottles".',
  draftAddHint: 'Shoppers then see it at once on: {{bottles}}.',
  draftApprove: 'Approve',
  draftFromRequest: 'Your request of {{date}}:',
  draftNewest: 'Newest',
  draftHistory: 'History',
  draftView: 'Picture',
  draftVersion: 'v{{version}}',
  draftOpen: 'Open {{name}}',
  draftsRequests: 'Earlier requests ({{count}})',
  draftsRejected: 'Discarded ({{count}})',
  draftsApproved: 'In your shop ({{count}})',
  draftsWithClaude: 'With Claude ({{count}})',
  draftsToReview: 'To review ({{count}})',
  printBottle: 'Print for this bottle',
};

const de: AdminMessages = {
  title: 'Weinetiketten',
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
  unlinkAsk: 'Von dieser Flasche entfernen?',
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
  loadingOther: 'Die Vorlagen Ihres Shops werden geladen …',
  search: 'Nach Name suchen',
  add: 'Hinzufügen',
  otherSize: 'Erstellt für {{size}}; wird an diese Flasche angepasst.',
  close: 'Schließen',
  graphics: 'Shop-Grafiken',
  graphicsIntro:
    'Ihre eigenen Zeichnungen für Etiketten (SVG). Kunden und der Vorlagen-Editor finden sie im Designer unter „Aus dem Shop“.',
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
  collarNotOffered: 'kein Halsetikett',
  collarHow:
    'Um bei einer Flasche ein Halsetikett anzubieten, setzen Sie in Shopify ihr Feld „Collar label“ (collar) auf „true“.',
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
  fullCoverTemplates: 'Rundum-Etikett-Vorlagen',
  noFullCoverTemplates:
    'Diese Flasche hat noch keine Rundum-Etikett-Vorlagen. Kunden beginnen mit einem leeren Rundum-Etikett.',
  newFullCoverTemplate: 'Neue Rundum-Etikett-Vorlage',
  fullCoverDefaultName: 'Neues Rundum-Etikett',
  fullCoverProblem:
    'Diese Flasche hat kein Rundum-Etikett: {{problem}}. Prüfen Sie ihre Rundum-Felder in Shopify.',
  fullCoverSheet:
    'Die Vorderseite des Rundum-Etiketts, {{size}}. Links daneben enthält das feste Feld die Pflichtangaben jedes Weins aus seinem Produkt; hier zeigt es einen Beispielwein. Seine Farbe, gewählt unter „Rückseite“, ist die Feldfarbe der Vorlage; Kunden können sie ändern.',
  fullCoverPreparing: 'Das Feld wird vorbereitet …',
  fullCoverPanelProblem: 'Das Feld kann nicht gezeichnet werden: {{problem}}.',
  brokenFullCover:
    'Diese Rundum-Etikett-Vorlage kann nicht gelesen werden. Erstellen Sie eine neue oder fragen Sie Ihren Entwickler.',
  kind: 'Art',
  kindLabels: 'Etiketten',
  kindFullCovers: 'Rundum-Etiketten',
  fullCoverMark: 'Rundum-Etikett',
  newFullCoverFor: 'Neue Rundum-Etikett-Vorlage für:',
  adjustCoversFirst:
    'Für eine andere Vorderseiten-Größe gemacht, daher nicht bei {{bottle}} angeboten: {{names}}. Öffnen Sie jede und wählen Sie „Anpassen“.',
  notLinked:
    'Die Vorlage ist in Ihrem Shop gespeichert, konnte aber nicht zu dieser Flasche hinzugefügt werden. Shopify meldet: {{details}} Prüfen Sie, ob das Bottle-Feld „{{field}}“ eine Liste von „{{definition}}“-Einträgen ist, und speichern Sie erneut.',
  withSeal: 'Mit Siegel auf dem Band',
  sealPhoto: 'Kunden können das Siegel mit ihrem eigenen Foto füllen',
  printTitle: 'Eine Bestellung noch einmal drucken',
  printHint:
    'Wählen Sie die Designdatei der Bestellung (Inhalt → Dateien: order-…-design-….json). Die Seite findet die Flasche selbst und erstellt das Druck-PDF hier, mit dem Halsetikett der Flasche. Nichts wird hochgeladen.',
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
  ideasTitle: 'Entwürfe von Claude',
  ideasOpen: 'Zu den Entwürfen',
  ideasWaiting: 'Entwürfe, die auf Sie warten: {{count}}',
  ideasSetup:
    'Für Vorlagen-Ideen legen Sie in Ihrem Shop die Metaobjekt-Definitionen „Template request“ und „Template idea“ an, wie in der Einrichtungsanleitung der App beschrieben.',
  ideasLoading: 'Die Entwürfe werden geladen …',
  ideasFailed: 'Die Entwürfe konnten nicht geladen werden. Details: {{details}}',
  ideasPageIntro:
    'Claude entwirft neue Etikettenvorlagen für Ihre Flaschen. Jeder Entwurf wird hier geprüft und gezeichnet, auch mit langen Käufertexten. In Ihren Shop kommt er erst, wenn Sie ihn übernehmen.',
  ideasFilter: 'Flasche',
  ideasAllBottles: 'Alle Flaschen',
  ideasNone: 'Noch keine Anfragen. Wählen Sie „Entwürfe anfragen“, um neue Vorlagen zu bekommen.',
  ideasBroken: 'Ein Eintrag konnte nicht gelesen werden (Feld „{{field}}“): {{id}}',
  bottleIdeasNoSize:
    'Legen Sie zuerst Breite und Höhe des Etiketts dieser Flasche fest: Ideen werden genau in dieser Größe entworfen.',
  requestIdeas: 'Entwürfe anfragen',
  requestBrief: 'In Ihren Worten',
  requestBriefHint:
    'Zum Beispiel: verspielt, mit etwas Gold. Freiwillig, wenn Sie einen Anlass gewählt haben.',
  requestCount: 'Entwürfe je Etikettengröße',
  requestBottlesHint: 'Flaschen mit derselben Etikettengröße teilen sich ihre Entwürfe.',
  requestBottleNoSize: '{{name}} (keine Etikettengröße)',
  requestNoSize: '(keine Etikettengröße)',
  requestSend: 'Anfrage senden',
  requestSending: 'Wird gespeichert …',
  requestNeedsBrief:
    'Bitte wählen Sie einen Anlass oder beschreiben Sie die gewünschten Etiketten.',
  requestNeedsBottle: 'Wählen Sie mindestens eine Flasche.',
  requestSaved:
    'Gesendet. Claude beginnt innerhalb weniger Minuten, wenn Ihr Computer eingeschaltet ist; die Entwürfe erscheinen dann unter „Entwürfe“.',
  requestHeading: 'Anfrage vom {{date}}',
  ideaPreview: 'Wie entworfen',
  ideaStressPreview: 'Mit langen Käufertexten',
  ideaChecking: 'Wird geprüft …',
  ideaCheckFailed: 'Dieser Entwurf konnte nicht geprüft werden: {{details}}',
  ideaPassed: 'Alle Prüfungen bestanden',
  ideaFailed: 'Nicht bestandene Prüfungen: {{count}}',
  ideaTechnical: 'Technische Details',
  ideaIssueSchema: 'Die Entwurfsdatei ist ungültig',
  ideaIssueLabelSize: 'Nicht die Etikettengröße, für die sie entworfen wurde',
  ideaIssueTemplateId: 'Der Entwurf gehört nicht zu dieser Idee',
  ideaIssueImage: 'Enthält ein Bild (in Entwürfen nicht erlaubt)',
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
  ideaShowOnBottle: 'Auf der Flasche zeigen',
  ideaHideBottle: 'Flasche ausblenden',
  ideaName: 'Name der Vorlage',
  ideaBottles: 'Zu diesen Flaschen hinzufügen',
  ideaResized:
    '{{name}}: entworfen für {{size}}, das Etikett der Flasche ist jetzt {{now}}. Lassen Sie den Entwurf ändern, um ihn in der neuen Größe zu erhalten.',
  ideaNoFittingBottle: 'Keine Flasche hat mehr diese Etikettengröße.',
  ideaReplaceAsk: 'Die neue Version und das Etikett in Ihrem Shop',
  ideaReplace: '„{{name}}“ ersetzen',
  ideaKeepBoth: 'Beide behalten: als zweite Vorlage hinzufügen',
  ideaReplaceHint:
    'Käufer sehen die neue Version sofort bei: {{bottles}}. Der Platz in der Reihenfolge und die Verkaufszahlen bleiben.',
  ideaReplaceNowhere: 'Zurzeit bietet keine Flasche diese Vorlage an.',
  ideaReplaceChanged:
    'Sie haben diese Vorlage seitdem im Designer geändert. Bitte prüfen Sie, ob die neue Version Ihre Änderungen enthält.',
  ideaReplaceConfirm: 'Übernehmen und ersetzen',
  ideaStillOffered: 'Das jetzige Etikett bleibt im Shop, bis Sie die neue Version annehmen.',
  ideaCannotApprove:
    'Nur ein Entwurf, der alle Prüfungen besteht, kann übernommen werden. Lassen Sie ihn stattdessen ändern.',
  ideaNeedsBottle: 'Wählen Sie mindestens eine Flasche.',
  ideaSaving: 'Wird gespeichert …',
  ideaApproved: 'Übernommen am {{date}}.',
  ideaRevisionRequested: 'Änderung erbeten am {{date}}: {{comment}}',
  ideaRejected: 'Verworfen am {{date}}: {{comment}}',
  ideaDelete: 'Löschen',
  ideaDeleteHint:
    'Der Entwurf wird endgültig aus dem Shop gelöscht, mit seinen früheren Versionen und der Unterhaltung. Claude weiß dann nicht mehr, warum Sie ihn verworfen haben, und schlägt vielleicht wieder etwas Ähnliches vor.',
  ideaDeleteConfirm: 'Ja, endgültig löschen',
  ideaDeleting: 'Wird gelöscht …',
  ideaDeleted: '„{{name}}“ wurde gelöscht.',
  ideaDeleteFailed: 'Der Entwurf konnte nicht gelöscht werden: {{details}}',
  ideaNotLinked:
    'Die Vorlage „{{name}}“ wurde angelegt, aber {{bottles}} hat sie nicht übernommen. Bieten Sie sie dort unter „Vorlagen“ an.',
  ideaDecisionFailed:
    'Die Vorlage wurde hinzugefügt, aber die Entscheidung konnte nicht gespeichert werden: {{details}}',
  recreate: 'Für andere Flaschen übernehmen',
  recreateHint:
    'Claude ordnet diesen Entwurf für jede gewählte Etikettengröße neu an. Flaschen mit derselben Etikettengröße teilen sich ein Etikett.',
  recreateNone:
    'Keine andere Flasche hat eine andere Etikettengröße. Flaschen mit dieser Größe können die Vorlage unverändert nutzen (unter „Vorlagen“ anbieten).',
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
  sections: 'Bereiche',
  tabTemplates: 'Vorlagen',
  tabIdeas: 'Entwürfe',
  tabOrders: 'Bestellungen',
  tabSettings: 'Einstellungen',
  backToTemplates: 'Zurück zu den Vorlagen',
  backToIdeas: 'Zurück zu den Entwürfen',
  backToReview: 'Zurück zur Prüfung',
  newFor: 'Neue Vorlage für:',
  offeredOn: 'Angeboten bei',
  occasion: 'Anlass',
  occasionSaved: 'Kunden finden „{{name}}“ jetzt unter „{{occasion}}“.',
  occasionFailed:
    'Der Anlass wurde nicht gespeichert. Die Definition „Label template“ braucht ein Feld „Occasion“ (Schlüssel occasion, einzeiliger Text): Einstellungen → Metafelder und Metaobjekte → Label template. Shopify meldet: {{details}}',
  filterAll: 'Alle',
  noBottle: 'Noch keine Flasche',
  galleryNone: 'Keine Vorlage passt. Wählen Sie eine andere Flasche oder einen anderen Anlass.',
  templatesFailed: 'Die Vorlagen Ihres Shops konnten nicht geladen werden: {{details}}',
  openTemplate: '{{name}} öffnen',
  brokenTemplate: 'Diese Vorlage ist kein gültiges Design. Nehmen Sie sie von ihren Flaschen.',
  stateOffered: 'Im Angebot, {{size}}',
  stateReady: 'Nicht im Angebot, {{size}}',
  stateMissing: 'Noch keine Fassung in {{size}}',
  stateBroken: 'Kann nicht angeboten werden',
  offer: 'Anbieten',
  takeOff: 'Wegnehmen',
  recreateOne: 'Neu anlegen',
  adjust: 'Anpassen',
  editDesign: 'Design bearbeiten',
  editDesignSize: 'Design bearbeiten ({{size}})',
  copyTemplate: 'Als neue Vorlage kopieren',
  copyFor: 'Kopie für:',
  copyName: '{{name}}, Kopie',
  chosenTemplates: 'Gewählte Vorlagen',
  chosen_one: '{{count}} Vorlage gewählt',
  chosen_other: '{{count}} Vorlagen gewählt',
  offerOn: 'Anbieten bei:',
  clear: 'Auswahl aufheben',
  offeredOne: 'Jetzt im Angebot bei {{bottle}}: {{name}}',
  offeredMany: '{{count}} Vorlagen sind jetzt im Angebot bei {{bottle}}.',
  offeredAlready: 'Bereits im Angebot bei {{bottle}}.',
  takenOff: 'Nicht mehr im Angebot bei {{bottle}}: {{name}}. Die Vorlage bleibt unter „Vorlagen“.',
  chooseFor:
    'Haken Sie die Vorlagen für {{bottle}} an und wählen Sie dann unten in der Leiste „{{bottle}}“.',
  bottlesIntro: 'Was Kunden bei jeder Flasche sehen, in dieser Reihenfolge.',
  addTemplates: 'Vorlagen hinzufügen',
  tooMany: 'Diese Flasche hat {{number}} Vorlagen. Kunden sehen nur die ersten {{max}} davon.',
  moveFront: 'Ganz nach vorn',
  moveLeft: 'Nach links',
  moveRight: 'Nach rechts',
  orderHint: 'Ziehen Sie eine Vorlage an einen anderen Platz oder nutzen Sie ihre Pfeile.',
  showFirst: 'Zuerst zeigen:',
  shownFirst: 'Kunden sehen bei {{bottle}} jetzt zuerst: {{occasion}}',
  showAll: 'Alle {{count}} Vorlagen zeigen',
  showFewer: 'Weniger zeigen',
  reviewTitle: 'Neu anlegen für {{bottle}}',
  reviewIntro:
    'Das Etikett dieser Flasche ist {{size}} groß. Die App hat jede Vorlage neu angeordnet. Sehen Sie sie an und speichern Sie dann. Die Originale bleiben, wie sie sind.',
  reviewNone: 'Nichts mehr neu anzulegen.',
  reviewOriginal: 'Das Original, {{size}}',
  reviewNew: 'Neu, {{size}}',
  reviewPassed: 'Alle Prüfungen bestanden: Jeder Text passt und ist gut lesbar.',
  reviewUnchecked: 'Diese Fassung konnte nicht geprüft werden. Bitte sehen Sie genau hin.',
  reviewLook: 'Bitte sehen Sie genau hin:',
  reviewLower:
    'Ein Bild ist {{percent}} % niedriger als vorher: Runde Formen können gestaucht wirken.',
  reviewHigher:
    'Ein Bild ist {{percent}} % höher als vorher: Runde Formen können gestreckt wirken.',
  reviewWidth:
    'Das Etikett dieser Flasche hat eine andere Breite; das kann die App nicht selbst anordnen. Passen Sie die Vorlage im Designer an oder bitten Sie Claude.',
  reviewReady_one:
    '{{count}} weitere Vorlage hat schon diese Etikettengröße und kommt dazu: {{names}}',
  reviewReady_other:
    '{{count}} weitere Vorlagen haben schon diese Etikettengröße und kommen dazu: {{names}}',
  reviewSave_one: 'Speichern und bei {{bottle}} anbieten',
  reviewSave_other: 'Alle {{count}} speichern und bei {{bottle}} anbieten',
  askClaude: 'Lieber Claude bitten',
  askClaudeBrief:
    'Bitte erstellen Sie unsere Vorlage „{{name}}“ für diese Etikettengröße: Motiv und Farben bleiben, die Anordnung ist neu.',
  leaveOut: 'Weglassen',
  ideasNoneWaiting: 'Kein Entwurf wartet auf Sie.',
  requestSummaryNone: 'Wählen Sie mindestens eine Flasche.',
  requestSummaryEach_other: 'Für {{groups}} entstehen je {{count}} Entwürfe, zusammen {{total}}.',
  requestSummaryEach_one: 'Für {{groups}} entsteht je 1 Entwurf, zusammen {{total}}.',
  requestSummary_other: 'Für {{groups}} entstehen {{count}} Entwürfe.',
  requestSummary_one: 'Für {{groups}} entsteht 1 Entwurf.',
  requestStepCount: '3. Wie viele Entwürfe?',
  requestStepBottles: '2. Für welche Flaschen?',
  requestOccasion: 'Anlass',
  requestStepWhat: '1. Wofür sind die Etiketten?',
  macUnknown: 'Claude arbeitet auf Ihrem Computer, wenn er eingeschaltet ist.',
  macAway:
    'Ihr Computer war zuletzt am {{time}} aktiv. Claude arbeitet nur, wenn er eingeschaltet ist.',
  macRecent_other: 'Claude läuft auf Ihrem Computer, zuletzt aktiv vor {{count}} Minuten.',
  macRecent_one: 'Claude läuft auf Ihrem Computer, zuletzt aktiv vor {{count}} Minute.',
  stepMissing: 'Für {{sizes}} hat kein Entwurf die Prüfungen bestanden.',
  stepReady_other: '{{count}} Entwürfe bereit',
  stepReady_one: '1 Entwurf bereit',
  stepWorking: 'Claude arbeitet daran',
  stepSent: 'Gesendet',
  stepReadyLater: 'Entwürfe bereit',
  taskQuestion: '{{name}}: Claude beantwortet Ihre Frage.',
  taskRevision: '{{name}}: Claude macht eine neue Version.',
  draftAskHint: 'Eine Frage entscheidet nichts: Der Entwurf bleibt, wie er ist.',
  draftAskLabel: 'Ihre Frage',
  draftDiscarded: 'Verworfen am {{date}}.',
  draftDiscardSend: 'Entwurf verwerfen',
  draftDiscardHint: 'Ein Grund hilft Claude, die nächsten Entwürfe besser zu machen.',
  draftDiscardLabel: 'Warum nicht? (freiwillig)',
  draftNeedsChange: 'Bitte schreiben Sie, was Claude ändern soll.',
  draftChangeSend: 'An Claude senden',
  draftChangeLive:
    'Claude macht eine neue Version. Das Etikett bleibt in Ihrem Shop, bis Sie die neue übernehmen.',
  draftChangeHint: 'Claude macht eine neue Version und folgt dabei auch Ihrer Unterhaltung.',
  draftChangeLabel: 'Was soll Claude ändern?',
  draftAsk: 'Claude etwas fragen',
  draftDiscard: 'Verwerfen',
  draftChange: 'Ändern lassen',
  draftOptions: 'Mehr Optionen',
  draftApprovedNowhere:
    'Übernommen. Er ist jetzt eine Vorlage, noch bei keiner Flasche: Bieten Sie ihn unter „Flaschen“ an.',
  draftApprovedOn: 'Jetzt im Angebot bei {{bottles}}. Sie finden ihn unter „Flaschen“.',
  draftAddHint: 'Käufer sehen ihn dann sofort bei: {{bottles}}.',
  draftApprove: 'Übernehmen',
  draftFromRequest: 'Ihre Anfrage vom {{date}}:',
  draftNewest: 'Neueste',
  draftHistory: 'Verlauf',
  draftView: 'Ansicht',
  draftVersion: 'Version {{version}}',
  draftOpen: '{{name}} öffnen',
  draftsRequests: 'Frühere Anfragen ({{count}})',
  draftsRejected: 'Verworfen ({{count}})',
  draftsApproved: 'Im Shop ({{count}})',
  draftsWithClaude: 'Bei Claude ({{count}})',
  draftsToReview: 'Zu prüfen ({{count}})',
  printBottle: 'Für diese Flasche drucken',
};

export const adminMessages = { en, de } as const;
