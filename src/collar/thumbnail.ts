// A collar template's picture for the shop's list and the popup's cards: the collar sheet as it
// is printed (src/collar/sheet.ts), its shape in the background colour, with the seal if the
// template has one, and the template's elements on it.
import { useEffect, useState } from 'react';
import { createEmptyDesign, type CollarTemplate } from '../model/schema';
import { LabelRenderer, prepareDesign } from '../render/renderLabel';
import type { CollarSheet } from './sheet';

/** Longer side of the picture in pixels. */
const THUMBNAIL_PX = 320;

/** The picture as a data URL, or null while it is drawn (or without a sheet). */
export function useCollarThumbnail(
  template: CollarTemplate | null,
  background: string,
  sheet: CollarSheet | null,
): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!template || !sheet) return;
    let active = true;
    const design = {
      ...createEmptyDesign(),
      collar: { enabled: true, text: '', background, template },
    };
    const renderer = new LabelRenderer();
    void prepareDesign(design).then(() => {
      if (!active) return;
      const pxPerMm = THUMBNAIL_PX / Math.max(sheet.widthMm, sheet.heightMm);
      const frame = { x: 0, y: 0, width: sheet.widthMm, height: sheet.heightMm };
      const drawn = renderer.drawCollarSheet(design, template, sheet, frame, pxPerMm);
      const canvas = document.createElement('canvas');
      canvas.width = drawn.width;
      canvas.height = drawn.height;
      const context = canvas.getContext('2d');
      if (context) {
        // The shape, as it is cut out, in the background colour; the elements cut to it.
        context.beginPath();
        sheet.outline(template.seal !== null, 0).forEach((point, index) => {
          const x = point.x * pxPerMm;
          const y = point.y * pxPerMm;
          if (index === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        });
        context.closePath();
        context.fillStyle = background;
        context.fill();
        context.save();
        context.clip();
        context.drawImage(drawn, 0, 0);
        context.restore();
        setSrc(canvas.toDataURL('image/png'));
      }
      renderer.dispose();
    });
    return () => {
      active = false;
    };
  }, [template, background, sheet]);
  return src;
}
