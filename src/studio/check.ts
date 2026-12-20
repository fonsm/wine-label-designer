// The label studio's hard checks for a candidate (docs/specs/design-studio.md, "Hard checks").
// Pure functions, run by Vitest on every candidate in design-studio/ (candidates.test.ts). What
// can only be measured in a browser (text that fits its box, with long buyer texts too) is
// checked by `npm run studio:render`.
import { upgradeDesign } from '../model/migrate';
import { contrastRatio } from '../collar/defaults';
import { FONTS } from '../fonts/fonts';
import { GRAPHICS } from '../graphics/library';
import { designSchema, type Design, type DesignElement } from '../model/schema';
import {
  BLEED_MM,
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  SAFE_MARGIN_MM,
  type LabelSize,
} from '../print/geometry';
import { NAME_ROLES, type Candidate } from './candidate';

export interface Issue {
  code: string;
  message: string;
}

/** Smallest text size on a label, in points: smaller is hard to read on a bottle. */
export const MIN_FONT_SIZE_PT = 6;
/** WCAG AA: normal text 4.5, large text (from 18 pt, or 14 pt bold) 3. */
export const MIN_CONTRAST = 4.5;
export const MIN_CONTRAST_LARGE = 3;
/** From this similarity on (0 to 1), a candidate counts as a near copy. */
export const MAX_SIMILARITY = 0.8;
/** A label needs at least this many texts for a clear hierarchy. */
export const MIN_TEXTS = 3;

const PAPER = '#ffffff';
const EPSILON = 1e-9;

/** Axis-aligned bounds of an element after its rotation around the box centre. */
export function elementBounds(element: DesignElement) {
  const radians = (element.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const halfW = (cos * element.width + sin * element.height) / 2;
  const halfH = (sin * element.width + cos * element.height) / 2;
  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;
  return { left: cx - halfW, right: cx + halfW, top: cy - halfH, bottom: cy + halfH };
}

const opaque = (colour: string) => /^#[0-9a-f]{6}(ff)?$/i.test(colour);

/**
 * The colour behind a text's centre: the fill of the topmost opaque, unrotated rectangle or
 * ellipse drawn before it that covers that point, otherwise white paper. Null when a graphic or
 * a see-through shape lies there, because its colour cannot be known without drawing it.
 */
export function textBackground(design: Design, index: number): string | null {
  const element = design.elements[index];
  if (!element) return null;
  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;
  for (let below = index - 1; below >= 0; below -= 1) {
    const other = design.elements[below];
    if (!other) continue;
    const box = elementBounds(other);
    if (cx < box.left || cx > box.right || cy < box.top || cy > box.bottom) continue;
    if (other.type === 'graphic' || other.type === 'image') return null;
    if (other.type !== 'shape' || other.shape === 'line' || other.style.fill === null) continue;
    if (other.shape === 'ellipse') {
      const rx = other.width / 2;
      const ry = other.height / 2;
      const dx = (cx - (other.x + rx)) / rx;
      const dy = (cy - (other.y + ry)) / ry;
      if (dx * dx + dy * dy > 1) continue;
    }
    if (!opaque(other.style.fill) || other.opacity < 1 || other.rotation !== 0) return null;
    return other.style.fill.slice(0, 7).toLowerCase();
  }
  return PAPER;
}

/** Features that make up a design's look: fonts, colours, graphics and the layout's boxes. */
function features(design: Design): Set<string> {
  const set = new Set<string>();
  const cell = (mm: number) => String(Math.round(mm / 10));
  for (const element of design.elements) {
    set.add(
      `box:${element.type}:${cell(element.x)},${cell(element.y)},${cell(element.width)},${cell(element.height)}`,
    );
    if (element.type === 'text') {
      set.add(`font:${element.style.fontFamily}:${element.style.fontStyle}`);
      set.add(`size:${String(Math.round(element.style.fontSizePt / 4))}`);
      set.add(`colour:${element.style.color.toLowerCase()}`);
    } else if (element.type === 'shape') {
      set.add(`shape:${element.shape}`);
      if (element.style.fill) set.add(`colour:${element.style.fill.toLowerCase()}`);
      if (element.style.stroke) set.add(`colour:${element.style.stroke.toLowerCase()}`);
    } else if (element.type === 'graphic') {
      set.add(`graphic:${element.graphicId}`);
      if (element.style.color) set.add(`colour:${element.style.color.toLowerCase()}`);
    }
  }
  return set;
}

/** How alike two designs look, from 0 (nothing shared) to 1 (the same features). */
export function similarity(a: Design, b: Design): number {
  const fa = features(a);
  const fb = features(b);
  const shared = [...fa].filter((feature) => fb.has(feature)).length;
  const all = new Set([...fa, ...fb]).size;
  return all === 0 ? 1 : shared / all;
}

/** The app's own templates are made at the standard label size. */
export const STANDARD_LABEL_SIZE: LabelSize = {
  widthMm: LABEL_WIDTH_MM,
  heightMm: LABEL_HEIGHT_MM,
};

/**
 * The hard checks of each element on its own: inside the bleed or the safe margin, bundled fonts
 * and library graphics only, readable texts. Messages start with the element's id. Also used for a
 * template laid out again in the admin page (src/admin/recreate.ts).
 */
export function elementIssues(design: Design): Issue[] {
  const issues: Issue[] = [];
  const add = (code: string, message: string) => issues.push({ code, message });
  const { widthMm, heightMm } = design.labelSize;
  const families = new Set(FONTS.map((font) => font.family));
  const graphics = new Set(GRAPHICS.map((graphic) => graphic.id));

  design.elements.forEach((element, index) => {
    const box = elementBounds(element);
    const margin = element.type === 'text' ? -SAFE_MARGIN_MM : BLEED_MM;
    if (
      box.left < -margin - EPSILON ||
      box.top < -margin - EPSILON ||
      box.right > widthMm + margin + EPSILON ||
      box.bottom > heightMm + margin + EPSILON
    ) {
      add(
        'bounds',
        element.type === 'text'
          ? `${element.id}: text outside the safe margin`
          : `${element.id}: outside the bleed`,
      );
    }
    if (element.type === 'graphic' && !graphics.has(element.graphicId)) {
      add('graphic', `${element.id}: "${element.graphicId}" is not in the graphics library`);
    }
    if (element.type !== 'text') return;
    const { style } = element;
    if (!families.has(style.fontFamily))
      add('font', `${element.id}: "${style.fontFamily}" is not a bundled font`);
    if (style.fontSizePt < MIN_FONT_SIZE_PT)
      add(
        'font-size',
        `${element.id}: ${String(style.fontSizePt)} pt is below ${String(MIN_FONT_SIZE_PT)} pt`,
      );
    if (element.text.trim() === '') add('empty-text', `${element.id}: empty text`);
    const background = textBackground(design, index);
    if (background !== null && opaque(style.color)) {
      const large =
        style.fontSizePt >= 18 || (style.fontSizePt >= 14 && style.fontWeight === 'bold');
      const needed = large ? MIN_CONTRAST_LARGE : MIN_CONTRAST;
      const ratio = contrastRatio(style.color.slice(0, 7), background);
      if (ratio < needed)
        add(
          'contrast',
          `${element.id}: contrast ${ratio.toFixed(2)}:1 on ${background}, needs ${String(needed)}:1`,
        );
    }
  });
  return issues;
}

/**
 * Every hard check for one candidate version. `others` are the designs it must not copy: the
 * built-in templates and the other candidates. `licensedPictures`: the pictures LICENSES.md lists
 * (src/templates/pictures.ts). `labelSize`: the size it is made for, a bottle's label size for a
 * shop's template idea (the owner's plan of 2026-12-17); the standard size for the app's own
 * templates. Designs are never resized to fit, because resizing only recentres them. An empty
 * list means it passed.
 */
export function checkCandidate(
  input: Design,
  candidate: Candidate,
  others: readonly { id: string; design: Design }[],
  {
    licensedPictures = new Set<string>(),
    labelSize = STANDARD_LABEL_SIZE,
  }: { licensedPictures?: ReadonlySet<string>; labelSize?: LabelSize } = {},
): Issue[] {
  const parsed = designSchema.safeParse(upgradeDesign(input));
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      code: 'schema',
      message: `${issue.path.join('.')}: ${issue.message}`,
    }));
  }
  const design = parsed.data;
  const issues: Issue[] = [];
  const add = (code: string, message: string) => issues.push({ code, message });

  const { widthMm, heightMm } = design.labelSize;
  if (widthMm !== labelSize.widthMm || heightMm !== labelSize.heightMm) {
    add(
      'label-size',
      `Label is ${String(widthMm)} × ${String(heightMm)} mm, not ${String(labelSize.widthMm)} × ${String(labelSize.heightMm)} mm`,
    );
  }
  if (design.templateId !== candidate.id) {
    add(
      'template-id',
      `templateId "${design.templateId}" is not the candidate id "${candidate.id}"`,
    );
  }
  // Pictures need a LICENSES.md entry under the candidate's id, its future template id.
  for (const assetId of Object.keys(design.assets)) {
    if (!licensedPictures.has(`${candidate.id}/${assetId}`)) {
      add('image', `${assetId}: picture without a LICENSES.md entry "${candidate.id}/${assetId}"`);
    }
  }

  issues.push(...elementIssues(design));
  const texts = design.elements.flatMap((element) => (element.type === 'text' ? [element.id] : []));

  const hasSpot = design.elements.some(
    (element) => element.type === 'image' && element.assetId === null,
  );
  if (candidate.photoFilter !== undefined && !hasSpot)
    add('photo-filter', 'Made for a photo filter, but without an empty photo spot');

  const roles = candidate.fields;
  for (const id of texts)
    if (!(id in roles)) add('fields', `${id}: text without a role in candidate.json`);
  for (const id of Object.keys(roles))
    if (!texts.includes(id)) add('fields', `${id}: role for a text that does not exist`);
  const hasName = texts.some((id) => {
    const role = roles[id];
    return role !== undefined && NAME_ROLES.includes(role);
  });
  if (texts.length < MIN_TEXTS || !hasName) {
    add('hierarchy', `Needs at least ${String(MIN_TEXTS)} texts, one of them an estate or a name`);
  }

  for (const other of others) {
    if (other.id === candidate.id) continue;
    const score = similarity(design, other.design);
    if (score >= MAX_SIMILARITY)
      add('near-duplicate', `${String(Math.round(score * 100))} % like "${other.id}"`);
  }
  return issues;
}
