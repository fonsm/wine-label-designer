import type { GraphicCategory } from './library';

export interface GraphicsMessages {
  categories: Record<GraphicCategory, string>;
  /** Each graphic's name: shown to screen readers, in the layer list and on hover. */
  names: Record<string, string>;
}

const en: GraphicsMessages = {
  categories: {
    frames: 'Frames',
    ornaments: 'Ornaments and lines',
    emblems: 'Seals and emblems',
    nature: 'Nature and animals',
    occasions: 'Occasions',
    backgrounds: 'Backgrounds',
    shop: 'From the shop',
  },
  names: {
    'frame-classic': 'Classic frame',
    'frame-oval': 'Oval frame',
    'divider-diamond': 'Line with diamond',
    'divider-flourish': 'Flourish',
    'seal-ring': 'Seal ring',
    laurel: 'Laurel wreath',
    grapes: 'Grapes',
    'lucide-tree-pine': 'Fir tree',
    'twemoji-monkey': 'Monkey',
    'lucide-wine': 'Wine glass',
    'lucide-heart': 'Heart',
    'twemoji-party-popper': 'Party popper',
    'twemoji-bottle-cork': 'Bottle with popping cork',
    'background-pinstripe': 'Pinstripes',
    'fir-branch': 'Fir branch',
    'fir-tree-layered': 'Layered fir tree',
    'berry-sprig': 'Berry sprig',
    'star-brush': 'Painted star',
    'star-cookie': 'Star cookie',
    'olive-branch': 'Olive branch',
    'eucalyptus-sprig': 'Eucalyptus sprig',
    'wildflower-stem': 'Wildflower',
    'dove-olive': 'Dove with olive twig',
    'champagne-toast': 'Champagne toast',
    'wedding-rings': 'Wedding rings',
    'petals-scatter': 'Scattered petals',
    'wreath-round': 'Round wreath',
    'festoon-bows': 'Festoon with bows',
    'medallion-laurel': 'Laurel medallion',
    'engraved-rosette': 'Engraved rosette',
    'rosebud-scroll-border': 'Rosebud scroll border',
  },
};

const de: GraphicsMessages = {
  categories: {
    frames: 'Rahmen',
    ornaments: 'Ornamente und Linien',
    emblems: 'Siegel und Embleme',
    nature: 'Natur und Tiere',
    occasions: 'Anlässe',
    backgrounds: 'Hintergründe',
    shop: 'Aus dem Shop',
  },
  names: {
    'frame-classic': 'Klassischer Rahmen',
    'frame-oval': 'Ovaler Rahmen',
    'divider-diamond': 'Linie mit Raute',
    'divider-flourish': 'Schnörkel',
    'seal-ring': 'Siegelring',
    laurel: 'Lorbeerkranz',
    grapes: 'Weintrauben',
    'lucide-tree-pine': 'Tannenbaum',
    'twemoji-monkey': 'Affe',
    'lucide-wine': 'Weinglas',
    'lucide-heart': 'Herz',
    'twemoji-party-popper': 'Konfettibombe',
    'twemoji-bottle-cork': 'Flasche mit knallendem Korken',
    'background-pinstripe': 'Nadelstreifen',
    'fir-branch': 'Tannenzweig',
    'fir-tree-layered': 'Tannenbaum',
    'berry-sprig': 'Beerenzweig',
    'star-brush': 'Gemalter Stern',
    'star-cookie': 'Sternplätzchen',
    'olive-branch': 'Olivenzweig',
    'eucalyptus-sprig': 'Eukalyptuszweig',
    'wildflower-stem': 'Wildblume',
    'dove-olive': 'Taube mit Olivenzweig',
    'champagne-toast': 'Anstoßen mit Sekt',
    'wedding-rings': 'Eheringe',
    'petals-scatter': 'Blütenblätter',
    'wreath-round': 'Runder Kranz',
    'festoon-bows': 'Girlande mit Schleifen',
    'medallion-laurel': 'Lorbeer-Medaillon',
    'engraved-rosette': 'Gestochene Rosette',
    'rosebud-scroll-border': 'Rosenknospen-Bordüre',
  },
};

export const graphicsMessages = { en, de } as const;
