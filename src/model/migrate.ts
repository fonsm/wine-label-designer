import { sheetTemplateFromV7 } from '../collar/convert';
import { collarSheet } from '../collar/sheet';
import { bottleShape } from '../templates/bottleCatalog';
import { CURRENT_SCHEMA_VERSION } from './schema';

export type RawDesign = Record<string, unknown>;

/** A migration step from version N (the key) to N + 1. Works on unvalidated data. */
export type Migrations = Readonly<Partial<Record<number, (raw: RawDesign) => RawDesign>>>;

/** All migration steps. Add a step for every new version. */
export const MIGRATIONS: Migrations = {
  // Version 2 added the collar label: older designs have it switched off.
  // (The collar as version 2 had it, not today's COLLAR_OFF: each step writes its own version.)
  1: (raw) => ({ ...raw, collar: { enabled: false, text: '', background: '#ffffff' } }),
  // Version 3 added letter spacing: older texts have none.
  2: (raw) => ({
    ...raw,
    elements: Array.isArray(raw.elements)
      ? raw.elements.map((element: unknown) => withTextStyle(element, { letterSpacingEm: 0 }))
      : raw.elements,
  }),
  // Version 4 added curved text: older texts are straight.
  3: (raw) => ({
    ...raw,
    elements: Array.isArray(raw.elements)
      ? raw.elements.map((element: unknown) => withTextStyle(element, { curveDeg: 0 }))
      : raw.elements,
  }),
  // Version 5 added graphics from the built-in library: older designs have none.
  4: (raw) => raw,
  // Version 6 added collar templates (optional): older designs have none.
  5: (raw) => raw,
  // Version 7 gave the seal its own design. Version 6 had only a yes/no that was never drawn
  // (and no template used): no seal.
  6: (raw) => {
    const collar = raw.collar;
    if (!isRecord(collar) || !isRecord(collar.template)) return raw;
    return { ...raw, collar: { ...collar, template: { ...collar.template, seal: null } } };
  },
  // Version 8 designs a collar template on the collar sheet, band and seal as one (the owner's
  // decisions of 2026-12-07): the front area's and the seal's elements move onto the sheet of
  // the design's bottle. A bottle without a collar keeps no template.
  7: (raw) => {
    const collar = raw.collar;
    if (!isRecord(collar) || !isRecord(collar.template)) return raw;
    const sheet = collarSheet(bottleShape(typeof raw.bottleId === 'string' ? raw.bottleId : ''));
    if (!sheet) {
      const rest = { ...collar };
      delete rest.template;
      delete rest.sealPhoto;
      return { ...raw, collar: rest };
    }
    return { ...raw, collar: { ...collar, template: sheetTemplateFromV7(collar.template, sheet) } };
  },
  // Version 9 added the design ID (optional): an older design gets one when it is next saved.
  8: (raw) => raw,
  // Version 10 added the vertical alignment of texts (optional): older texts stay at the top.
  9: (raw) => raw,
  // Version 11 added text effects and photo spots (optional): older designs have none.
  10: (raw) => raw,
  // Version 12 added the full cover (optional `labelKind`): an older design is a label.
  11: (raw) => raw,
};

const isRecord = (value: unknown): value is RawDesign =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A text element with these style fields added; anything else (also broken data) unchanged. */
function withTextStyle(element: unknown, fields: RawDesign): unknown {
  if (!isRecord(element) || element.type !== 'text' || !isRecord(element.style)) return element;
  return { ...element, style: { ...element.style, ...fields } };
}

/**
 * Raw data of an older version upgraded to the current one, as "Open design" reads it, so the
 * built-in templates and the label studio's files need no rewrite for a new version. Anything
 * else (the current or a newer version, or not a design) is returned unchanged, for the schema
 * to judge.
 */
export function upgradeDesign(raw: unknown): unknown {
  if (!isRecord(raw)) return raw;
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) return raw;
  if (version < 1 || version >= CURRENT_SCHEMA_VERSION) return raw;
  return migrateDesign(raw, version);
}

/** Upgrades raw design data from `fromVersion` to `toVersion`, one step at a time. */
export function migrateDesign(
  raw: RawDesign,
  fromVersion: number,
  migrations: Migrations = MIGRATIONS,
  toVersion: number = CURRENT_SCHEMA_VERSION,
): RawDesign {
  let current = raw;
  for (let version = fromVersion; version < toVersion; version++) {
    const step = migrations[version];
    if (!step)
      throw new Error(`No migration from version ${String(version)} to ${String(version + 1)}`);
    current = { ...step(current), schemaVersion: version + 1 };
  }
  return current;
}
