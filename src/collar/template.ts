// Collar templates: shared measures. Since version 8 (the owner's decisions of 2026-12-07) a
// template is designed on the collar sheet as printed (src/collar/sheet.ts) and wrapped around the
// neck for the 3D preview (src/collar/wrap.ts); the straight front area and its bending onto the
// cone of versions 6 and 7 are gone.

/** The template keeps this far from the collar's top and bottom edge (the cut's tolerance). */
export const COLLAR_SAFE_MARGIN_MM = 1.5;

/**
 * The frame around the shopper's photo in the seal (the owner's decision of 2026-12-07): the photo
 * keeps this far inside the seal's edge, the collar's background colour fills the ring, so the
 * photo sits in a frame and the cut never touches it. The same on every bottle.
 */
export const SEAL_PHOTO_FRAME_MM = 2;

/** Pixels as in ImageData: RGBA, rows top to bottom. */
export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}
