// Where the text toolbar floats (decided by the project owner, 2026-12-15): over the top edge of
// the label, unless it would hide the selected text there; then over the bottom edge.

/** Room between the toolbar and the label's edge, and between the toolbar and the text (px). */
export const TOOLBAR_GAP_PX = 8;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

/** The text box's top and bottom on the canvas (px from its top edge), rotation included. */
export function textBoundsPx(
  box: Box,
  pxPerMm: number,
  bleedMm: number,
): { top: number; bottom: number } {
  // A box turns around its centre: half its rotated height above and below the centre.
  const rad = (box.rotation * Math.PI) / 180;
  const halfHeight =
    (Math.abs(box.width * Math.sin(rad)) + Math.abs(box.height * Math.cos(rad))) / 2;
  const centre = bleedMm + box.y + box.height / 2;
  return { top: (centre - halfHeight) * pxPerMm, bottom: (centre + halfHeight) * pxPerMm };
}

/** Whether the toolbar floats over the top or the bottom edge of the canvas. */
export function toolbarSide(
  text: { top: number; bottom: number },
  toolbarHeightPx: number,
  areaHeightPx: number,
): 'top' | 'bottom' {
  const room = toolbarHeightPx + 2 * TOOLBAR_GAP_PX;
  if (text.top >= room) return 'top';
  // Hidden at the top: the bottom, if the text leaves room there; else the top anyway.
  return areaHeightPx - text.bottom >= room ? 'bottom' : 'top';
}
