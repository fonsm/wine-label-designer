// User-facing texts of the editor, German and English.
// Loaded into i18next as the "editor" namespace (see src/i18n/index.ts).

export interface EditorMessages {
  addText: string;
  defaultText: string;
  undo: string;
  redo: string;
  delete: string;
  canvasLabel: string;
  canvasHelp: string;
  /** The button that shows and hides the help under the label. */
  tips: string;
  textOnLabel: string;
  layers: string;
  noLayers: string;
  imageLayer: string;
  /** An empty photo spot in the layers. */
  photoSpotLayer: string;
  shapeLayer: string;
  emptyText: string;
  properties: string;
  position: string;
  closeProperties: string;
  fontGroups: { serif: string; 'sans-serif': string; cursive: string };
  curveHint: string;
  graphicLayer: string;
  graphics: { title: string; close: string; category: string; hint: string; hintTouch: string };
  photo: { title: string; close: string };
  /**
   * Photo spots (docs/specs/editor.md, "Photo spots"): the placeholder's text, the toolbar's
   * buttons, and the block that fills a spot.
   */
  photoSpot: {
    placeholder: string;
    add: string;
    replace: string;
    adjust: string;
    remove: string;
    title: string;
    close: string;
  };
  /** Choosing the part of a photo that fills its spot (its controls: `collar.crop…`). */
  photoCrop: { title: string; help: string; canvas: string };
  /** Photo styles (docs/specs/editor.md): the button, its panel, and the work's status. */
  style: {
    button: string;
    title: string;
    close: string;
    choices: string;
    original: string;
    udnie: string;
    sketch: string;
    ink: string;
    tip: string;
    loading: string;
    painting: string;
    unavailable: string;
  };
  useAsBackground: string;
  fields: {
    text: string;
    font: string;
    fontSize: string;
    letterSpacing: string;
    curve: string;
    color: string;
    align: string;
    verticalAlign: string;
    bold: string;
    italic: string;
    x: string;
    y: string;
    width: string;
    height: string;
    rotation: string;
    opacity: string;
    fillColor: string;
    strokeColor: string;
    strokeWidth: string;
    cornerRadius: string;
  };
  align: { left: string; center: string; right: string };
  verticalAlign: { top: string; middle: string; bottom: string };
  textToolbar: {
    label: string;
    smaller: string;
    larger: string;
    spacing: string;
    curve: string;
    effects: string;
    /** The letters on the bold, italic and colour buttons (in German F and K, as in Word). */
    boldLetter: string;
    italicLetter: string;
    colorLetter: string;
  };
  /** Text effects (docs/specs/editor.md, "Text effects"): each on or off, its colour and size. */
  effects: {
    title: string;
    close: string;
    /** The ready-made styles (textEffectStyles.ts): the group's name and each style's. */
    styles: string;
    style: {
      none: string;
      soft: string;
      sticker: string;
      retro: string;
      comic: string;
      neon: string;
    };
    /** A size; `number` writes it as the language does (0.4 or 0,4). */
    size: string;
    outline: string;
    outlineColor: string;
    outlineWidth: string;
    shadow: string;
    shadowColor: string;
    shadowOffset: string;
    shadowBlur: string;
    extrude: string;
    extrudeColor: string;
    extrudeDepth: string;
  };
  objectToolbar: {
    graphic: string;
    photo: string;
    opacity: string;
    keepRatio: string;
    fit: string;
    fits: { cover: string; contain: string; stretch: string };
    clip: string;
    clips: { rect: string; rounded: string; ellipse: string; arch: string };
  };
  shapeToolbar: {
    label: string;
    fill: string;
    fillOn: string;
    stroke: string;
    strokeOn: string;
    corners: string;
    opacity: string;
  };
  order: { title: string; forward: string; backward: string; front: string; back: string };
  labelSize: {
    title: string;
    preset: string;
    custom: string;
    width: string;
    height: string;
    range: string;
  };
  collar: {
    title: string;
    enable: string;
    hint: string;
    text: string;
    background: string;
    choices: string;
    choicesHint: string;
    none: string;
    saved: string;
    templateText: string;
    sealPhoto: string;
    sealPhotoHint: string;
    removeSealPhoto: string;
    adjustSealPhoto: string;
    cropTitle: string;
    cropHelp: string;
    cropCanvas: string;
    cropZoom: string;
    cropTurn: string;
    cropTurn90: string;
    cropCentre: string;
    cropBlurry: string;
    cropApply: string;
    cropCancel: string;
  };
  licences: string;
  licencesTitle: string;
  licencesIntro: string;
  licencesLoading: string;
  licencesFailed: string;
  licencesClose: string;
}

const en: EditorMessages = {
  addText: 'Add text',
  defaultText: 'Your text',
  undo: 'Undo',
  redo: 'Redo',
  delete: 'Delete',
  canvasLabel: 'Label',
  canvasHelp:
    'Drag elements to move them, use the handles to resize and rotate. Click a selected text again (or double-click it) to type on the label. With the keyboard: arrow keys move the selected element (Shift: 10 mm), Enter types into a selected text, Delete removes it, Ctrl+Z undoes, Ctrl+Shift+Z redoes.',
  tips: 'Tips',
  textOnLabel: 'Text on the label',
  layers: 'Layers',
  noLayers: 'No elements yet. Add text or an image.',
  imageLayer: 'Image',
  photoSpotLayer: 'Photo spot',
  shapeLayer: 'Shape',
  emptyText: 'Empty text',
  properties: 'Position',
  position: 'Position',
  closeProperties: 'Close Position',
  fields: {
    text: 'Text',
    font: 'Font',
    fontSize: 'Size (pt)',
    letterSpacing: 'Letter spacing (%)',
    curve: 'Curve (°)',
    color: 'Colour',
    align: 'Alignment',
    verticalAlign: 'Vertical alignment',
    bold: 'Bold',
    italic: 'Italic',
    x: 'X (mm)',
    y: 'Y (mm)',
    width: 'Width (mm)',
    height: 'Height (mm)',
    rotation: 'Rotation (°)',
    opacity: 'Opacity (%)',
    fillColor: 'Fill colour',
    strokeColor: 'Line colour',
    strokeWidth: 'Line width (mm)',
    cornerRadius: 'Corner radius (mm)',
  },
  align: { left: 'Left', center: 'Centre', right: 'Right' },
  verticalAlign: { top: 'Top', middle: 'Middle', bottom: 'Bottom' },
  textToolbar: {
    label: 'Text format',
    smaller: 'Smaller',
    larger: 'Larger',
    spacing: 'Letter spacing',
    curve: 'Curve',
    effects: 'Effects',
    boldLetter: 'B',
    italicLetter: 'I',
    colorLetter: 'A',
  },
  effects: {
    title: 'Effects',
    close: 'Close effects',
    styles: 'Ready-made styles',
    style: {
      none: 'None',
      soft: 'Soft',
      sticker: 'Sticker',
      retro: 'Retro',
      comic: 'Comic',
      neon: 'Neon',
    },
    size: '{{value, number}} mm',
    outline: 'Outline',
    outlineColor: 'Outline colour',
    outlineWidth: 'Width',
    shadow: 'Shadow',
    shadowColor: 'Shadow colour',
    shadowOffset: 'Distance',
    shadowBlur: 'Softness',
    extrude: '3D block',
    extrudeColor: 'Block colour',
    extrudeDepth: 'Depth',
  },
  objectToolbar: {
    graphic: 'Graphic',
    photo: 'Photo',
    opacity: 'Opacity',
    keepRatio: 'Keep proportions',
    fit: 'Fit in its box',
    fits: { cover: 'Fill the box (crop)', contain: 'Show all of it', stretch: 'Stretch' },
    clip: 'Photo shape',
    clips: { rect: 'Rectangle', rounded: 'Rounded corners', ellipse: 'Oval', arch: 'Arch' },
  },
  shapeToolbar: {
    label: 'Shape',
    fill: 'Fill',
    fillOn: 'Fill the shape',
    stroke: 'Line',
    strokeOn: 'Show the line',
    corners: 'Rounded corners',
    opacity: 'Opacity',
  },
  order: {
    title: 'Layer order',
    forward: 'Forward',
    backward: 'Backward',
    front: 'To front',
    back: 'To back',
  },
  labelSize: {
    title: 'Label size',
    preset: '{{width}} × {{height}} mm',
    custom: 'Custom size',
    width: 'Label width (mm)',
    height: 'Label height (mm)',
    range:
      'Each side between {{min}} and {{max}} mm. Elements keep their place relative to the centre.',
  },
  collar: {
    title: 'Collar label',
    enable: 'Add a collar label',
    hint: 'A band around the neck, printed with your label. It starts with your label’s text and colours.',
    text: 'Collar text',
    background: 'Collar background colour',
    choices: 'Choose a collar label',
    choicesHint:
      'A band around the neck, printed with your label. You can change its texts and colour.',
    none: 'No collar label',
    saved: 'Your collar label',
    templateText: 'Collar text {{number}}',
    sealPhoto: 'Photo in the seal',
    sealPhotoHint: 'Your photo fills the round seal; the shop’s design stays on top of it.',
    removeSealPhoto: 'Remove photo',
    adjustSealPhoto: 'Adjust photo',
    cropTitle: 'Fit the photo into the seal',
    cropHelp:
      'Drag the photo to move it (or use the arrow keys), zoom in and turn it. Only what lies inside the circle is printed.',
    cropCanvas: 'The photo in the circle',
    cropZoom: 'Zoom',
    cropTurn: 'Turn (°)',
    cropTurn90: 'Turn 90°',
    cropCentre: 'Centre',
    cropBlurry: 'At this zoom the photo may look blurry in print.',
    cropApply: 'Apply',
    cropCancel: 'Cancel',
  },
  fontGroups: { serif: 'Serif', 'sans-serif': 'Sans serif', cursive: 'Script and handwriting' },
  curveHint:
    'A curved text is one line: 90° arches it up, −90° bends it down, 360° makes a circle.',
  graphicLayer: 'Graphic',
  graphics: {
    title: 'Graphics',
    close: 'Close Graphics',
    category: 'Kind of graphic',
    hint: 'Drag a graphic onto the label, or choose it to place it in the middle.',
    hintTouch: 'Tap a graphic to place it in the middle of the label.',
  },
  photo: { title: 'Photo', close: 'Close Photo' },
  photoSpot: {
    placeholder: 'Upload your photo',
    add: 'Add photo',
    replace: 'Replace photo',
    adjust: 'Adjust photo',
    remove: 'Remove photo (keep its place)',
    title: 'Your photo',
    close: 'Close Your photo',
  },
  photoCrop: {
    title: 'Choose the part of your photo',
    help: 'Drag the photo to move it (or use the arrow keys), zoom in and turn it. The bright part goes on your label.',
    canvas: 'Your photo in its shape on the label',
  },
  style: {
    button: 'Filter',
    title: 'Filter',
    close: 'Close Filter',
    choices: 'Filter for the photo',
    original: 'Original',
    udnie: 'Udnie',
    sketch: 'Sketch',
    ink: 'Ink',
    tip: 'Works best with sharp, well-lit photos.',
    loading: 'Loading the filter …',
    painting: 'Applying the filter …',
    unavailable: 'This filter is not available right now.',
  },
  useAsBackground: 'Use as background',
  licences: 'Licences',
  licencesTitle: 'Third-party software and fonts',
  licencesIntro:
    'This app is built with the following open-source software and fonts. Their licences ask for these notices to be shown.',
  licencesLoading: 'Loading the notices…',
  licencesFailed: 'The notices could not be loaded. Check the connection and try again.',
  licencesClose: 'Close',
};

const de: EditorMessages = {
  addText: 'Text hinzufügen',
  defaultText: 'Ihr Text',
  undo: 'Rückgängig',
  redo: 'Wiederholen',
  delete: 'Löschen',
  canvasLabel: 'Etikett',
  canvasHelp:
    'Ziehen Sie Elemente, um sie zu verschieben. Mit den Anfassern ändern Sie Größe und Drehung. Klicken Sie einen ausgewählten Text noch einmal an (oder doppelt), um direkt auf dem Etikett zu schreiben. Mit der Tastatur: Pfeiltasten verschieben das ausgewählte Element (Umschalt: 10 mm), die Eingabetaste schreibt in einen ausgewählten Text, Entf löscht es, Strg+Z macht rückgängig, Strg+Umschalt+Z wiederholt.',
  tips: 'Tipps',
  textOnLabel: 'Text auf dem Etikett',
  layers: 'Ebenen',
  noLayers: 'Noch keine Elemente. Fügen Sie Text oder ein Bild hinzu.',
  imageLayer: 'Bild',
  photoSpotLayer: 'Fotoplatz',
  shapeLayer: 'Form',
  emptyText: 'Leerer Text',
  properties: 'Position',
  position: 'Position',
  closeProperties: 'Position schließen',
  fields: {
    text: 'Text',
    font: 'Schriftart',
    fontSize: 'Größe (pt)',
    letterSpacing: 'Laufweite (%)',
    curve: 'Bogen (°)',
    color: 'Farbe',
    align: 'Ausrichtung',
    verticalAlign: 'Vertikale Ausrichtung',
    bold: 'Fett',
    italic: 'Kursiv',
    x: 'X (mm)',
    y: 'Y (mm)',
    width: 'Breite (mm)',
    height: 'Höhe (mm)',
    rotation: 'Drehung (°)',
    opacity: 'Deckkraft (%)',
    fillColor: 'Füllfarbe',
    strokeColor: 'Linienfarbe',
    strokeWidth: 'Linienstärke (mm)',
    cornerRadius: 'Eckenradius (mm)',
  },
  align: { left: 'Links', center: 'Zentriert', right: 'Rechts' },
  verticalAlign: { top: 'Oben', middle: 'Mitte', bottom: 'Unten' },
  textToolbar: {
    label: 'Textformat',
    smaller: 'Kleiner',
    larger: 'Größer',
    spacing: 'Laufweite',
    curve: 'Bogen',
    effects: 'Effekte',
    boldLetter: 'F',
    italicLetter: 'K',
    colorLetter: 'A',
  },
  effects: {
    title: 'Effekte',
    close: 'Effekte schließen',
    styles: 'Fertige Stile',
    style: {
      none: 'Ohne',
      soft: 'Sanft',
      sticker: 'Sticker',
      retro: 'Retro',
      comic: 'Comic',
      neon: 'Neon',
    },
    size: '{{value, number}} mm',
    outline: 'Kontur',
    outlineColor: 'Konturfarbe',
    outlineWidth: 'Stärke',
    shadow: 'Schatten',
    shadowColor: 'Schattenfarbe',
    shadowOffset: 'Abstand',
    shadowBlur: 'Weichheit',
    extrude: '3D-Block',
    extrudeColor: 'Blockfarbe',
    extrudeDepth: 'Tiefe',
  },
  objectToolbar: {
    graphic: 'Grafik',
    photo: 'Foto',
    opacity: 'Deckkraft',
    keepRatio: 'Seitenverhältnis beibehalten',
    fit: 'Einpassen in den Rahmen',
    fits: { cover: 'Rahmen füllen (zuschneiden)', contain: 'Ganz zeigen', stretch: 'Strecken' },
    clip: 'Fotoform',
    clips: {
      rect: 'Rechteck',
      rounded: 'Abgerundete Ecken',
      ellipse: 'Oval',
      arch: 'Rundbogen',
    },
  },
  shapeToolbar: {
    label: 'Form',
    fill: 'Füllung',
    fillOn: 'Form füllen',
    stroke: 'Linie',
    strokeOn: 'Linie zeigen',
    corners: 'Abgerundete Ecken',
    opacity: 'Deckkraft',
  },
  order: {
    title: 'Ebenenreihenfolge',
    forward: 'Nach vorne',
    backward: 'Nach hinten',
    front: 'Ganz nach vorne',
    back: 'Ganz nach hinten',
  },
  labelSize: {
    title: 'Etikettengröße',
    preset: '{{width}} × {{height}} mm',
    custom: 'Eigene Größe',
    width: 'Etikettenbreite (mm)',
    height: 'Etikettenhöhe (mm)',
    range: 'Jede Seite zwischen {{min}} und {{max}} mm. Elemente behalten ihre Lage zur Mitte.',
  },
  collar: {
    title: 'Halsetikett',
    enable: 'Halsetikett hinzufügen',
    hint: 'Ein Band um den Flaschenhals, gedruckt mit Ihrem Etikett. Es übernimmt Text und Farben Ihres Etiketts.',
    text: 'Text des Halsetiketts',
    background: 'Hintergrundfarbe des Halsetiketts',
    choices: 'Halsetikett wählen',
    choicesHint:
      'Ein Band um den Flaschenhals, gedruckt mit Ihrem Etikett. Texte und Farbe können Sie ändern.',
    none: 'Kein Halsetikett',
    saved: 'Ihr Halsetikett',
    templateText: 'Text {{number}} des Halsetiketts',
    sealPhoto: 'Foto im Siegel',
    sealPhotoHint: 'Ihr Foto füllt das runde Siegel; die Gestaltung des Shops liegt darüber.',
    removeSealPhoto: 'Foto entfernen',
    adjustSealPhoto: 'Foto anpassen',
    cropTitle: 'Foto in das Siegel einpassen',
    cropHelp:
      'Ziehen Sie das Foto, um es zu verschieben (oder mit den Pfeiltasten), vergrößern und drehen Sie es. Gedruckt wird nur, was im Kreis liegt.',
    cropCanvas: 'Das Foto im Kreis',
    cropZoom: 'Vergrößern',
    cropTurn: 'Drehen (°)',
    cropTurn90: 'Um 90° drehen',
    cropCentre: 'Mittig',
    cropBlurry: 'So stark vergrößert kann das Foto im Druck unscharf wirken.',
    cropApply: 'Übernehmen',
    cropCancel: 'Abbrechen',
  },
  fontGroups: {
    serif: 'Serifenschriften',
    'sans-serif': 'Serifenlose Schriften',
    cursive: 'Schreib- und Handschriften',
  },
  curveHint:
    'Ein Text im Bogen steht in einer Zeile: 90° wölbt ihn nach oben, −90° nach unten, 360° ergibt einen Kreis.',
  graphicLayer: 'Grafik',
  graphics: {
    title: 'Grafiken',
    close: 'Grafiken schließen',
    category: 'Art der Grafik',
    hint: 'Ziehen Sie eine Grafik auf das Etikett, oder wählen Sie sie, um sie in die Mitte zu setzen.',
    hintTouch: 'Tippen Sie auf eine Grafik, um sie in die Mitte des Etiketts zu setzen.',
  },
  photo: { title: 'Foto', close: 'Foto schließen' },
  photoSpot: {
    placeholder: 'Foto hochladen',
    add: 'Foto hinzufügen',
    replace: 'Foto ersetzen',
    adjust: 'Foto anpassen',
    remove: 'Foto entfernen (Platz bleibt)',
    title: 'Ihr Foto',
    close: 'Ihr Foto schließen',
  },
  photoCrop: {
    title: 'Bildausschnitt wählen',
    help: 'Ziehen Sie das Foto, um es zu verschieben (oder mit den Pfeiltasten), vergrößern und drehen Sie es. Der helle Teil kommt auf Ihr Etikett.',
    canvas: 'Ihr Foto in seiner Form auf dem Etikett',
  },
  style: {
    button: 'Filter',
    title: 'Filter',
    close: 'Filter schließen',
    choices: 'Filter für das Foto',
    original: 'Original',
    udnie: 'Udnie',
    sketch: 'Skizze',
    ink: 'Tusche',
    tip: 'Am besten mit scharfen, gut ausgeleuchteten Fotos.',
    loading: 'Filter wird geladen …',
    painting: 'Filter wird angewendet …',
    unavailable: 'Dieser Filter ist gerade nicht verfügbar.',
  },
  useAsBackground: 'Als Hintergrund verwenden',
  licences: 'Lizenzen',
  licencesTitle: 'Software und Schriften von Dritten',
  licencesIntro:
    'Diese App ist mit der folgenden Open-Source-Software und diesen Schriften gebaut. Deren Lizenzen verlangen, dass diese Hinweise gezeigt werden.',
  licencesLoading: 'Die Hinweise werden geladen …',
  licencesFailed:
    'Die Hinweise konnten nicht geladen werden. Prüfen Sie die Verbindung und versuchen Sie es erneut.',
  licencesClose: 'Schließen',
};

export const editorMessages = { en, de } as const;
