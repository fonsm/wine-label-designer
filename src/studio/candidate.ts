// A label studio candidate's metadata (design-studio/candidates/<id>/v<n>/candidate.json).
// The design itself is a normal design file next to it (design.json, the app's own format), so
// the editor can open it and an approved candidate becomes a built-in template unchanged.
// See docs/specs/design-studio.md.
import { z } from 'zod';
import { STYLE_IDS } from '../styles/catalog';

/** The library's categories (the owner's brief, 2026-12-16), about five templates each. */
export const CATEGORIES = [
  'french-heritage',
  'modern-luxury',
  'botanical-organic',
  'contemporary-art',
  'vineyard-estate',
  'champagne-prestige',
  'scandinavian-minimal',
  'vintage-artisan',
] as const;

/**
 * What each text on the label is for. Wine buyers replace these texts with their own, so the
 * render check also tries long texts of the same kind (src/studio/stress.ts).
 */
export const TEXT_ROLES = [
  'estate',
  'name',
  'wine',
  'occasion',
  'region',
  'vintage',
  'date',
  'message',
  'detail',
] as const;

/** Roles that can carry the label's main name: one of them is required. */
export const NAME_ROLES: readonly TextRole[] = ['estate', 'name'];

/** The photo filters a template can be made for (src/styles/catalog.ts), or the photo as it is. */
export const PHOTO_FILTERS = ['original', ...STYLE_IDS] as const;
export type PhotoFilter = (typeof PHOTO_FILTERS)[number];

export const CANDIDATE_STATUSES = [
  'pending_review',
  'revision_requested',
  'rejected',
  'approved',
  'published',
] as const;

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const elementId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);
const words = z.string().trim().min(1).max(600);

export const candidateSchema = z.strictObject({
  /** Also the design's templateId; stays the same in every version. */
  id: slug,
  version: z.int().min(1),
  /** The run that made this version (its date, YYYY-MM-DD, or a hand-made run's name). */
  runId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/),
  status: z.enum(CANDIDATE_STATUSES),
  title: z.strictObject({
    de: z.string().trim().min(1).max(40),
    en: z.string().trim().min(1).max(40),
  }),
  category: z.enum(CATEGORIES),
  description: words,
  rationale: words,
  /** Every text is made-up sample copy: no real winery, award or certification. */
  placeholderCopy: z.literal(true),
  /** Text element id → what the text is for. Every text has one. */
  fields: z.record(elementId, z.enum(TEXT_ROLES)),
  /** A template with a photo spot: the filter it is made for (its preview shows it). */
  photoFilter: z.enum(PHOTO_FILTERS).optional(),
  createdAt: z.iso.datetime(),
  /** The workflow and model that made it, e.g. "label-studio/claude-opus-5-5". */
  createdBy: z.string().trim().min(1).max(100),
  /** What changed since the previous version (for a revision). */
  revisionNote: words.optional(),
  /** The description and the reasons in German, for a German admin page (shop mode). */
  de: z.strictObject({ description: words, rationale: words }).optional(),
});

export type Candidate = z.infer<typeof candidateSchema>;
export type Category = Candidate['category'];
export type TextRole = (typeof TEXT_ROLES)[number];
