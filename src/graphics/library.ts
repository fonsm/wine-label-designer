// The built-in graphics library (decided by the project owner, 2026-12-04): drawings shipped
// with the app (src/graphics/svg/<id>.svg), chosen and checked by us, each with an entry in
// LICENSES.md. There is no SVG upload (AGENTS.md). Designs store only a graphic's id and its
// colour. Ids are never renamed or removed, so saved designs keep their graphics.
import { shopFileUrl } from '../util/shopFile';

export const GRAPHIC_CATEGORIES = [
  'frames',
  'ornaments',
  'emblems',
  'shapes',
  'nature',
  'occasions',
  'wine',
  'love',
  'birthday',
  'christmas',
  'newyear',
  'easter',
  'backgrounds',
  'patterns',
] as const;

/** The built-in kinds, and "shop": the shop's own graphics (AGENTS.md, "Shop graphics"). */
export type GraphicCategory = (typeof GRAPHIC_CATEGORIES)[number] | 'shop';

export interface GraphicInfo {
  id: string;
  category: GraphicCategory;
  /** "one": drawn in currentColor, any colour can be chosen. "multi": keeps its own colours. */
  colors: 'one' | 'multi';
  /**
   * Where it goes when added: "object" in the middle (or where it is dropped), "frame" inside
   * the safe margin, "background" over the whole label with bleed, behind everything.
   */
  placement: 'object' | 'frame' | 'background';
  /** The first colour of a one-colour graphic. */
  defaultColor?: string;
}

/** The drag data type of a graphic dragged from the gallery onto the label (its id). */
export const GRAPHIC_DRAG_TYPE = 'application/x-wine-label-graphic';

/** Largest file in the library (the library tests check every file). */
export const MAX_GRAPHIC_BYTES = 40_000;

const BORDEAUX = '#6b1d2f';
const GOLD = '#8a6d3b';

/**
 * The icon pack (decided by the project owner, 2026-12-17): 170 icons for six occasions, chosen
 * through Iconify from sets whose licence we may use. Fine lines from Tabler Icons (MIT) and
 * Lucide (ISC), drawn with a 1.5 line; silhouettes from Game Icons (CC BY 3.0, each credited to
 * its artist in LICENSES.md). Each occasion is a gallery category; its icons start in its colour.
 */
const ICON_PACK: readonly {
  category: GraphicCategory;
  color: string;
  ids: readonly string[];
}[] = [
  {
    category: 'wine',
    color: BORDEAUX,
    ids: [
      'tabler-glass-full',
      'tabler-glass-champagne',
      'tabler-bottle',
      'lucide-bottle-wine',
      'tabler-barrel',
      'tabler-grape',
      'lucide-grape',
      'lucide-martini',
      'tabler-glass-cocktail',
      'tabler-cheese',
      'tabler-tools-kitchen-2',
      'tabler-plant-2',
      'tabler-leaf',
      'tabler-sun',
      'game-icons-wine-bottle',
      'game-icons-wine-glass',
      'game-icons-glass-celebration',
      'game-icons-champagne-cork',
      'game-icons-corkscrew',
      'game-icons-barrel',
      'game-icons-cellar-barrels',
      'game-icons-vine-leaf',
      'game-icons-curling-vines',
      'game-icons-vines',
      'game-icons-vine-flower',
      'game-icons-martini',
      'game-icons-brandy-bottle',
      'game-icons-heart-bottle',
    ],
  },
  {
    category: 'love',
    color: '#a26769',
    ids: [
      'tabler-heart',
      'tabler-hearts',
      'tabler-rings',
      'tabler-diamond',
      'tabler-plane',
      'tabler-plane-tilt',
      'tabler-luggage',
      'tabler-beach',
      'lucide-tree-palm',
      'lucide-sunset',
      'lucide-sunrise',
      'lucide-rose',
      'lucide-hand-heart',
      'tabler-heart-handshake',
      'tabler-mail-heart',
      'tabler-map-heart',
      'tabler-camera-heart',
      'tabler-calendar-heart',
      'game-icons-diamond-ring',
      'game-icons-engagement-ring',
      'game-icons-linked-rings',
      'game-icons-lovers',
      'game-icons-love-letter',
      'game-icons-lips',
      'game-icons-hearts',
      'game-icons-heart-wings',
      'game-icons-crowned-heart',
      'game-icons-nested-hearts',
      'game-icons-opposite-hearts',
      'game-icons-dove',
      'game-icons-freedom-dove',
      'game-icons-cupidon-arrow',
      'game-icons-palm-tree',
      'game-icons-island',
      'game-icons-airplane',
      'game-icons-commercial-airplane',
      'game-icons-sunset',
      'game-icons-rose',
      'game-icons-heart-necklace',
    ],
  },
  {
    category: 'birthday',
    color: GOLD,
    ids: [
      'tabler-cake',
      'lucide-cake-slice',
      'lucide-cupcake',
      'tabler-gift',
      'tabler-gift-open',
      'tabler-balloon',
      'tabler-confetti',
      'lucide-party-popper',
      'tabler-candle',
      'tabler-crown',
      'tabler-candy',
      'tabler-lollipop',
      'tabler-cookie',
      'tabler-air-balloon',
      'game-icons-cake-slice',
      'game-icons-cupcake',
      'game-icons-stairs-cake',
      'game-icons-present',
      'game-icons-balloons',
      'game-icons-party-popper',
      'game-icons-party-hat',
      'game-icons-party-flags',
      'game-icons-candles',
      'game-icons-candle-light',
      'game-icons-crown',
      'game-icons-laurel-crown',
      'game-icons-spiral-lollipop',
      'game-icons-air-balloon',
    ],
  },
  {
    category: 'christmas',
    color: '#2f5d3a',
    ids: [
      'tabler-christmas-tree',
      'tabler-christmas-ball',
      'tabler-snowflake',
      'tabler-snowman',
      'tabler-sleigh',
      'tabler-sock',
      'tabler-deer',
      'tabler-bell-ringing',
      'lucide-candy-cane',
      'tabler-star',
      'tabler-laurel-wreath',
      'tabler-cookie-man',
      'tabler-bell',
      'game-icons-pine-tree',
      'game-icons-snowflake-1',
      'game-icons-snowflake-2',
      'game-icons-snowman',
      'game-icons-santa-hat',
      'game-icons-gingerbread-man',
      'game-icons-candy-canes',
      'game-icons-ringing-bell',
      'game-icons-socks',
      'game-icons-deer-head',
      'game-icons-deer',
      'game-icons-angel-wings',
      'game-icons-fireplace',
    ],
  },
  {
    category: 'newyear',
    color: GOLD,
    ids: [
      'tabler-sparkles',
      'tabler-clock-12',
      'tabler-hourglass',
      'tabler-clover',
      'tabler-horseshoe',
      'tabler-pig',
      'tabler-rocket',
      'tabler-mushroom',
      'tabler-bug',
      'lucide-sparkles',
      'tabler-calendar-star',
      'game-icons-firework-rocket',
      'game-icons-sparkles',
      'game-icons-clover',
      'game-icons-horseshoe',
      'game-icons-pig',
      'game-icons-hourglass',
      'game-icons-alarm-clock',
      'game-icons-clock-tower',
      'game-icons-cuckoo-clock',
      'game-icons-ladybug',
      'game-icons-mushroom',
    ],
  },
  {
    category: 'easter',
    color: '#6b7a45',
    ids: [
      'tabler-egg',
      'tabler-egg-cracked',
      'tabler-eggs',
      'lucide-rabbit',
      'tabler-carrot',
      'tabler-butterfly',
      'tabler-flower',
      'lucide-flower-2',
      'tabler-basket',
      'lucide-bird',
      'tabler-feather',
      'tabler-plant',
      'tabler-cross',
      'game-icons-easter-egg',
      'game-icons-egg-clutch',
      'game-icons-nest-eggs',
      'game-icons-rabbit',
      'game-icons-rabbit-head',
      'game-icons-chicken',
      'game-icons-carrot',
      'game-icons-butterfly',
      'game-icons-butterfly-flower',
      'game-icons-flowers',
      'game-icons-sheep',
      'game-icons-basket',
      'game-icons-nest-birds',
      'game-icons-dandelion-flower',
    ],
  },
];

export const GRAPHICS: readonly GraphicInfo[] = [
  {
    id: 'frame-classic',
    category: 'frames',
    colors: 'one',
    placement: 'frame',
    defaultColor: GOLD,
  },
  { id: 'frame-oval', category: 'frames', colors: 'one', placement: 'frame', defaultColor: GOLD },
  {
    id: 'divider-diamond',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'divider-flourish',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'seal-ring',
    category: 'emblems',
    colors: 'one',
    placement: 'object',
    defaultColor: BORDEAUX,
  },
  { id: 'laurel', category: 'emblems', colors: 'one', placement: 'object', defaultColor: GOLD },
  { id: 'grapes', category: 'nature', colors: 'one', placement: 'object', defaultColor: BORDEAUX },
  {
    id: 'lucide-tree-pine',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#2f5d3a',
  },
  { id: 'twemoji-monkey', category: 'nature', colors: 'multi', placement: 'object' },
  {
    id: 'lucide-wine',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: BORDEAUX,
  },
  {
    id: 'lucide-heart',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: '#b3261e',
  },
  { id: 'twemoji-party-popper', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'twemoji-bottle-cork', category: 'occasions', colors: 'multi', placement: 'object' },
  {
    id: 'background-pinstripe',
    category: 'backgrounds',
    colors: 'one',
    placement: 'background',
    defaultColor: '#e6dccb',
  },
  // Drawn for this app (2026-12-16, label studio; kept in the library by the owner).
  {
    id: 'fir-branch',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#6f8f5a',
  },
  { id: 'fir-tree-layered', category: 'nature', colors: 'multi', placement: 'object' },
  { id: 'berry-sprig', category: 'nature', colors: 'multi', placement: 'object' },
  {
    id: 'star-brush',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: '#f2df72',
  },
  { id: 'star-cookie', category: 'occasions', colors: 'multi', placement: 'object' },
  // Public-domain and CC0 ornaments from Wikimedia Commons (2026-12-17, resource pack), cleaned.
  {
    id: 'frame-nouveau-leaves',
    category: 'frames',
    colors: 'one',
    placement: 'frame',
    defaultColor: GOLD,
  },
  {
    id: 'frame-jugendstil',
    category: 'frames',
    colors: 'one',
    placement: 'frame',
    defaultColor: GOLD,
  },
  {
    id: 'frame-ornate-oval',
    category: 'frames',
    colors: 'one',
    placement: 'frame',
    defaultColor: GOLD,
  },
  {
    id: 'frame-two-panels',
    category: 'frames',
    colors: 'one',
    placement: 'frame',
    defaultColor: GOLD,
  },
  {
    id: 'divider-floral-dash',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'divider-victorian',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'divider-nouveau',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'corner-flourish',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'ribbon-banner',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'doves-wreath',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'doves-pair',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'rose-stem',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#a26769',
  },
  {
    id: 'ivy-vignette',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#5d6b3d',
  },
  // Traced from public-domain museum prints (2026-12-17, resource pack): open access, CC0.
  {
    id: 'medallion-laurel',
    category: 'frames',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'engraved-rosette',
    category: 'emblems',
    colors: 'one',
    placement: 'object',
    defaultColor: GOLD,
  },
  {
    id: 'rosebud-scroll-border',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: '#5d6b3d',
  },
  // The wedding set, drawn for this app (2026-12-17, resource pack chosen by the owner).
  {
    id: 'olive-branch',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#6b7a45',
  },
  {
    id: 'eucalyptus-sprig',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#6f8f84',
  },
  {
    id: 'wildflower-stem',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#a26769',
  },
  {
    id: 'dove-olive',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: '#8a6d3b',
  },
  {
    id: 'champagne-toast',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: '#8a6d3b',
  },
  {
    id: 'wedding-rings',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: '#8a6d3b',
  },
  {
    id: 'petals-scatter',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: '#c98a8a',
  },
  {
    id: 'wreath-round',
    category: 'emblems',
    colors: 'one',
    placement: 'object',
    defaultColor: '#6b7a45',
  },
  {
    id: 'festoon-bows',
    category: 'ornaments',
    colors: 'one',
    placement: 'object',
    defaultColor: '#8a6d3b',
  },
  ...ICON_PACK.flatMap(({ category, color, ids }) =>
    ids.map((id): GraphicInfo => ({
      id,
      category,
      colors: 'one',
      placement: 'object',
      defaultColor: color,
    })),
  ),
  // The modern set drawn for the app (2026-12-18), for the contemporary look.
  {
    id: 'shape-blob',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#c8553d',
  },
  {
    id: 'shape-pebble',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#8fa68a',
  },
  {
    id: 'shape-arch',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#f1b9a6',
  },
  {
    id: 'shape-rainbow',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#c8553d',
  },
  {
    id: 'sun-rays',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#f2b441',
  },
  {
    id: 'sun-rising',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#f2b441',
  },
  {
    id: 'sparkles-trio',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#f2b441',
  },
  {
    id: 'squiggle-line',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#2e4a3b',
  },
  {
    id: 'cutout-flower',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#c8553d',
  },
  {
    id: 'cutout-leaf',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#8fa68a',
  },
  {
    id: 'cutout-leaves',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#2e4a3b',
  },
  {
    id: 'cutout-vine-leaf',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#8fa68a',
  },
  {
    id: 'cutout-fir',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#2e4a3b',
  },
  { id: 'easter-bunny', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-lamb', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-chick', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-hen', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-carrots', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-bouquet', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-eggs', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'easter-hideout', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'wedding-cake', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-folk-birds', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-mirrorball', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-sampler', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-ja', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-table', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'wedding-lemons', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'wedding-vineyard', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'easter-ears', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-paws', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-tulips', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-breakfast', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-hares', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-two-suns', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'wedding-overprint', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-bow', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-coupe-tower', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-sardines', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-dachshund', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-fried-egg', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'easter-chocolate-rabbit', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-carton', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-cherries', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-pretzel', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-sun-moon', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-tiles', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-landscape-egg', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-photo-egg', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-one-line', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'easter-quiet-branch', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-flower-arch', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-one-line', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-night-meadow', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'wedding-clink', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-lucky-pig', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-fireworks', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-clock', category: 'occasions', colors: 'multi', placement: 'object' },
  {
    id: 'newyear-sliding-penguins',
    category: 'occasions',
    colors: 'multi',
    placement: 'background',
  },
  { id: 'newyear-clover', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-sparkler', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-streamers', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'newyear-sleeping-cat', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-cork', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-countdown', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'christmas-nutcracker', category: 'occasions', colors: 'multi', placement: 'object' },
  {
    id: 'christmas-gingerbread-house',
    category: 'occasions',
    colors: 'multi',
    placement: 'object',
  },
  { id: 'christmas-reindeer', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-quilt-star', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-little-tree', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-goose', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-polar-bear', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-photo-bauble', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-village', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-flower-hair', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-bath', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-lioness', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-child-drawing', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-ducks', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-still-life', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-photo-flower', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-hand-picked', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-bear-piggyback', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-handcart', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-tool-wall', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'father-hammock', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-shirt-tie', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'father-walrus', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-lake', category: 'occasions', colors: 'multi', placement: 'background' },
  { id: 'father-record', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-photo-medal', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-folk-horse', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-paper-firs', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-midnight-moon', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-coupe-tower', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-peony', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-breakfast', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-armchair', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-signpost', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'newyear-2027', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'christmas-candle', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'festive-vineyard-star', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'mother-lace', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'father-bicycle', category: 'occasions', colors: 'multi', placement: 'object' },
  { id: 'bouquet-bright', category: 'nature', colors: 'multi', placement: 'object' },
  {
    id: 'cutout-grapes',
    category: 'nature',
    colors: 'one',
    placement: 'object',
    defaultColor: '#5b2a4e',
  },
  {
    id: 'lineart-bottle-glass',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: '#5b2a4e',
  },
  {
    id: 'lineart-cheers',
    category: 'occasions',
    colors: 'one',
    placement: 'object',
    defaultColor: '#5b2a4e',
  },
  {
    id: 'heart-doodle',
    category: 'shapes',
    colors: 'one',
    placement: 'object',
    defaultColor: '#c8553d',
  },
  { id: 'confetti-bright', category: 'occasions', colors: 'multi', placement: 'object' },
  {
    id: 'background-arches',
    category: 'backgrounds',
    colors: 'one',
    placement: 'background',
    defaultColor: '#8fa68a',
  },
  {
    id: 'background-blobs',
    category: 'backgrounds',
    colors: 'one',
    placement: 'background',
    defaultColor: '#8fa68a',
  },
  {
    id: 'background-halftone',
    category: 'backgrounds',
    colors: 'one',
    placement: 'background',
    defaultColor: '#f2b441',
  },
  {
    id: 'background-hills',
    category: 'backgrounds',
    colors: 'one',
    placement: 'background',
    defaultColor: '#8fa68a',
  },
  // The pattern series drawn for the app (2026-12-18): one colour, any colourway.
  {
    id: 'pattern-wavy-checks',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#2e4a3b',
  },
  {
    id: 'pattern-groovy-stripes',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#c8553d',
  },
  {
    id: 'pattern-sunburst',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#f2b441',
  },
  {
    id: 'pattern-scallops',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#8fa68a',
  },
  {
    id: 'pattern-arches',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#c8553d',
  },
  {
    id: 'pattern-daisies',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#5b2a4e',
  },
  {
    id: 'pattern-big-dots',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#2e4a3b',
  },
  {
    id: 'pattern-gingham',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#c8553d',
  },
  {
    id: 'pattern-hearts-small',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#c8553d',
  },
  {
    id: 'pattern-grapes-small',
    category: 'patterns',
    colors: 'one',
    placement: 'background',
    defaultColor: '#5b2a4e',
  },
];

/** A shop graphic as the shop page or the admin names it ("Graphic" metaobject entries). */
export interface ShopGraphicInput {
  /** The entry's handle. */
  handle: string;
  name: string;
  /** The file in the shop's Files: on Shopify's CDN or the shop's own domain. */
  url: string;
  /** Drawn in one colour that can be chosen; otherwise its own colours. */
  oneColour: boolean;
}

export interface ShopGraphic extends GraphicInfo {
  name: string;
  /** Absolute https URL, checked when registered. */
  url: string;
}

/** Shop graphics have ids of their own, so they never clash with the built-in ones. */
export const SHOP_GRAPHIC_PREFIX = 'shop-';
const SHOP_HANDLE = /^[a-z0-9][a-z0-9-]{0,58}$/;

let shop: ShopGraphic[] = [];

/**
 * Registers the shop's own graphics. Only files on Shopify's CDN or the page's own domain, over
 * https, are kept (AGENTS.md); `base` is the page's address (relative and "//" URLs).
 */
export function setShopGraphics(
  list: readonly ShopGraphicInput[],
  base: string = globalThis.location.href,
): void {
  shop = list.flatMap((entry): ShopGraphic[] => {
    if (!SHOP_HANDLE.test(entry.handle)) return [];
    const url = shopFileUrl(entry.url, base);
    if (!url) return [];
    return [
      {
        id: `${SHOP_GRAPHIC_PREFIX}${entry.handle}`,
        category: 'shop',
        colors: entry.oneColour ? 'one' : 'multi',
        placement: 'object',
        ...(entry.oneColour ? { defaultColor: '#000000' } : {}),
        name: entry.name,
        url,
      },
    ];
  });
}

export function shopGraphics(): readonly ShopGraphic[] {
  return shop;
}

export function graphicInfo(id: string): GraphicInfo | ShopGraphic | undefined {
  return GRAPHICS.find((graphic) => graphic.id === id) ?? shop.find((graphic) => graphic.id === id);
}

/** A shop graphic's own name (built-in graphics are named in src/graphics/messages.ts). */
export function graphicName(id: string): string | null {
  return shop.find((graphic) => graphic.id === id)?.name ?? null;
}
