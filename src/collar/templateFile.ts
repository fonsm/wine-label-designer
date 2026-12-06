// A collar template as the shop stores it: the "design" field of a "Collar template" entry
// (the owner's plan, 2026-12-05). Its own format name, so a label template can never be taken
// for a collar template or the other way round. The background colour is the template's
// default; the shopper may change it.
import { z } from 'zod';
import {
  CURRENT_SCHEMA_VERSION,
  collarTemplateSchema,
  createEmptyDesign,
  type CollarTemplate,
  type Design,
  type DesignElement,
} from '../model/schema';

export const COLLAR_TEMPLATE_FORMAT = 'fonsultancy-wine-collar';
/** The name before the maker's name changed (2026-12-05); still read. */
const FORMER_COLLAR_TEMPLATE_FORMAT = 'dl-school-wine-collar';

/** What a collar template holds, without the shop's id (the entry's handle). */
export type CollarTemplateContent = Omit<CollarTemplate, 'id'> & { background: string };

const headerSchema = z.object({
  format: z.union([z.literal(COLLAR_TEMPLATE_FORMAT), z.literal(FORMER_COLLAR_TEMPLATE_FORMAT)]),
  // Version 6 files are still read: their seal was a yes/no that was never drawn (no seal).
  schemaVersion: z.union([z.literal(6), z.literal(CURRENT_SCHEMA_VERSION)]),
  background: z.string().regex(/^#[0-9a-f]{6}$/i),
});

/** The JSON the shop stores. */
export function collarTemplateFile(content: CollarTemplateContent) {
  return {
    format: COLLAR_TEMPLATE_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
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

/** Reads a stored collar template; null if it is not a valid one (it is then not offered). */
export function parseCollarTemplateFile(data: unknown): CollarTemplateContent | null {
  if (typeof data !== 'object' || data === null) return null;
  const header = headerSchema.safeParse(data);
  if (!header.success) return null;
  const record = data as Record<string, unknown>;
  if (Object.keys(record).some((key) => !FIELDS.has(key))) return null;
  const template = collarTemplateSchema.safeParse({
    id: 'stored',
    seal: header.data.schemaVersion === 6 && typeof record.seal === 'boolean' ? null : record.seal,
    widthMm: record.widthMm,
    heightMm: record.heightMm,
    elements: record.elements,
  });
  if (!template.success) return null;
  const { seal, widthMm, heightMm, elements } = template.data;
  return { background: header.data.background, seal, widthMm, heightMm, elements };
}

/** A collar template drawn alone (its preview): its elements on its background colour. */
export function collarPreviewDesign(template: CollarTemplateContent): Design {
  const background: DesignElement = {
    id: 'collar-background',
    type: 'shape',
    shape: 'rect',
    x: 0,
    y: 0,
    width: template.widthMm,
    height: template.heightMm,
    rotation: 0,
    opacity: 1,
    style: { fill: template.background, stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
  };
  return {
    ...createEmptyDesign(),
    labelSize: { widthMm: template.widthMm, heightMm: template.heightMm },
    elements: [background, ...template.elements],
  };
}
