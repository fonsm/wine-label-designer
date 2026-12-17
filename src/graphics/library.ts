// The built-in graphics library (decided by the project owner, 2026-12-04): drawings shipped
// with the app (src/graphics/svg/<id>.svg), chosen and checked by us, each with an entry in
// LICENSES.md. There is no SVG upload (AGENTS.md). Designs store only a graphic's id and its
// colour. Ids are never renamed or removed, so saved designs keep their graphics.
import { shopFileUrl } from '../util/shopFile';

export const GRAPHIC_CATEGORIES = [
  'frames',
  'ornaments',
  'emblems',
  'nature',
  'occasions',
  'backgrounds',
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
