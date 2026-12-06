// Settings the shop page gives the embedded app (Shopify integration, see README):
//   <div data-wine-label-designer data-language="de" data-bottle="schlegel-750"
//        data-glass-color="#3d4019" data-capsule-color="#ecebe7"></div>
// For the personalised label (a variant of the product), also data-label-option="Label",
// data-label-value="Personalised label", data-original-value="Original label" and
//     <script type="application/json" data-product>{ "options": […], "variants": […] }</script>
// Everything is read from the page itself; nothing is fetched. The bottle is chosen on the
// product in the shop admin, so the app offers no bottle choice (decided by the project owner,
// 2026-11-30). It is one of the app's built-in bottles, named by its id, so the shop shows
// exactly the bottle of the standalone app (decided by the project owner, 2026-12-01); without
// a valid one, the app uses the standard bottle. Its glass and capsule colours may come from the
// shop (its "Bottle" entry), so one shape serves products in several colours.
import { z } from 'zod';
import type { Language } from '../i18n';
import { parseBlockConfig, type EmbedInput, type LabelOrderConfig } from './blockConfig';

export type { EmbedInput, LabelOrderConfig, ProductVariant } from './blockConfig';
import type { ShopGraphicInput } from '../graphics/library';
import type { BottleShape } from '../templates/bottles';
import { BOTTLES, type Template } from '../templates/catalog';
import { resizeLabel } from '../editor/operations';
import type { CollarTemplate } from '../model/schema';
import { parseDesignJson } from '../model/serialize';

/** A template's name as the shop typed it, shortened for the gallery. */
const MAX_TEMPLATE_NAME_LENGTH = 80;
import {
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  MAX_LABEL_SIZE_MM,
  MIN_LABEL_SIZE_MM,
  isValidLabelSize,
  type LabelSize,
} from '../print/geometry';
import { MIN_COLLAR_HEIGHT_MM, maxCollarHeightMm } from '../collar/geometry';
import { parseCollarTemplateFile } from '../collar/templateFile';

export interface EmbedConfig {
  language: Language;
  /** The product's bottle, or null: then the standard bottle. */
  bottle: BottleShape | null;
  /** The shopper may add a collar label (the shop's Bottle entry switches it on). */
  collarAllowed: boolean;
  /** The label's size, set by the bottle in the shop: the shopper does not change it. */
  labelSize: LabelSize;
  /** The bottle's own label templates, checked and fitted to its label size. */
  templates: Template[];
  /** The label variant, or null: then the app offers no personalised label. */
  labelOrder: LabelOrderConfig | null;
  /** The shop's own graphics ("Graphic" entries), registered with setShopGraphics. */
  graphics: ShopGraphicInput[];
  /** The bottle's collar templates, checked; only when the shop offers the collar label. */
  collarTemplates: ShopCollarTemplate[];
  /** Problems with the shop's data, for the console (the app still starts). */
  warnings: string[];
}

function describe(issues: readonly { path: PropertyKey[]; message: string }[]): string {
  return issues
    .map((issue) => `${issue.path.map(String).join('.') || '-'}: ${issue.message}`)
    .join('; ');
}

function findBottle(id: string | undefined, warnings: string[]): BottleShape | null {
  const fallback = (problem: string) => {
    warnings.push(`The product's bottle: ${problem}; using the standard bottle.`);
    return null;
  };
  const wanted = id?.trim() ?? '';
  if (wanted === '') return fallback('the product has no bottle (metafield custom.bottle)');
  const bottle = BOTTLES.find((candidate) => candidate.id === wanted);
  if (bottle) return bottle;
  const valid = BOTTLES.map((candidate) => candidate.id).join(', ');
  return fallback(`there is no bottle "${wanted}" (valid: ${valid})`);
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** The shop's colour if it is set and valid; otherwise the built-in one (with a warning). */
function shopColor(
  value: string | undefined,
  builtIn: string,
  what: string,
  warnings: string[],
): string {
  const color = value?.trim() ?? '';
  if (color === '') return builtIn;
  if (HEX_COLOR.test(color)) return color.toLowerCase();
  warnings.push(
    `The bottle's ${what} "${color}" is not a colour (#rrggbb); using the built-in one.`,
  );
  return builtIn;
}

/** The shop's collar height if set and it fits the bottle; otherwise the built-in one. */
export function shopCollar(
  value: string | undefined,
  bottle: BottleShape,
  warnings: string[],
): BottleShape['collar'] {
  const typed = value?.trim() ?? '';
  if (typed === '' || !bottle.collar) return bottle.collar;
  const heightMm = Number(typed);
  if (!Number.isFinite(heightMm) || heightMm < MIN_COLLAR_HEIGHT_MM) {
    warnings.push(
      `The bottle's collar height "${typed}" is not a height of at least ${String(MIN_COLLAR_HEIGHT_MM)} mm; using the built-in one.`,
    );
    return bottle.collar;
  }
  const most = maxCollarHeightMm(bottle);
  if (heightMm > most) {
    warnings.push(
      `The bottle's collar height ${typed} mm does not lie flat on this bottle (at most ${String(most)} mm); using the built-in one.`,
    );
    return bottle.collar;
  }
  return { heightMm };
}

/** The bottle's label size from the shop, or the standard size (with a warning). */
function shopLabelSize(input: EmbedInput, warnings: string[]): LabelSize {
  const standard = { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM };
  const width = input.labelWidth?.trim() ?? '';
  const height = input.labelHeight?.trim() ?? '';
  const fallback = (problem: string) => {
    warnings.push(
      `The bottle's label size: ${problem}; using ${String(LABEL_WIDTH_MM)} × ${String(LABEL_HEIGHT_MM)} mm.`,
    );
    return standard;
  };
  if (width === '' && height === '')
    return fallback('not set (fields label_width_mm, label_height_mm)');
  const size = { widthMm: Number(width), heightMm: Number(height) };
  if (width === '' || height === '' || !isValidLabelSize(size)) {
    return fallback(
      `"${width}" × "${height}" mm is not a size from ${String(MIN_LABEL_SIZE_MM)} to ${String(MAX_LABEL_SIZE_MM)} mm`,
    );
  }
  return size;
}

const shopTemplateSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  name: z.string().trim().min(1).max(MAX_TEMPLATE_NAME_LENGTH),
  design: z.unknown(),
});

/**
 * The bottle's label templates (the shop's "Label template" entries): each is checked like a
 * design file and fitted to the label size; a broken one is left out, with a warning.
 */
function shopTemplates(json: string | null, labelSize: LabelSize, warnings: string[]): Template[] {
  const text = json?.trim() ?? '';
  if (text === '' || text === 'null') return [];
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    warnings.push("The bottle's templates are not valid JSON; offering none.");
    return [];
  }
  if (!Array.isArray(data)) {
    warnings.push("The bottle's templates are not a list; offering none.");
    return [];
  }
  return data.flatMap((entry, index): Template[] => {
    const parsed = shopTemplateSchema.safeParse(entry);
    if (!parsed.success) {
      warnings.push(
        `The bottle's template ${String(index + 1)}: ${describe(parsed.error.issues)}; left out.`,
      );
      return [];
    }
    const { id, name } = parsed.data;
    const loaded = parseDesignJson(JSON.stringify(parsed.data.design ?? null));
    if (!loaded.ok) {
      warnings.push(
        `The bottle's template "${id}" is not a valid design (${loaded.error.code}); left out.`,
      );
      return [];
    }
    return [{ id, name, design: { ...resizeLabel(loaded.design, labelSize), templateId: id } }];
  });
}

/** A collar template the shopper can choose (the owner's plan, 2026-12-05). */
export interface ShopCollarTemplate {
  name: string;
  /** Its default background colour (the shopper may change it). */
  background: string;
  /** As the design holds it; its id is the entry's handle. */
  template: CollarTemplate;
}

/** The bottle's collar templates from the shop; broken ones are left out with a warning. */
function shopCollarTemplates(
  json: string | null | undefined,
  warnings: string[],
): ShopCollarTemplate[] {
  const text = json?.trim() ?? '';
  if (text === '' || text === 'null') return [];
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    warnings.push("The bottle's collar templates are not valid JSON; offering none.");
    return [];
  }
  if (!Array.isArray(data)) {
    warnings.push("The bottle's collar templates are not a list; offering none.");
    return [];
  }
  return data.flatMap((entry, index): ShopCollarTemplate[] => {
    const parsed = shopTemplateSchema.safeParse(entry);
    if (!parsed.success) {
      warnings.push(
        `The bottle's collar template ${String(index + 1)}: ${describe(parsed.error.issues)}; left out.`,
      );
      return [];
    }
    const { id, name } = parsed.data;
    const content = parseCollarTemplateFile(parsed.data.design);
    if (!content) {
      warnings.push(
        `The bottle's collar template "${id}" is not a valid collar template; left out.`,
      );
      return [];
    }
    const { background, ...template } = content;
    return [{ name, background, template: { id, ...template } }];
  });
}

const shopGraphicSchema = z.object({
  handle: z.string().regex(/^[a-z0-9][a-z0-9-]{0,58}$/),
  name: z.string().trim().min(1).max(MAX_TEMPLATE_NAME_LENGTH),
  url: z.string().min(1).max(2000),
  one_colour: z.boolean().nullish(),
});

/** The shop's own graphics ("Graphic" entries); a broken one is left out, with a warning. */
function shopGraphicList(json: string | null | undefined, warnings: string[]): ShopGraphicInput[] {
  const text = json?.trim() ?? '';
  if (text === '' || text === 'null') return [];
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    warnings.push("The shop's graphics are not valid JSON; offering none.");
    return [];
  }
  if (!Array.isArray(data)) {
    warnings.push("The shop's graphics are not a list; offering none.");
    return [];
  }
  return data.flatMap((entry, index): ShopGraphicInput[] => {
    const parsed = shopGraphicSchema.safeParse(entry);
    if (!parsed.success) {
      warnings.push(
        `The shop's graphic ${String(index + 1)}: ${describe(parsed.error.issues)}; left out.`,
      );
      return [];
    }
    const { handle, name, url } = parsed.data;
    return [{ handle, name, url, oneColour: parsed.data.one_colour ?? false }];
  });
}

/** The designer's own settings: its bottle, label size, collar, templates and graphics. */
export type DesignerConfig = Omit<EmbedConfig, 'language' | 'labelOrder'>;

/**
 * Reads the designer's settings (loaded with the designer, not with the product page). Never
 * throws: bad data falls back to the standalone defaults.
 */
export function parseDesignerConfig(input: EmbedInput): DesignerConfig {
  const warnings: string[] = [];
  const builtIn = findBottle(input.bottleId, warnings);
  // A copy: the built-in bottle itself stays as it is.
  const bottle = builtIn && {
    ...builtIn,
    glassColor: shopColor(input.glassColor, builtIn.glassColor, 'glass colour', warnings),
    capsuleColor: shopColor(input.capsuleColor, builtIn.capsuleColor, 'capsule colour', warnings),
    collar: shopCollar(input.collarHeight, builtIn, warnings),
  };
  // Only for the product's own bottle: the standard bottle is a fallback, not a choice.
  const collarAllowed = bottle !== null && input.collar?.trim() === 'true';
  const labelSize = shopLabelSize(input, warnings);
  const templates = shopTemplates(input.templatesJson, labelSize, warnings);
  const graphics = shopGraphicList(input.graphicsJson, warnings);
  const collarTemplates = collarAllowed
    ? shopCollarTemplates(input.collarTemplatesJson, warnings)
    : [];
  return { bottle, collarAllowed, labelSize, templates, graphics, collarTemplates, warnings };
}

/** Reads all the shop's settings: the block's and the designer's. Never throws. */
export function parseEmbedConfig(input: EmbedInput, preferred: readonly string[]): EmbedConfig {
  const block = parseBlockConfig(input, preferred);
  const designer = parseDesignerConfig(input);
  return {
    ...designer,
    language: block.language,
    labelOrder: block.labelOrder,
    warnings: [...block.warnings, ...designer.warnings],
  };
}
