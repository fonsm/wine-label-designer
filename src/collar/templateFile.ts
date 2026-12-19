// A collar template as the shop stores it: the "design" field of a "Collar template" entry
// (the owner's plan, 2026-12-05). Its own format name, so a label template can never be taken
// for a collar template or the other way round. The background colour is the template's
// default; the shopper may change it.
import * as z from 'zod/mini';
import { collarTemplateSchema, type CollarTemplate } from '../model/schema';
import type { BottleShape } from '../templates/bottles';
import { sheetTemplateFromV7 } from './convert';
import { collarSheet } from './sheet';

export const COLLAR_TEMPLATE_FORMAT = 'fonsultancy-wine-collar';
/** The name before the maker's name changed (2026-12-05); still read. */
const FORMER_COLLAR_TEMPLATE_FORMAT = 'dl-school-wine-collar';
/**
 * The collar template format's own version. It followed the label design's version up to 8 (the
 * collar sheet); label designs' version 9 (the design ID) changed nothing here. Version 9: texts
 * may have a vertical alignment (label designs' version 10). Version 8 templates, as shops store
 * them, are read as they are.
 */
export const COLLAR_TEMPLATE_VERSION = 9;

/** What a collar template holds, without the shop's id (the entry's handle). */
export type CollarTemplateContent = Omit<CollarTemplate, 'id'> & { background: string };

const headerSchema = z.object({
  format: z.union([z.literal(COLLAR_TEMPLATE_FORMAT), z.literal(FORMER_COLLAR_TEMPLATE_FORMAT)]),
  // Versions 6 and 7 (a front area and a separate seal) are still read and converted onto the
  // bottle's sheet; version 6's seal was a yes/no that was never drawn (no seal).
  schemaVersion: z.union([
    z.literal(6),
    z.literal(7),
    z.literal(8),
    z.literal(COLLAR_TEMPLATE_VERSION),
  ]),
  background: z.string().check(z.regex(/^#[0-9a-f]{6}$/i)),
});

/** The JSON the shop stores. */
export function collarTemplateFile(content: CollarTemplateContent) {
  return {
    format: COLLAR_TEMPLATE_FORMAT,
    schemaVersion: COLLAR_TEMPLATE_VERSION,
    background: content.background,
    seal: content.seal,
    widthMm: content.widthMm,
    heightMm: content.heightMm,
    elements: content.elements,
  };
}

const FIELDS = new Set([
  'format',
  'schemaVersion',
  'background',
  'seal',
  'widthMm',
  'heightMm',
  'elements',
]);

/**
 * Reads a stored collar template for a bottle; null if it is not a valid one (it is then not
 * offered). Versions 6 and 7 are converted onto the bottle's sheet, so they need a bottle with a
 * collar.
 */
export function parseCollarTemplateFile(
  data: unknown,
  bottle: BottleShape,
): CollarTemplateContent | null {
  if (typeof data !== 'object' || data === null) return null;
  const header = headerSchema.safeParse(data);
  if (!header.success) return null;
  const record = data as Record<string, unknown>;
  if (Object.keys(record).some((key) => !FIELDS.has(key))) return null;
  let raw: Record<string, unknown> = {
    id: 'stored',
    seal: header.data.schemaVersion === 6 && typeof record.seal === 'boolean' ? null : record.seal,
    widthMm: record.widthMm,
    heightMm: record.heightMm,
    elements: record.elements,
  };
  if (header.data.schemaVersion < 8) {
    const sheet = collarSheet(bottle);
    if (!sheet) return null;
    raw = sheetTemplateFromV7(raw, sheet);
  }
  const template = collarTemplateSchema.safeParse(raw);
  if (!template.success) return null;
  const { seal, widthMm, heightMm, elements } = template.data;
  return { background: header.data.background, seal, widthMm, heightMm, elements };
}
