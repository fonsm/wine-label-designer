// A sample photo in a candidate's empty photo spot, for the studio's `preview-photo.png`
// (docs/specs/design-studio.md, "Photo templates"): the label as a buyer makes it, with the filter
// the candidate is made for. The pictures are the "Filter" block's own examples. They show people, so these previews stay on this computer (.gitignore).
import ink from '../assets/filters/ink.webp?inline';
import original from '../assets/filters/original.webp?inline';
import sketch from '../assets/filters/sketch.webp?inline';
import udnie from '../assets/filters/udnie.webp?inline';
import type { Design } from '../model/schema';
import type { PhotoFilter } from './candidate';

const PICTURES: Record<PhotoFilter, string> = { original, udnie, sketch, ink };
const ASSET_ID = 'sample-photo';

const isSpot = (element: Design['elements'][number]) =>
  element.type === 'image' && element.assetId === null;

/** Whether the design has an empty photo spot. */
export const hasPhotoSpot = (design: Design): boolean => design.elements.some(isSpot);

/** The design with this picture in every empty photo spot. */
export function withPhoto(design: Design, dataUrl: string): Design {
  return {
    ...design,
    assets: { ...design.assets, [ASSET_ID]: { dataUrl } },
    elements: design.elements.map((element) =>
      element.type === 'image' && element.assetId === null
        ? { ...element, assetId: ASSET_ID }
        : element,
    ),
  };
}

/** Turns black lines on white paper into black lines on a transparent ground (RGBA, in place). */
export function inkOnTransparent(pixels: Uint8ClampedArray): void {
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i + 3] = 255 - (pixels[i] ?? 255);
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
  }
}

/** The design with the sample photo in its empty spots, as the filter makes it (browser only). */
export async function withSamplePhoto(design: Design, filter: PhotoFilter): Promise<Design> {
  const picture = new Image();
  picture.src = PICTURES[filter];
  await picture.decode();
  const canvas = document.createElement('canvas');
  // The examples are small: drawn larger, so that the lines stay smooth on the label.
  canvas.width = picture.naturalWidth * 4;
  canvas.height = picture.naturalHeight * 4;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  // The examples show the drawings on white; the filters make them see-through.
  if (filter === 'sketch' || filter === 'ink') {
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    inkOnTransparent(image.data);
    context.putImageData(image, 0, 0);
  }
  return withPhoto(design, canvas.toDataURL('image/png'));
}
