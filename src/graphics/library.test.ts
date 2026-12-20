// The graphics library's rules (AGENTS.md: no SVG uploads; these files are ours, checked here).
// They are drawn only as images, where browsers run no scripts and load nothing; these tests
// keep the files plain drawings anyway.
import { describe, expect, it } from 'vitest';
import licenses from '../../LICENSES.md?raw';
import { createI18n } from '../i18n';
import { GRAPHICS, GRAPHIC_CATEGORIES, MAX_GRAPHIC_BYTES } from './library';

const files = import.meta.glob<string>('./svg/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const texts = new Map(
  Object.entries(files).map(([path, text]) => [path.slice('./svg/'.length, -'.svg'.length), text]),
);

const ALLOWED_ELEMENTS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'pattern',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
]);
const ALLOWED_ATTRIBUTES = new Set([
  'xmlns',
  'width',
  'height',
  'viewBox',
  'preserveAspectRatio',
  'id',
  'transform',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'fx',
  'fy',
  'fill',
  'fill-rule',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'opacity',
  'clip-path',
  'clip-rule',
  'patternUnits',
  'patternTransform',
  'gradientUnits',
  'gradientTransform',
  'offset',
  'stop-color',
  'stop-opacity',
]);

const tags = (svg: string) => [...svg.matchAll(/<\/?([A-Za-z][\w:-]*)/g)].map((m) => m[1] ?? '');
const attributes = (svg: string) =>
  [...svg.matchAll(/<[A-Za-z][^>]*>/g)].flatMap((tag) =>
    [...tag[0].matchAll(/\s([A-Za-z_:][\w:.-]*)\s*=/g)].map((m) => m[1] ?? ''),
  );

describe('graphics library', () => {
  it('lists every file, and every listed graphic has a file', () => {
    expect([...texts.keys()].sort()).toEqual(GRAPHICS.map((graphic) => graphic.id).sort());
  });

  it('uses only known categories, each with graphics', () => {
    for (const graphic of GRAPHICS) expect(GRAPHIC_CATEGORIES).toContain(graphic.category);
  });

  it('has the pattern series drawn for the app (2026-12-18): full-label patterns in one colour', () => {
    const patterns = [
      'pattern-wavy-checks',
      'pattern-groovy-stripes',
      'pattern-sunburst',
      'pattern-scallops',
      'pattern-arches',
      'pattern-daisies',
      'pattern-big-dots',
      'pattern-gingham',
      'pattern-hearts-small',
      'pattern-grapes-small',
    ];
    expect(GRAPHICS.filter((graphic) => graphic.category === 'patterns').map((g) => g.id)).toEqual(
      patterns,
    );
    for (const id of patterns) {
      const graphic = GRAPHICS.find((entry) => entry.id === id);
      // One colour, so a template can give it any colourway over a coloured background.
      expect(graphic, id).toMatchObject({ colors: 'one', placement: 'background' });
      expect(graphic?.defaultColor, id).toMatch(/^#[0-9a-f]{6}$/);
      const row = licenses.split('\n').find((line) => line.includes(`\`${id}.svg\``));
      expect(row, id).toContain('Drawn for this app');
      expect(row, id).toContain('CC0 1.0');
    }
  });

  it('has the modern set drawn for the app (2026-12-18), with its "shapes" category', () => {
    const modernSet: Record<
      string,
      [category: string, colors: 'one' | 'multi', placement: string]
    > = {
      'shape-blob': ['shapes', 'one', 'object'],
      'shape-pebble': ['shapes', 'one', 'object'],
      'shape-arch': ['shapes', 'one', 'object'],
      'shape-rainbow': ['shapes', 'one', 'object'],
      'sun-rays': ['shapes', 'one', 'object'],
      'sun-rising': ['shapes', 'one', 'object'],
      'sparkles-trio': ['shapes', 'one', 'object'],
      'squiggle-line': ['shapes', 'one', 'object'],
      'cutout-flower': ['nature', 'one', 'object'],
      'cutout-leaf': ['nature', 'one', 'object'],
      'cutout-leaves': ['nature', 'one', 'object'],
      'cutout-vine-leaf': ['nature', 'one', 'object'],
      'cutout-fir': ['nature', 'one', 'object'],
      'bouquet-bright': ['nature', 'multi', 'object'],
      'cutout-grapes': ['nature', 'one', 'object'],
      'lineart-bottle-glass': ['occasions', 'one', 'object'],
      'lineart-cheers': ['occasions', 'one', 'object'],
      'heart-doodle': ['shapes', 'one', 'object'],
      'confetti-bright': ['occasions', 'multi', 'object'],
      'background-arches': ['backgrounds', 'one', 'background'],
      'background-blobs': ['backgrounds', 'one', 'background'],
      'background-halftone': ['backgrounds', 'one', 'background'],
      'background-hills': ['backgrounds', 'one', 'background'],
    };
    expect(GRAPHIC_CATEGORIES).toContain('shapes');
    for (const [id, [category, colors, placement]] of Object.entries(modernSet)) {
      const graphic = GRAPHICS.find((entry) => entry.id === id);
      expect(graphic, id).toMatchObject({ category, colors, placement });
      if (colors === 'one') expect(graphic?.defaultColor, id).toMatch(/^#[0-9a-f]{6}$/);
      const row = licenses.split('\n').find((line) => line.includes(`\`${id}.svg\``));
      expect(row, id).toContain('Drawn for this app');
      expect(row, id).toContain('CC0 1.0');
    }
  });

  it('has the festive drawings (2026-12-19): big pictures in their own colours', () => {
    const festiveSet: Record<string, [category: string, placement: string]> = {
      // (festive)
      'newyear-2027': ['occasions', 'object'],
      'christmas-candle': ['occasions', 'object'],
      'festive-vineyard-star': ['occasions', 'object'],
      'mother-lace': ['occasions', 'object'],
      'father-bicycle': ['occasions', 'object'],
      'christmas-folk-horse': ['occasions', 'object'],
      'christmas-paper-firs': ['occasions', 'object'],
      'newyear-midnight-moon': ['occasions', 'object'],
      'newyear-coupe-tower': ['occasions', 'object'],
      'mother-peony': ['occasions', 'object'],
      'mother-breakfast': ['occasions', 'object'],
      'father-armchair': ['occasions', 'object'],
      'father-signpost': ['occasions', 'object'],
      'newyear-lucky-pig': ['occasions', 'object'],
      'newyear-fireworks': ['occasions', 'object'],
      'newyear-clock': ['occasions', 'object'],
      'newyear-sliding-penguins': ['occasions', 'background'],
      'newyear-clover': ['occasions', 'object'],
      'newyear-sparkler': ['occasions', 'object'],
      'newyear-streamers': ['occasions', 'background'],
      'newyear-sleeping-cat': ['occasions', 'object'],
      'newyear-cork': ['occasions', 'object'],
      'newyear-countdown': ['occasions', 'background'],
      'christmas-nutcracker': ['occasions', 'object'],
      'christmas-gingerbread-house': ['occasions', 'object'],
      'christmas-reindeer': ['occasions', 'object'],
      'christmas-quilt-star': ['occasions', 'object'],
      'christmas-little-tree': ['occasions', 'object'],
      'christmas-goose': ['occasions', 'object'],
      'christmas-polar-bear': ['occasions', 'object'],
      'christmas-photo-bauble': ['occasions', 'object'],
      'christmas-village': ['occasions', 'object'],
      'mother-flower-hair': ['occasions', 'object'],
      'mother-bath': ['occasions', 'object'],
      'mother-lioness': ['occasions', 'object'],
      'mother-child-drawing': ['occasions', 'object'],
      'mother-ducks': ['occasions', 'object'],
      'mother-still-life': ['occasions', 'object'],
      'mother-photo-flower': ['occasions', 'object'],
      'mother-hand-picked': ['occasions', 'object'],
      'father-bear-piggyback': ['occasions', 'object'],
      'father-handcart': ['occasions', 'object'],
      'father-tool-wall': ['occasions', 'background'],
      'father-hammock': ['occasions', 'object'],
      'father-shirt-tie': ['occasions', 'background'],
      'father-walrus': ['occasions', 'object'],
      'father-lake': ['occasions', 'background'],
      'father-record': ['occasions', 'object'],
      'father-photo-medal': ['occasions', 'object'],
      'easter-photo-egg': ['occasions', 'object'],
      'easter-one-line': ['occasions', 'object'],
      'easter-quiet-branch': ['occasions', 'object'],
      'wedding-flower-arch': ['occasions', 'object'],
      'wedding-one-line': ['occasions', 'object'],
      'wedding-night-meadow': ['occasions', 'object'],
      'wedding-clink': ['occasions', 'object'],
      'easter-landscape-egg': ['occasions', 'object'],
      'easter-dachshund': ['occasions', 'object'],
      'easter-fried-egg': ['occasions', 'background'],
      'easter-chocolate-rabbit': ['occasions', 'object'],
      'easter-carton': ['occasions', 'object'],
      'wedding-cherries': ['occasions', 'object'],
      'wedding-pretzel': ['occasions', 'object'],
      'wedding-sun-moon': ['occasions', 'object'],
      'wedding-tiles': ['occasions', 'object'],
      'easter-ears': ['occasions', 'object'],
      'easter-paws': ['occasions', 'object'],
      'easter-tulips': ['occasions', 'object'],
      'easter-breakfast': ['occasions', 'object'],
      'easter-hares': ['occasions', 'object'],
      'wedding-two-suns': ['occasions', 'background'],
      'wedding-overprint': ['occasions', 'object'],
      'wedding-bow': ['occasions', 'object'],
      'wedding-coupe-tower': ['occasions', 'object'],
      'wedding-sardines': ['occasions', 'object'],
      'easter-bunny': ['occasions', 'object'],
      'easter-lamb': ['occasions', 'object'],
      'easter-chick': ['occasions', 'object'],
      'easter-hen': ['occasions', 'object'],
      'easter-carrots': ['occasions', 'object'],
      'easter-bouquet': ['occasions', 'object'],
      'easter-eggs': ['occasions', 'background'],
      'easter-hideout': ['occasions', 'background'],
      'wedding-cake': ['occasions', 'object'],
      'wedding-folk-birds': ['occasions', 'object'],
      'wedding-mirrorball': ['occasions', 'object'],
      'wedding-sampler': ['occasions', 'object'],
      'wedding-ja': ['occasions', 'object'],
      'wedding-table': ['occasions', 'background'],
      'wedding-lemons': ['occasions', 'background'],
      'wedding-vineyard': ['occasions', 'background'],
    };
    for (const [id, [category, placement]] of Object.entries(festiveSet)) {
      const graphic = GRAPHICS.find((entry) => entry.id === id);
      expect(graphic, id).toMatchObject({ category, colors: 'multi', placement });
      const row = licenses.split('\n').find((line) => line.includes(`\`${id}.svg\``));
      expect(row, id).toContain('Drawn for this app');
      expect(row, id).toContain('CC0 1.0');
    }
  });

  it('has the wedding set drawn for the app (2026-12-17), in one colour that can be chosen', () => {
    const weddingSet = [
      'olive-branch',
      'eucalyptus-sprig',
      'wildflower-stem',
      'dove-olive',
      'champagne-toast',
      'wedding-rings',
      'petals-scatter',
      'wreath-round',
      'festoon-bows',
    ];
    for (const id of weddingSet) {
      const graphic = GRAPHICS.find((entry) => entry.id === id);
      expect(graphic, id).toMatchObject({ colors: 'one', placement: 'object' });
      expect(graphic?.defaultColor, id).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('has the public-domain ornaments from Wikimedia Commons (2026-12-17), each with its file page', () => {
    const commons: Record<string, string> = {
      'frame-nouveau-leaves': 'https://commons.wikimedia.org/wiki/File:Art_Nouveau_frame.svg',
      'frame-jugendstil':
        'https://commons.wikimedia.org/wiki/File:German_Art_Nouveau_frame,_1901.svg',
      'frame-ornate-oval': 'https://commons.wikimedia.org/wiki/File:Ornamental_oval_frame.svg',
      'frame-two-panels':
        'https://commons.wikimedia.org/wiki/File:Decorative_double_frame,_1914.svg',
      'divider-floral-dash':
        'https://commons.wikimedia.org/wiki/File:Abstract_floral_dash,_Ingall%E2%80%99s.svg',
      'divider-victorian':
        'https://commons.wikimedia.org/wiki/File:Harpel%E2%80%99s_flourish_5.svg',
      'divider-nouveau': 'https://commons.wikimedia.org/wiki/File:Art_Nouveau_headpiece,_1904.svg',
      'corner-flourish':
        'https://commons.wikimedia.org/wiki/File:Joseph_Watson_ornamental_corner_17.svg',
      'ribbon-banner': 'https://commons.wikimedia.org/wiki/File:Scroll-Ribbon.svg',
      'doves-wreath':
        'https://commons.wikimedia.org/wiki/File:Dove_decoration_1_by_Heinrich_Vogeler.svg',
      'doves-pair':
        'https://commons.wikimedia.org/wiki/File:Dove_decoration_2_by_Heinrich_Vogeler.svg',
      'rose-stem': 'https://commons.wikimedia.org/wiki/File:Rose_ornament,_1905.svg',
      'ivy-vignette':
        'https://commons.wikimedia.org/wiki/File:Ground-ivy_tailpiece_by_P.-Eug._Vibert.svg',
    };
    for (const [id, page] of Object.entries(commons)) {
      expect(
        GRAPHICS.find((entry) => entry.id === id),
        id,
      ).toMatchObject({ colors: 'one' });
      const row = licenses.split('\n').find((line) => line.includes(`\`${id}.svg\``));
      expect(row, id).toContain(page);
      expect(row, id).toMatch(/Public domain|CC0/);
    }
  });

  it('has the prints traced from museum collections (2026-12-17), each with its CC0 record', () => {
    const traced: Record<string, string> = {
      'engraved-rosette': 'https://www.metmuseum.org/art/collection/search/356741',
      'rosebud-scroll-border': 'https://www.metmuseum.org/art/collection/search/823989',
      'medallion-laurel': 'https://collection.cooperhewitt.org/view/objects/asitem/id/35315',
    };
    for (const [id, record] of Object.entries(traced)) {
      expect(
        GRAPHICS.find((entry) => entry.id === id),
        id,
      ).toMatchObject({ colors: 'one' });
      const row = licenses.split('\n').find((line) => line.includes(`\`${id}.svg\``));
      expect(row, id).toContain(record);
      expect(row, id).toContain('CC0');
    }
  });

  it('has the icon pack (2026-12-17): six occasions, each icon in one colour and credited', () => {
    const occasions = {
      wine: 28,
      love: 39,
      birthday: 28,
      christmas: 26,
      newyear: 22,
      easter: 27,
    };
    // Fine lines from Tabler Icons and Lucide, silhouettes from Game Icons (by their artist).
    const sources = [
      { prefix: 'tabler-', link: 'https://github.com/tabler/tabler-icons/blob/', licence: 'MIT' },
      { prefix: 'lucide-', link: 'https://github.com/lucide-icons/lucide/blob/', licence: 'ISC' },
      {
        prefix: 'game-icons-',
        link: 'https://github.com/game-icons/icons/blob/',
        licence: 'CC BY 3.0',
        artist: /by (Delapouite|Lorc|Skoll|Caro Asercion|sbed)\b/,
      },
    ];
    for (const [occasion, count] of Object.entries(occasions)) {
      const icons = GRAPHICS.filter((graphic) => graphic.category === occasion);
      expect(icons, occasion).toHaveLength(count);
      for (const icon of icons) {
        expect(icon, icon.id).toMatchObject({ colors: 'one', placement: 'object' });
        expect(icon.defaultColor, icon.id).toMatch(/^#[0-9a-f]{6}$/);
        const source = sources.find((each) => icon.id.startsWith(each.prefix));
        expect(source, icon.id).toBeDefined();
        const row = licenses.split('\n').find((line) => line.includes(`\`${icon.id}.svg\``));
        expect(row, icon.id).toContain(source?.link);
        expect(row, icon.id).toContain(source?.licence);
        if (source?.artist) expect(row, icon.id).toMatch(source.artist);
      }
    }
  });

  for (const graphic of GRAPHICS) {
    describe(graphic.id, () => {
      const svg = texts.get(graphic.id) ?? '';

      it('is a plain SVG drawing with a size', () => {
        expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
        expect(svg).toMatch(
          /^<svg[^>]* width="[\d.]+"[^>]* height="[\d.]+"[^>]* viewBox="[-\d. ]+"/,
        );
        expect(new TextEncoder().encode(svg).length).toBeLessThanOrEqual(MAX_GRAPHIC_BYTES);
      });

      it('holds only shapes: no scripts, text, images, links, styles or events', () => {
        expect(tags(svg).filter((tag) => !ALLOWED_ELEMENTS.has(tag))).toEqual([]);
        expect(attributes(svg).filter((name) => !ALLOWED_ATTRIBUTES.has(name))).toEqual([]);
        expect(svg).not.toMatch(
          /<!|<\?|javascript:|data:|https?:\/\/(?!www\.w3\.org\/2000\/svg")/i,
        );
        // url() only for its own patterns and gradients.
        expect(svg.match(/url\((?!#[\w-]+\))/g)).toBeNull();
      });

      if (graphic.colors === 'one') {
        it('is drawn in one colour that can be changed (currentColor)', () => {
          expect(svg).toContain('currentColor');
          expect(svg.match(/#[0-9a-f]{3,8}\b(?![\w-]*\))/gi)).toBeNull();
          expect(svg).not.toMatch(/rgba?\(|hsla?\(/);
        });
      } else {
        it('keeps its own colours', () => {
          expect(svg).not.toContain('currentColor');
        });
      }

      it('has a name in English and German, and an entry in LICENSES.md', () => {
        for (const language of ['en', 'de'] as const) {
          const i18n = createI18n(language);
          expect(i18n.exists(`graphics:names.${graphic.id}`), language).toBe(true);
        }
        expect(licenses).toContain(`\`${graphic.id}.svg\``);
      });
    });
  }
});
