// The template editor's access to the shop's data (AGENTS.md, "Template editor in the Shopify
// admin"): Shopify's Admin GraphQL API through direct API access. App Bridge, loaded by the
// admin page, signs these requests for the shop owner, so there is no token and no server of
// our own. Only used in the admin page, never in the shop's storefront.
import type { TFunction } from 'i18next';
import { z } from 'zod';
import { parseTemplateSales, type TemplateSales } from './ranking';
import {
  DESIGNS_TO_DELETE,
  matchingFileIds,
  parseDeletionList,
  remainingEntries,
  serializeDeletionList,
  type DeletionEntry,
} from './deletion';
import { checkSvg } from '../graphics/check';
import type { FullCoverSize } from '../print/geometry';
import { isOccasion, type Occasion } from '../templates/occasions';
import { errorText } from './errorText';

/** Direct API access: App Bridge answers this URL inside the Shopify admin. */
export const ADMIN_GRAPHQL_URL = 'shopify:admin/api/graphql.json';

export class AdminApiError extends Error {}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const graphqlResponse = z.object({
  data: z.unknown().optional(),
  errors: z.array(z.object({ message: z.string() })).optional(),
});

/** Runs a query or mutation; throws AdminApiError with Shopify's message if it fails. */
export async function adminQuery<T>(
  query: string,
  variables: Record<string, unknown>,
  fetchFn: Fetch = (url, init) => fetch(url, init),
): Promise<T> {
  let response: Response;
  try {
    response = await fetchFn(ADMIN_GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
  } catch (error) {
    throw new AdminApiError(`The request to Shopify failed: ${errorText(error)}`);
  }
  const parsed = graphqlResponse.safeParse(await response.json().catch(() => null));
  if (!parsed.success)
    throw new AdminApiError(`Shopify sent an unexpected answer (${String(response.status)}).`);
  const { data, errors } = parsed.data;
  if (errors && errors.length > 0) {
    throw new AdminApiError(errors.map((error) => error.message).join(' '));
  }
  if (data === undefined || data === null) throw new AdminApiError('Shopify sent no data.');
  return data as T;
}

/** The name the shop gives its bottle definition (see the Shopify app's README). */
const BOTTLE_DEFINITION_NAME = 'Bottle';

export interface AdminBottle {
  id: string;
  handle: string;
  name: string;
  /** The built-in bottle shape (field `shape`), as typed in the shop. */
  shape: string;
  /** From `label_width_mm` and `label_height_mm`, or null if either is missing. */
  labelSize: { widthMm: number; heightMm: number } | null;
  /** The linked label templates (field `templates`), in order. */
  templateIds: string[];
  /** The shop offers the collar label on this bottle (yes/no field `collar`). */
  collar: boolean;
  /** The collar's height in mm (field `collar_height`), or null for the bottle's own. */
  collarHeightMm: number | null;
  /** The linked collar templates (field `collar_templates`), in order. */
  collarTemplateIds: string[];
  /** The glass and capsule colours (fields `glass_color`, `capsule_color`, #rrggbb), or null. */
  glassColor: string | null;
  capsuleColor: string | null;
  /**
   * The full cover (docs/specs/full-cover-label.md): only when the bottle has any of its fields.
   * `size`: from `full_cover_width_mm`, `full_cover_height_mm` and `full_cover_panel_width_mm`, or
   * null if one is missing (whether it fits the bottle is checked in fullCover.ts);
   * `templateIds`: the linked full-cover templates (field `full_cover_templates`), in order.
   */
  fullCover?: { size: FullCoverSize | null; templateIds: string[] };
}

/** The bottle's full-cover fields, read like the shop's block does (src/embed/config.ts). */
function fullCoverFields(
  field: (key: string) => string | null,
): AdminBottle['fullCover'] | undefined {
  const sizes = FULL_COVER_FIELDS.map((key) => field(key)?.trim() ?? '');
  const templateIds = idList(field('full_cover_templates'));
  if (sizes.every((value) => value === '') && templateIds.length === 0) return undefined;
  const [widthMm = NaN, heightMm = NaN, panelWidthMm = NaN] = sizes.map((value) =>
    value === '' ? NaN : Number(value),
  );
  const size = [widthMm, heightMm, panelWidthMm].every(Number.isFinite)
    ? { widthMm, heightMm, panelWidthMm }
    : null;
  return { size, templateIds };
}

/** The Bottle fields of the full cover's size, as the shop owner sets them. */
export const FULL_COVER_FIELDS = [
  'full_cover_width_mm',
  'full_cover_height_mm',
  'full_cover_panel_width_mm',
] as const;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
/** A colour as #rrggbb in lower case, or null for an empty field or anything else. */
const colorOf = (value: string | null) =>
  value !== null && HEX_COLOR.test(value.trim()) ? value.trim().toLowerCase() : null;

/**
 * Label templates and collar templates (the owner's plan, 2026-12-05) are stored alike: each
 * kind has its own definition and its own list field on the bottle. Full-cover templates
 * (2026-12-19) are Label template entries whose design is a full cover, in their own bottle field.
 */
export type TemplateKind = 'label' | 'collar' | 'fullCover';

export const TEMPLATE_KINDS: Record<TemplateKind, { definition: string; bottleField: string }> = {
  label: { definition: 'Label template', bottleField: 'templates' },
  collar: { definition: 'Collar template', bottleField: 'collar_templates' },
  fullCover: { definition: 'Label template', bottleField: 'full_cover_templates' },
};

const definitionsSchema = z.object({
  metaobjectDefinitions: z.object({
    nodes: z.array(
      z.object({
        type: z.string(),
        name: z.string(),
        access: z.object({ storefront: z.string() }).nullish(),
        capabilities: z
          .object({ publishable: z.object({ enabled: z.boolean() }).nullish() })
          .nullish(),
      }),
    ),
  }),
});

export interface Definition {
  type: string;
  /** Entries have an Active/Draft status: new ones start as Draft, which shops do not show. */
  publishable: boolean;
  /** The shop page (Liquid) can read the entries. */
  storefront: boolean;
}

const entriesSchema = z.object({
  metaobjects: z.object({
    nodes: z.array(
      z.object({
        id: z.string(),
        handle: z.string(),
        displayName: z.string(),
        fields: z.array(z.object({ key: z.string(), value: z.string().nullable() })),
      }),
    ),
  }),
});

/** The shop's definition with this name ("Bottle", "Label template", "Graphic"). */
export async function definitionOf(name: string, fetchFn?: Fetch): Promise<Definition> {
  const data = definitionsSchema.parse(
    await adminQuery(
      `{ metaobjectDefinitions(first: 50) {
        nodes { type name access { storefront } capabilities { publishable { enabled } } }
      } }`,
      {},
      fetchFn,
    ),
  );
  const definition = data.metaobjectDefinitions.nodes.find(
    (node) => node.name.trim().toLowerCase() === name.toLowerCase(),
  );
  if (!definition) {
    throw new AdminApiError(`The shop has no metaobject definition named "${name}".`);
  }
  return {
    type: definition.type,
    publishable: definition.capabilities?.publishable?.enabled === true,
    storefront: (definition.access?.storefront ?? 'PUBLIC_READ') !== 'NONE',
  };
}

/** The metaobject type of the shop's definition with this name. */
async function definitionType(name: string, fetchFn?: Fetch): Promise<string> {
  return (await definitionOf(name, fetchFn)).type;
}

/** Makes an entry Active, so the shop shows it (for definitions with an Active/Draft status). */
export async function publishEntry(id: string, fetchFn?: Fetch): Promise<void> {
  mutationId(
    await adminQuery(
      UPDATE,
      { id, metaobject: { capabilities: { publishable: { status: 'ACTIVE' } } } },
      fetchFn,
    ),
    'metaobjectUpdate',
  );
}

/** The shop's Bottle entries, with their shape and label size. */
export async function listBottles(fetchFn?: Fetch): Promise<AdminBottle[]> {
  const type = await definitionType(BOTTLE_DEFINITION_NAME, fetchFn);
  const data = entriesSchema.parse(
    await adminQuery(
      `query Bottles($type: String!) {
        metaobjects(type: $type, first: 100) {
          nodes { id handle displayName fields { key value } }
        }
      }`,
      { type },
      fetchFn,
    ),
  );
  return data.metaobjects.nodes.map((node) => {
    const field = (key: string) => node.fields.find((each) => each.key === key)?.value ?? null;
    const fullCover = fullCoverFields(field);
    const width = Number(field('label_width_mm'));
    const height = Number(field('label_height_mm'));
    return {
      id: node.id,
      handle: node.handle,
      name: node.displayName,
      shape: field('shape') ?? '',
      labelSize:
        field('label_width_mm') && field('label_height_mm') && width > 0 && height > 0
          ? { widthMm: width, heightMm: height }
          : null,
      templateIds: idList(field('templates')),
      collar: field('collar') === 'true',
      collarHeightMm: Number(field('collar_height')) > 0 ? Number(field('collar_height')) : null,
      collarTemplateIds: idList(field('collar_templates')),
      glassColor: colorOf(field('glass_color')),
      capsuleColor: colorOf(field('capsule_color')),
      ...(fullCover && { fullCover }),
    };
  });
}

/** A list reference field's value: a JSON list of ids (empty if missing or broken). */
export function idList(value: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Shopify's limit for a JSON field of a new app is 128 KB (metafield limits); a little less, so
 * the field's own wrapping never pushes a design over it.
 */
export const MAX_TEMPLATE_BYTES = 128_000;

export class TemplateTooLargeError extends AdminApiError {
  constructor(readonly bytes: number) {
    super(
      `The template is ${String(bytes)} bytes; a template holds at most ${String(MAX_TEMPLATE_BYTES)}.`,
    );
  }
}

/**
 * The template was created (`id`) but could not be added to the bottle: saving again must link
 * this entry, not create another one.
 */
export class TemplateNotLinkedError extends AdminApiError {
  constructor(
    readonly id: string,
    cause: unknown,
  ) {
    super(errorText(cause));
  }
}

/** The size of a design as Shopify stores it (UTF-8 JSON). */
export function templateBytes(design: unknown): number {
  return new TextEncoder().encode(JSON.stringify(design)).length;
}

export interface AdminTemplate {
  id: string;
  handle: string;
  name: string;
  /** The design as stored (checked when opened in the editor). */
  design: unknown;
  /** The shop owner's choice of an occasion (field `occasion`), if there is one. */
  occasion?: Occasion;
}

const templatesSchema = z.object({
  nodes: z.array(
    z
      .object({
        id: z.string(),
        handle: z.string(),
        fields: z.array(z.object({ key: z.string(), value: z.string().nullable() })),
      })
      .nullable(),
  ),
});

/** The templates with these ids, in this order; deleted ones are left out. */
export async function loadTemplates(
  ids: readonly string[],
  fetchFn?: Fetch,
): Promise<AdminTemplate[]> {
  if (ids.length === 0) return [];
  const data = templatesSchema.parse(
    await adminQuery(
      `query Templates($ids: [ID!]!) {
        nodes(ids: $ids) { ... on Metaobject { id handle fields { key value } } }
      }`,
      { ids },
      fetchFn,
    ),
  );
  return data.nodes.flatMap((node) => (node ? [toTemplate(node)] : []));
}

type TemplateNode = { id: string; handle: string; fields: { key: string; value: string | null }[] };

function toTemplate(node: TemplateNode): AdminTemplate {
  const field = (key: string) => node.fields.find((each) => each.key === key)?.value ?? null;
  const occasion = field('occasion');
  return {
    id: node.id,
    handle: node.handle,
    name: field('name') ?? node.handle,
    design: parseJson(field('design')),
    ...(isOccasion(occasion) && { occasion }),
  };
}

const pageSchema = z.object({
  metaobjects: z.object({
    nodes: z.array(
      z.object({
        id: z.string(),
        handle: z.string(),
        fields: z.array(z.object({ key: z.string(), value: z.string().nullable() })),
      }),
    ),
    pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() }).nullish(),
  }),
});

/** All the entries of a definition, by name: every page of them (250 at a time). */
async function listEntries(definition: string, fetchFn?: Fetch): Promise<AdminTemplate[]> {
  const type = await definitionType(definition, fetchFn);
  const nodes: TemplateNode[] = [];
  let after: string | null = null;
  do {
    const { metaobjects }: z.infer<typeof pageSchema> = pageSchema.parse(
      await adminQuery(
        `query AllTemplates($type: String!, $after: String) {
          metaobjects(type: $type, first: 250, after: $after) {
            nodes { id handle fields { key value } }
            pageInfo { hasNextPage endCursor }
          }
        }`,
        after === null ? { type } : { type, after },
        fetchFn,
      ),
    );
    nodes.push(...metaobjects.nodes);
    after = metaobjects.pageInfo?.hasNextPage ? metaobjects.pageInfo.endCursor : null;
  } while (after !== null);
  return nodes.map(toTemplate).sort((a, b) => a.name.localeCompare(b.name));
}

/** All the shop's template entries of a kind, by name. */
export async function listAllTemplates(
  fetchFn?: Fetch,
  kind: TemplateKind = 'label',
): Promise<AdminTemplate[]> {
  const all = await listEntries(TEMPLATE_KINDS[kind].definition, fetchFn);
  if (kind === 'collar') return all;
  return all.filter((template) => isFullCoverTemplate(template) === (kind === 'fullCover'));
}

/** The shop's label and full-cover templates (both Label template entries), read at once. */
export async function listShopTemplates(
  fetchFn?: Fetch,
): Promise<{ labels: AdminTemplate[]; fullCovers: AdminTemplate[] }> {
  const all = await listEntries(TEMPLATE_KINDS.label.definition, fetchFn);
  return {
    labels: all.filter((template) => !isFullCoverTemplate(template)),
    fullCovers: all.filter(isFullCoverTemplate),
  };
}

/**
 * A Label template entry that holds a full cover (its design's `labelKind`). Read from the stored
 * JSON as it is: the label lists leave these out, the full-cover lists keep only these.
 */
export function isFullCoverTemplate(template: AdminTemplate): boolean {
  const { design } = template;
  return (
    typeof design === 'object' &&
    design !== null &&
    'labelKind' in design &&
    design.labelKind === 'fullCover'
  );
}

const fieldValue = z.object({ value: z.string().nullable() }).nullable();

/**
 * Every Label template with the sales counters the order workflow keeps (`times_sold`,
 * `last_sold`), for "Best-selling templates". Only these fields are read, not the designs.
 */
export async function listTemplateSales(fetchFn?: Fetch): Promise<TemplateSales[]> {
  const type = await definitionType(TEMPLATE_KINDS.label.definition, fetchFn);
  const data = z
    .object({
      metaobjects: z.object({
        nodes: z.array(
          z.object({
            id: z.string(),
            handle: z.string(),
            name: fieldValue,
            timesSold: fieldValue,
            lastSold: fieldValue,
          }),
        ),
      }),
    })
    .parse(
      await adminQuery(
        `query TemplateSales($type: String!) {
          metaobjects(type: $type, first: 250) {
            nodes {
              id
              handle
              name: field(key: "name") { value }
              timesSold: field(key: "times_sold") { value }
              lastSold: field(key: "last_sold") { value }
            }
          }
        }`,
        { type },
        fetchFn,
      ),
    );
  return data.metaobjects.nodes.map((node) => ({
    id: node.id,
    handle: node.handle,
    name: node.name?.value ?? node.handle,
    ...parseTemplateSales(node.timesSold?.value ?? null, node.lastSold?.value ?? null),
  }));
}

const mutationSchema = z.object({
  metaobject: z.object({ id: z.string() }).nullable(),
  userErrors: z.array(z.object({ message: z.string() })),
});

/** The changed metaobject's id; Shopify's own errors (userErrors) become AdminApiError. */
export function mutationId(data: unknown, name: 'metaobjectCreate' | 'metaobjectUpdate'): string {
  const parsed = z.object({ [name]: mutationSchema }).safeParse(data);
  const result = parsed.success ? parsed.data[name] : undefined;
  if (!result) throw new AdminApiError('Shopify sent no result.');
  if (result.userErrors.length > 0) {
    throw new AdminApiError(result.userErrors.map((error) => error.message).join(' '));
  }
  if (!result.metaobject) throw new AdminApiError('Shopify sent no result.');
  return result.metaobject.id;
}

function templateFields(name: string, design: unknown) {
  const bytes = templateBytes(design);
  if (bytes > MAX_TEMPLATE_BYTES) throw new TemplateTooLargeError(bytes);
  return [
    { key: 'name', value: name },
    { key: 'design', value: JSON.stringify(design) },
  ];
}

export const CREATE = `mutation Create($metaobject: MetaobjectCreateInput!) {
  metaobjectCreate(metaobject: $metaobject) { metaobject { id } userErrors { message } }
}`;

export const UPDATE = `mutation Update($id: ID!, $metaobject: MetaobjectUpdateInput!) {
  metaobjectUpdate(id: $id, metaobject: $metaobject) { metaobject { id } userErrors { message } }
}`;

/** Saves a template's name and design. */
export async function saveTemplate(
  id: string,
  name: string,
  design: unknown,
  fetchFn?: Fetch,
): Promise<void> {
  const fields = templateFields(name, design);
  mutationId(await adminQuery(UPDATE, { id, metaobject: { fields } }, fetchFn), 'metaobjectUpdate');
}

/** Saves the occasion buyers find a label template under (its optional field `occasion`). */
export async function saveOccasion(id: string, occasion: Occasion, fetchFn?: Fetch): Promise<void> {
  const fields = [{ key: 'occasion', value: occasion }];
  mutationId(await adminQuery(UPDATE, { id, metaobject: { fields } }, fetchFn), 'metaobjectUpdate');
}

/** Sets which templates a bottle offers, in this order (unlinking never deletes a template). */
export async function setBottleTemplates(
  bottleId: string,
  templateIds: readonly string[],
  fetchFn?: Fetch,
  kind: TemplateKind = 'label',
): Promise<void> {
  const fields = [{ key: TEMPLATE_KINDS[kind].bottleField, value: JSON.stringify(templateIds) }];
  mutationId(
    await adminQuery(UPDATE, { id: bottleId, metaobject: { fields } }, fetchFn),
    'metaobjectUpdate',
  );
}

/**
 * Creates a template entry of a kind, shown in the shop, without linking it. Returns its id.
 * `occasion`: only if the shop owner chose one, as the field may not be there yet.
 */
export async function createEntry(
  name: string,
  design: unknown,
  fetchFn?: Fetch,
  kind: TemplateKind = 'label',
  occasion: Occasion | null = null,
): Promise<string> {
  const fields = templateFields(name, design);
  if (occasion) fields.push({ key: 'occasion', value: occasion });
  const definition = await definitionOf(TEMPLATE_KINDS[kind].definition, fetchFn);
  const type = definition.type;
  const id = mutationId(
    await adminQuery(CREATE, { metaobject: { type, fields } }, fetchFn),
    'metaobjectCreate',
  );
  // New entries start as Draft, which the shop does not show.
  if (definition.publishable) await publishEntry(id, fetchFn);
  return id;
}

/**
 * Creates a template of a kind and links it to the bottle, after the ones of that kind it has
 * (`bottle.templateIds`). Returns its id.
 */
export async function createTemplate(
  bottle: Pick<AdminBottle, 'id' | 'templateIds'>,
  name: string,
  design: unknown,
  fetchFn?: Fetch,
  kind: TemplateKind = 'label',
  occasion: Occasion | null = null,
): Promise<string> {
  const id = await createEntry(name, design, fetchFn, kind, occasion);
  try {
    await setBottleTemplates(bottle.id, [...bottle.templateIds, id], fetchFn, kind);
  } catch (error) {
    throw new TemplateNotLinkedError(id, error);
  }
  return id;
}

/** The bottle's templates of a kind, in order. */
export function bottleTemplateIds(bottle: AdminBottle, kind: TemplateKind): string[] {
  if (kind === 'fullCover') return bottle.fullCover?.templateIds ?? [];
  return kind === 'label' ? bottle.templateIds : bottle.collarTemplateIds;
}

/**
 * The editors' "Save in the shop", for both kinds: updates a saved template, or creates a new one
 * and links it after the bottle's templates of its kind. A template the bottle refused before
 * (`linked: false`) is linked now. Returns its id, and the bottle's new list if it changed.
 * Throws TemplateNotLinkedError (with the id) when the bottle refuses it.
 */
export async function storeTemplate(
  bottle: AdminBottle,
  kind: TemplateKind,
  saved: { id: string; linked: boolean } | null,
  name: string,
  design: unknown,
  fetchFn?: Fetch,
  occasion: Occasion | null = null,
): Promise<{ id: string; ids: string[] | null }> {
  const before = bottleTemplateIds(bottle, kind);
  if (!saved) {
    const id = await createTemplate(
      { id: bottle.id, templateIds: before },
      name,
      design,
      fetchFn,
      kind,
      occasion,
    );
    return { id, ids: [...before, id] };
  }
  await saveTemplate(saved.id, name, design, fetchFn);
  if (saved.linked) return { id: saved.id, ids: null };
  const ids = [...before, saved.id];
  try {
    await setBottleTemplates(bottle.id, ids, fetchFn, kind);
  } catch (error) {
    throw new TemplateNotLinkedError(saved.id, error);
  }
  return { id: saved.id, ids };
}

/** What the editors say when saving a template of a kind fails. */
export function saveFailureText(t: TFunction, error: unknown, kind: TemplateKind): string {
  if (error instanceof TemplateNotLinkedError) {
    return t('admin:notLinked', {
      details: error.message,
      field: TEMPLATE_KINDS[kind].bottleField,
      definition: TEMPLATE_KINDS[kind].definition,
    });
  }
  if (error instanceof TemplateTooLargeError) {
    return t('admin:tooLarge', {
      size: Math.ceil(error.bytes / 1000),
      max: MAX_TEMPLATE_BYTES / 1000,
    });
  }
  return t('admin:saveFailed', { details: errorText(error) });
}

/** JSON text to a value; null if missing or broken (the editor then says the design is broken). */
function parseJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null') as unknown;
  } catch {
    return null;
  }
}

/** The name the shop gives its graphics definition (see the Shopify app's README). */
const GRAPHIC_DEFINITION_NAME = 'Graphic';

/** A shop graphic (AGENTS.md, "Shop graphics"): a "Graphic" entry with its SVG file. */
export interface AdminShopGraphic {
  id: string;
  handle: string;
  name: string;
  /** The file on Shopify's CDN. */
  url: string;
  oneColour: boolean;
  /** Shown in the shop (Active); false for a Draft. */
  active: boolean;
}

/** The file is not a plain drawing (src/graphics/check.ts): nothing was sent. */
export class SvgRefusedError extends AdminApiError {
  constructor(readonly problems: string[]) {
    super(`The file is not a plain drawing: ${problems.join(', ')}.`);
  }
}

const graphicsSchema = z.object({
  metaobjects: z.object({
    nodes: z.array(
      z.object({
        id: z.string(),
        handle: z.string(),
        capabilities: z
          .object({ publishable: z.object({ status: z.string() }).nullish() })
          .nullish(),
        fields: z.array(
          z.object({
            key: z.string(),
            value: z.string().nullable(),
            reference: z
              .object({
                url: z.string().nullish(),
                image: z.object({ url: z.string() }).nullish(),
              })
              .nullish(),
          }),
        ),
      }),
    ),
  }),
});

/** The shop's "Graphic" entries that have a file. */
export async function listShopGraphics(fetchFn?: Fetch): Promise<AdminShopGraphic[]> {
  const type = await definitionType(GRAPHIC_DEFINITION_NAME, fetchFn);
  const data = graphicsSchema.parse(
    await adminQuery(
      `query Graphics($type: String!) {
        metaobjects(type: $type, first: 250) {
          nodes {
            id handle
            capabilities { publishable { status } }
            fields {
              key value
              reference { ... on GenericFile { url } ... on MediaImage { image { url } } }
            }
          }
        }
      }`,
      { type },
      fetchFn,
    ),
  );
  return data.metaobjects.nodes.flatMap((node): AdminShopGraphic[] => {
    const field = (key: string) => node.fields.find((each) => each.key === key);
    const reference = field('file')?.reference;
    const url = reference?.url ?? reference?.image?.url;
    if (!url) return [];
    return [
      {
        id: node.id,
        handle: node.handle,
        name: field('name')?.value ?? node.handle,
        url,
        oneColour: field('one_colour')?.value === 'true',
        active: node.capabilities?.publishable?.status !== 'DRAFT',
      },
    ];
  });
}

/** Whether the shop page can read the Graphic entries (the definition's storefront access). */
export async function shopSeesGraphics(fetchFn?: Fetch): Promise<boolean> {
  return (await definitionOf(GRAPHIC_DEFINITION_NAME, fetchFn)).storefront;
}

const userErrorsSchema = z.array(z.object({ message: z.string() }));

function throwUserErrors(errors: z.infer<typeof userErrorsSchema>): void {
  if (errors.length > 0) throw new AdminApiError(errors.map((error) => error.message).join(' '));
}

/** How long to wait between looks at a new file, and how often to look. */
const FILE_READY_WAIT_MS = 1000;
const FILE_READY_TRIES = 30;

/**
 * Puts a file into the shop's Files through Shopify's staged upload (the file goes to Shopify's
 * upload target, then into Files) and waits until Shopify has processed it. Used for shop
 * graphics and the photo styles' files (AGENTS.md; the `write_files` scope).
 */
export async function uploadToShopFiles(
  content: File,
  mimeType: string,
  alt: string,
  { fetchFn, wait }: { fetchFn: Fetch; wait: (ms: number) => Promise<void> },
): Promise<{ fileId: string; url: string }> {
  // 1. Where to upload it.
  const staged = z
    .object({
      stagedUploadsCreate: z.object({
        stagedTargets: z.array(
          z.object({
            url: z.string(),
            resourceUrl: z.string(),
            parameters: z.array(z.object({ name: z.string(), value: z.string() })),
          }),
        ),
        userErrors: userErrorsSchema,
      }),
    })
    .parse(
      await adminQuery(
        `mutation Staged($input: [StagedUploadInput!]!) {
          stagedUploadsCreate(input: $input) {
            stagedTargets { url resourceUrl parameters { name value } }
            userErrors { field message }
          }
        }`,
        {
          input: [
            {
              filename: content.name,
              mimeType,
              resource: 'FILE',
              httpMethod: 'POST',
              fileSize: String(content.size),
            },
          ],
        },
        fetchFn,
      ),
    ).stagedUploadsCreate;
  throwUserErrors(staged.userErrors);
  const target = staged.stagedTargets[0];
  if (!target) throw new AdminApiError('Shopify gave no upload target.');

  // 2. The file to Shopify's upload target.
  const form = new FormData();
  for (const parameter of target.parameters) form.append(parameter.name, parameter.value);
  form.append('file', content, content.name);
  let uploaded: Response;
  try {
    uploaded = await fetchFn(target.url, { method: 'POST', body: form });
  } catch (error) {
    throw new AdminApiError(`The upload to Shopify failed: ${errorText(error)}`);
  }
  if (!uploaded.ok) {
    throw new AdminApiError(`The upload to Shopify failed (${String(uploaded.status)}).`);
  }

  // 3. The file in the shop's Files.
  const created = z
    .object({
      fileCreate: z.object({
        files: z.array(z.object({ id: z.string() })).nullable(),
        userErrors: userErrorsSchema,
      }),
    })
    .parse(
      await adminQuery(
        `mutation FileCreate($files: [FileCreateInput!]!) {
          fileCreate(files: $files) { files { id } userErrors { field message } }
        }`,
        {
          files: [{ originalSource: target.resourceUrl, contentType: 'FILE', alt }],
        },
        fetchFn,
      ),
    ).fileCreate;
  throwUserErrors(created.userErrors);
  const fileId = created.files?.[0]?.id;
  if (!fileId) throw new AdminApiError('Shopify created no file.');

  // 4. Shopify processes the file before it has its address.
  let url: string | null = null;
  for (let attempt = 0; attempt < FILE_READY_TRIES && !url; attempt++) {
    const file = z
      .object({
        node: z.object({ fileStatus: z.string().optional(), url: z.string().nullish() }).nullable(),
      })
      .parse(
        await adminQuery(
          `query File($id: ID!) { node(id: $id) { ... on GenericFile { fileStatus url } } }`,
          { id: fileId },
          fetchFn,
        ),
      ).node;
    if (file?.fileStatus === 'FAILED')
      throw new AdminApiError('Shopify could not process the file.');
    if (file?.fileStatus === 'READY' && file.url) url = file.url;
    else await wait(FILE_READY_WAIT_MS);
  }
  if (!url) throw new AdminApiError('Shopify did not finish the file in time. Try again later.');

  return { fileId, url };
}

/**
 * Uploads a graphic the shop owner chose (AGENTS.md, "Shop graphics"): checks it, then Shopify's
 * staged upload (the file goes to Shopify's upload target), the file in the shop's Files, and a
 * "Graphic" entry. What is uploaded is the checked drawing (without an XML header or comments).
 */
export async function uploadShopGraphic(
  graphic: { file: File; name: string; oneColour: boolean },
  {
    fetchFn = (url, init) => fetch(url, init),
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }: { fetchFn?: Fetch; wait?: (ms: number) => Promise<void> } = {},
): Promise<AdminShopGraphic> {
  const checked = checkSvg(await graphic.file.text());
  if (!checked.ok) throw new SvgRefusedError(checked.problems);
  const filename = /^[\w.-]+\.svg$/i.test(graphic.file.name) ? graphic.file.name : 'graphic.svg';
  const content = new File([checked.svg], filename, { type: 'image/svg+xml' });

  const { fileId, url } = await uploadToShopFiles(content, 'image/svg+xml', graphic.name, {
    fetchFn,
    wait,
  });

  // 5. The Graphic entry, Active so the shop shows it.
  const definition = await definitionOf(GRAPHIC_DEFINITION_NAME, fetchFn);
  const type = definition.type;
  const entry = z
    .object({
      metaobjectCreate: z.object({
        metaobject: z.object({ id: z.string(), handle: z.string() }).nullable(),
        userErrors: userErrorsSchema,
      }),
    })
    .parse(
      await adminQuery(
        `mutation Create($metaobject: MetaobjectCreateInput!) {
          metaobjectCreate(metaobject: $metaobject) {
            metaobject { id handle }
            userErrors { message }
          }
        }`,
        {
          metaobject: {
            type,
            fields: [
              { key: 'name', value: graphic.name },
              { key: 'file', value: fileId },
              { key: 'one_colour', value: graphic.oneColour ? 'true' : 'false' },
            ],
          },
        },
        fetchFn,
      ),
    ).metaobjectCreate;
  throwUserErrors(entry.userErrors);
  if (!entry.metaobject) throw new AdminApiError('Shopify sent no result.');
  if (definition.publishable) await publishEntry(entry.metaobject.id, fetchFn);
  return {
    ...entry.metaobject,
    name: graphic.name,
    url,
    oneColour: graphic.oneColour,
    active: true,
  };
}

// "Designs to delete" (src/admin/deletion.ts; AGENTS.md, "My label designs", point 3). Reading
// the list needs read_metaobjects, finding and deleting files write_files (which grants read
// access too): no new access scope.

/** The list and its entry's id (null until a workflow has made it). */
export async function readDeletionList(
  fetchFn?: Fetch,
): Promise<{ id: string | null; entries: DeletionEntry[] }> {
  const data = z
    .object({
      metaobjectByHandle: z.object({ id: z.string(), files: fieldValue }).nullable(),
    })
    .parse(
      await adminQuery(
        `query DesignsToDelete($handle: MetaobjectHandleInput!) {
          metaobjectByHandle(handle: $handle) {
            id
            files: field(key: "files") { value }
          }
        }`,
        { handle: { ...DESIGNS_TO_DELETE } },
        fetchFn,
      ),
    );
  const entry = data.metaobjectByHandle;
  return { id: entry?.id ?? null, entries: parseDeletionList(entry?.files?.value ?? null) };
}

/** The ids of the shop's files named exactly `name`. */
async function findDesignFile(name: string, fetchFn?: Fetch): Promise<string[]> {
  const data = z
    .object({
      files: z.object({
        nodes: z.array(z.object({ id: z.string(), url: z.string().nullish() })),
      }),
    })
    .parse(
      await adminQuery(
        `query DesignFile($query: String!) {
          files(first: 10, query: $query) {
            nodes { id ... on GenericFile { url } }
          }
        }`,
        { query: `filename:${name}` },
        fetchFn,
      ),
    );
  return matchingFileIds(
    name,
    data.files.nodes.map((node) => ({ id: node.id, url: node.url ?? null })),
  );
}

/** Writes the list again, read fresh first, without the given names (Flow may have added some). */
async function takeOffList(names: ReadonlySet<string>, fetchFn?: Fetch): Promise<void> {
  const current = await readDeletionList(fetchFn);
  if (current.id === null) return;
  const result = mutationSchema.parse(
    (
      await adminQuery<{ metaobjectUpdate: unknown }>(
        `mutation DesignsToDeleteUpdate($id: ID!, $metaobject: MetaobjectUpdateInput!) {
          metaobjectUpdate(id: $id, metaobject: $metaobject) {
            metaobject { id }
            userErrors { message }
          }
        }`,
        {
          id: current.id,
          metaobject: {
            fields: [
              {
                key: 'files',
                value: serializeDeletionList(remainingEntries(current.entries, names)),
              },
            ],
          },
        },
        fetchFn,
      )
    ).metaobjectUpdate,
  );
  if (result.userErrors.length > 0) {
    throw new AdminApiError(result.userErrors.map((error) => error.message).join(' '));
  }
}

/**
 * Deletes the listed design files (permanently) and takes them off the list. A listed file that
 * is not found stays on the list and is reported: the shop owner takes it off on purpose
 * (dropFromDeletionList), so a search that went wrong never leaves a file behind unnoticed.
 */
export async function deleteListedDesigns(
  fetchFn?: Fetch,
): Promise<{ deleted: string[]; notFound: string[] }> {
  const { entries } = await readDeletionList(fetchFn);
  const found = new Map<string, string[]>();
  const notFound: string[] = [];
  for (const entry of entries) {
    const ids = await findDesignFile(entry.file, fetchFn);
    if (ids.length > 0) found.set(entry.file, ids);
    else notFound.push(entry.file);
  }
  if (found.size === 0) return { deleted: [], notFound };

  const result = z
    .object({
      fileDelete: z.object({
        deletedFileIds: z.array(z.string()).nullable(),
        userErrors: z.array(z.object({ message: z.string() })),
      }),
    })
    .parse(
      await adminQuery(
        `mutation DesignFilesDelete($fileIds: [ID!]!) {
          fileDelete(fileIds: $fileIds) {
            deletedFileIds
            userErrors { message code }
          }
        }`,
        { fileIds: [...found.values()].flat() },
        fetchFn,
      ),
    ).fileDelete;
  if (result.userErrors.length > 0) {
    throw new AdminApiError(result.userErrors.map((error) => error.message).join(' '));
  }
  const gone = new Set(result.deletedFileIds ?? []);
  const deleted = [...found]
    .filter(([, ids]) => ids.every((id) => gone.has(id)))
    .map(([name]) => name);
  await takeOffList(new Set(deleted), fetchFn);
  return { deleted, notFound };
}

/** Takes names off the list without deleting anything (files that are already gone). */
export async function dropFromDeletionList(
  names: readonly string[],
  fetchFn?: Fetch,
): Promise<void> {
  await takeOffList(new Set(names), fetchFn);
}
