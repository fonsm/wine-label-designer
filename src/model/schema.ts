// The label design data model and its saved-file format (schema version 12; version 2 added the
// collar label, version 3 letter spacing, version 4 curved text, version 5 graphics from the
// built-in library, version 6 collar templates, version 7 the seal, version 8 the collar sheet,
// version 9 the design ID, version 10 the vertical alignment of texts, version 11 text effects
// and photo spots, version 12 the full cover's kind and panel colour, see migrate.ts).
//
// Units and geometry (decided with the project owner, see docs/specs/design-files-and-uploads.md):
// - All lengths are millimetres. Pixels are derived only for display and export.
// - x/y is the top-left corner of the unrotated element box, measured from the label's trim
//   corner. Bleed lies outside the trim box (for example x = -3).
// - rotation is in degrees, clockwise, around the centre of the element box, in [0, 360).
// - Images are stored once in `assets` as PNG/JPEG data URLs; image elements reference them by id.
//
// Changing anything here that affects saved files needs a new schema version and a migration.
//
// Written with zod/mini (decided by the project owner, 2026-12-16): the editor checks every change
// against it, so it is part of the first load, where zod/mini does the same checks in about a
// third of the size (checks as `.check(z.maxLength(…))` instead of methods like `.max(…)`).
import * as z from 'zod/mini';
import {
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  MAX_LABEL_SIZE_MM,
  MIN_LABEL_SIZE_MM,
} from '../print/geometry';
import { detectImageType } from '../upload/sniff';

export const DESIGN_FILE_FORMAT = 'fonsultancy-wine-label';
/**
 * The format's name before the maker's name changed to Fonsultancy (the owner's decision of
 * 2026-12-05). Files and shop templates saved under it are read as today's format.
 */
export const FORMER_DESIGN_FILE_FORMAT = 'dl-school-wine-label';
export const CURRENT_SCHEMA_VERSION = 12;

/**
 * What a design is (version 12, docs/specs/full-cover-label.md): the label, or the shopper's part
 * of a full cover, which wraps all around the bottle next to a fixed panel of the wine's details.
 */
export const LABEL_KINDS = ['label', 'fullCover'] as const;
export type LabelKind = (typeof LABEL_KINDS)[number];

/** Letter spacing range: slightly tighter than normal, up to one letter's height apart. */
export const MIN_LETTER_SPACING_EM = -0.2;
export const MAX_LETTER_SPACING_EM = 1;

/** Curved text: the angle of the arc, negative bends downward; 360 is a full circle. */
export const MAX_CURVE_DEG = 360;

/** Where a text's lines sit in its box, from top to bottom. */
export const VERTICAL_ALIGNS = ['top', 'middle', 'bottom'] as const;

/** Text effects (version 11): the largest outline, shadow and 3D block, in mm. */
export const MAX_OUTLINE_MM = 5;
export const MAX_SHADOW_OFFSET_MM = 20;
export const MAX_SHADOW_BLUR_MM = 10;
export const MAX_EXTRUDE_DEPTH_MM = 10;

/** A photo's outline (version 11): its box, with rounded corners, an ellipse, or an arch. */
export const PHOTO_CLIPS = ['rect', 'rounded', 'ellipse', 'arch'] as const;

/** The collar label when the shopper has not switched it on. */
export const COLLAR_OFF = { enabled: false, text: '', background: '#ffffff' } as const;

export const DEFAULT_TEMPLATE_ID = 'blank';
export const DEFAULT_BOTTLE_ID = 'bordeaux-750';

/** Coordinates and sizes beyond this are certainly broken files (the label is 90 × 120 mm). */
const MAX_LENGTH_MM = 1000;
const MAX_ELEMENTS = 500;
const MAX_ASSETS = 100;
const MAX_TEXT_LENGTH = 5000;
/** The collar label's text: one short line. */
export const MAX_COLLAR_TEXT_LENGTH = 120;

const slug = z.string().check(z.regex(/^[a-z0-9][a-z0-9-]{0,63}$/));
// Letters, digits, "-" and "_" only, never starting with "_": excludes "__proto__" and similar keys.
const id = z.string().check(z.regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/));
const mm = z.number().check(z.gte(-MAX_LENGTH_MM), z.lte(MAX_LENGTH_MM));
const positiveMm = z.number().check(z.gt(0), z.lte(MAX_LENGTH_MM));
const labelSide = z.number().check(z.gte(MIN_LABEL_SIZE_MM), z.lte(MAX_LABEL_SIZE_MM));
const color = z.string().check(z.regex(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i));

const DATA_URL = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/;

/** PNG or JPEG data URL whose content (magic bytes) matches the declared type. */
const imageDataUrl = z.string().check(
  z.refine((value) => {
    const match = DATA_URL.exec(value);
    if (!match) return false;
    const [, declared, base64 = ''] = match;
    try {
      // 24 base64 characters decode to the first 18 bytes, enough for the signature.
      const head = atob(base64.slice(0, 24));
      const bytes = Uint8Array.from(head, (char) => char.charCodeAt(0));
      return detectImageType(bytes) === declared;
    } catch {
      return false;
    }
  }, 'Must be a PNG or JPEG data URL'),
);

const elementBase = {
  id,
  x: mm,
  y: mm,
  width: positiveMm,
  height: positiveMm,
  rotation: z.number().check(z.gte(0), z.lt(360)),
  opacity: z.number().check(z.gte(0), z.lte(1)),
};

/** A text's style: its font, colour, alignment, spacing and curve. */
const textStyle = {
  fontFamily: z.string().check(z.minLength(1), z.maxLength(100)),
  fontSizePt: z.number().check(z.gt(0), z.lte(500)),
  fontWeight: z.enum(['normal', 'bold']),
  fontStyle: z.enum(['normal', 'italic']),
  color,
  align: z.enum(['left', 'center', 'right']),
  /**
   * Where the lines sit in the box (version 10, decided by the project owner on 2026-12-16):
   * a box made tall enough for a buyer's longer text keeps a short text in place. Without it,
   * at the top (as before). A curved text is centred on its arc and ignores it.
   */
  verticalAlign: z.optional(z.enum(VERTICAL_ALIGNS)),
  lineHeight: z.number().check(z.gt(0), z.lte(10)),
  /** Extra space after each letter, as a share of the font size (0.1 = 10 %). */
  letterSpacingEm: z.number().check(z.gte(MIN_LETTER_SPACING_EM), z.lte(MAX_LETTER_SPACING_EM)),
  /** 0: straight. Otherwise one line on a circle arc of this angle (src/render/curve.ts). */
  curveDeg: z.number().check(z.gte(-MAX_CURVE_DEG), z.lte(MAX_CURVE_DEG)),
};

/**
 * Text effects (version 11, decided by the project owner on 2026-12-18), each optional, sizes in
 * mm, drawn by src/render/textEffects.ts: an outline around the letters, a shadow of the whole
 * text, and a 3D block (the letters repeated behind themselves, `depthMm` towards `angleDeg`,
 * clockwise from the right, like rotation). Without them, a text looks as before.
 */
const textEffects = {
  outline: z.optional(
    z.strictObject({
      color,
      /** How far the outline reaches out from the letters. */
      widthMm: z.number().check(z.gt(0), z.lte(MAX_OUTLINE_MM)),
    }),
  ),
  shadow: z.optional(
    z.strictObject({
      color,
      offsetXMm: z.number().check(z.gte(-MAX_SHADOW_OFFSET_MM), z.lte(MAX_SHADOW_OFFSET_MM)),
      offsetYMm: z.number().check(z.gte(-MAX_SHADOW_OFFSET_MM), z.lte(MAX_SHADOW_OFFSET_MM)),
      /** 0: a hard shadow. */
      blurMm: z.number().check(z.gte(0), z.lte(MAX_SHADOW_BLUR_MM)),
    }),
  ),
  extrude: z.optional(
    z.strictObject({
      color,
      depthMm: z.number().check(z.gt(0), z.lte(MAX_EXTRUDE_DEPTH_MM)),
      angleDeg: z.number().check(z.gte(0), z.lt(360)),
    }),
  ),
};

export const textElementSchema = z.strictObject({
  ...elementBase,
  type: z.literal('text'),
  text: z.string().check(z.maxLength(MAX_TEXT_LENGTH)),
  style: z.strictObject({ ...textStyle, ...textEffects }),
});

/** A collar template's text: no effects, so the collar template format stays as it is. */
const collarTextElementSchema = z.strictObject({
  ...elementBase,
  type: z.literal('text'),
  text: z.string().check(z.maxLength(MAX_TEXT_LENGTH)),
  style: z.strictObject(textStyle),
});

/**
 * A photo. Photo spots (version 11, decided by the project owner on 2026-12-18): a template may
 * leave a photo empty (`assetId` null) for the buyer's own photo; the editor shows a placeholder
 * there, the print shows nothing. `clip` cuts the photo to an outline of its box; without it, the
 * box (as before).
 */
export const imageElementSchema = z.strictObject({
  ...elementBase,
  type: z.literal('image'),
  /** The picture, one of `assets`; null: an empty photo spot. */
  assetId: z.nullable(id),
  style: z.strictObject({
    fit: z.enum(['cover', 'contain', 'stretch']),
    clip: z.optional(z.enum(PHOTO_CLIPS)),
  }),
});

export const shapeElementSchema = z.strictObject({
  ...elementBase,
  type: z.literal('shape'),
  shape: z.enum(['rect', 'ellipse', 'line']),
  style: z.strictObject({
    fill: z.nullable(color),
    stroke: z.nullable(color),
    strokeWidthMm: z.number().check(z.gte(0), z.lte(100)),
    cornerRadiusMm: z.number().check(z.gte(0), z.lte(MAX_LENGTH_MM)),
  }),
});

/**
 * A drawing from the built-in graphics library (src/graphics), by its id: never SVG content.
 * `color` is the colour of a one-colour graphic; null keeps a graphic's own colours.
 */
export const graphicElementSchema = z.strictObject({
  ...elementBase,
  type: z.literal('graphic'),
  graphicId: slug,
  style: z.strictObject({
    color: z.nullable(color),
    fit: z.enum(['contain', 'stretch']),
  }),
});

/** What a collar template is made of: texts, shapes and graphics. */
const collarElementsSchema = z
  .array(
    z.discriminatedUnion('type', [
      collarTextElementSchema,
      shapeElementSchema,
      graphicElementSchema,
    ]),
  )
  .check(z.maxLength(MAX_ELEMENTS));

/**
 * A collar template's seal (version 8; the owner's decisions of 2026-12-06/07): a round medallion
 * on the middle of the band's front, the band running through its middle, cut out with the band
 * as one piece. Its place and size come from the bottle (src/collar/sheet.ts); the template's
 * elements may lie on it. With `photo`, the shopper may fill its circle with their own photo, the
 * elements drawn on top.
 */
export const collarSealSchema = z.strictObject({
  photo: z.boolean(),
});

/**
 * A collar template chosen for the collar (version 8; the owner's decisions of 2026-12-07):
 * designed on the collar sheet, the band and the seal as one shape exactly as printed and cut
 * (src/collar/sheet.ts), in real size; printed as designed and wrapped around the neck in 3D.
 * Texts, shapes and graphics; no photos (only the seal may hold the shopper's). The shopper may
 * change its texts (at most MAX_COLLAR_TEXT_LENGTH characters) and the collar's background
 * colour.
 */
export const collarTemplateSchema = z
  .strictObject({
    /** The shop's template it was made from. */
    id: slug,
    /** A seal on the band's middle, or none. */
    seal: z.nullable(collarSealSchema),
    /** The sheet it was designed on; on another bottle it is centred on that one's. */
    widthMm: positiveMm,
    heightMm: positiveMm,
    /** On the sheet, in its coordinates: on the band, the seal, or across both. */
    elements: collarElementsSchema,
  })
  .check(
    z.superRefine((template, ctx) => {
      const seen = new Set<string>();
      template.elements.forEach((element, index) => {
        if (seen.has(element.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['elements', index, 'id'],
            message: 'Duplicate element id',
          });
        }
        seen.add(element.id);
        if (element.type === 'text' && element.text.length > MAX_COLLAR_TEXT_LENGTH) {
          ctx.addIssue({
            code: 'custom',
            path: ['elements', index, 'text'],
            message: `At most ${String(MAX_COLLAR_TEXT_LENGTH)} characters on a collar`,
          });
        }
      });
    }),
  );

export const elementSchema = z.discriminatedUnion('type', [
  textElementSchema,
  imageElementSchema,
  shapeElementSchema,
  graphicElementSchema,
]);

/**
 * The design format, for a size rule: labels (30 to 300 mm per side), or a collar template's
 * front area while it is designed (smaller, set by the bottle; see collarDesignSchema).
 */
const makeDesignSchema = (side: z.ZodMiniNumber) =>
  z
    .strictObject({
      format: z.literal(DESIGN_FILE_FORMAT),
      schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
      /**
       * One ID per design (src/model/designId.ts), sent with the order as "_Design ID". Templates
       * and designs saved before version 9 have none; a design gets one when it is started or
       * saved.
       */
      designId: z.optional(z.uuid()),
      /** Without it, a label: every design saved before version 12, and every label since. */
      labelKind: z.optional(z.enum(LABEL_KINDS)),
      /**
       * A full cover's own choices: only the panel's colour. The panel's content is never stored:
       * it is drawn from the product's details each time, so a reorder prints the current ones.
       */
      fullCover: z.optional(
        z.strictObject({ panelColor: z.string().check(z.regex(/^#[0-9a-f]{6}$/i)) }),
      ),
      labelSize: z.strictObject({ widthMm: side, heightMm: side }),
      templateId: slug,
      bottleId: slug,
      assets: z
        .record(id, z.strictObject({ dataUrl: imageDataUrl }))
        .check(
          z.refine(
            (assets) => Object.keys(assets).length <= MAX_ASSETS,
            `At most ${String(MAX_ASSETS)} images`,
          ),
        ),
      /** Ordered back to front: later elements are drawn on top. */
      elements: z.array(elementSchema).check(z.maxLength(MAX_ELEMENTS)),
      /**
       * The collar label (neck band), on bottles that have a collar position: switched on by the
       * shopper, with one short text on a background colour. Its font and text colour follow the
       * label (src/collar/defaults.ts).
       */
      collar: z.strictObject({
        enabled: z.boolean(),
        text: z.string().check(z.maxLength(MAX_COLLAR_TEXT_LENGTH)),
        background: z.string().check(z.regex(/^#[0-9a-f]{6}$/i)),
        /** The chosen collar template; without one, the automatic collar (`text`) is drawn. */
        template: z.optional(collarTemplateSchema),
        /** The shopper's photo in the template's seal (one of `assets`), if it has a photo spot. */
        sealPhoto: z.optional(id),
      }),
    })
    .check(
      z.superRefine((design, ctx) => {
        if ((design.labelKind === 'fullCover') !== (design.fullCover !== undefined)) {
          ctx.addIssue({
            code: 'custom',
            path: ['fullCover'],
            message: 'A full cover, and only a full cover, has its panel colour',
          });
        }
        const { sealPhoto } = design.collar;
        if (sealPhoto !== undefined) {
          if (!Object.hasOwn(design.assets, sealPhoto)) {
            ctx.addIssue({
              code: 'custom',
              path: ['collar', 'sealPhoto'],
              message: 'Unknown asset',
            });
          }
          if (!design.collar.template?.seal?.photo) {
            ctx.addIssue({
              code: 'custom',
              path: ['collar', 'sealPhoto'],
              message: "The collar's seal has no photo spot",
            });
          }
        }
        const seen = new Set<string>();
        design.elements.forEach((element, index) => {
          if (seen.has(element.id)) {
            ctx.addIssue({
              code: 'custom',
              path: ['elements', index, 'id'],
              message: 'Duplicate element id',
            });
          }
          seen.add(element.id);
          if (
            element.type === 'image' &&
            element.assetId !== null &&
            !Object.hasOwn(design.assets, element.assetId)
          ) {
            ctx.addIssue({
              code: 'custom',
              path: ['elements', index, 'assetId'],
              message: 'Unknown asset',
            });
          }
        });
      }),
    );

export const designSchema = makeDesignSchema(labelSide);

/**
 * The editor's document while a collar template is designed in the admin: the design format,
 * with the collar's front area (src/collar/template.ts) as its size.
 */
export const collarDesignSchema = makeDesignSchema(positiveMm);

export type Design = z.infer<typeof designSchema>;
export type DesignElement = Design['elements'][number];
export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type GraphicElement = z.infer<typeof graphicElementSchema>;
export type CollarTemplate = z.infer<typeof collarTemplateSchema>;
export type CollarSeal = z.infer<typeof collarSealSchema>;

/** The design's kind: a label unless it says otherwise. */
export function labelKindOf(design: Pick<Design, 'labelKind'>): LabelKind {
  return design.labelKind ?? 'label';
}

export function createEmptyDesign(): Design {
  return {
    format: DESIGN_FILE_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    labelSize: { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM },
    templateId: DEFAULT_TEMPLATE_ID,
    bottleId: DEFAULT_BOTTLE_ID,
    assets: {},
    elements: [],
    collar: { ...COLLAR_OFF },
  };
}
