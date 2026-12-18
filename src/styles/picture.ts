// Pictures for the photo styles (docs/specs/editor.md, "Photo styles"): a photo's data URL as
// pixels at the working size, and the styled pixels as a data URL again. Browser only (canvas);
// checked by the browser tests (e2e/styles.spec.ts).

import { blobToDataUrl } from '../editor/ids';
import type { RgbaPixels } from './core';

/** A data URL's picture as a Blob, decoded here (no request, not even to a data: URL). */
function pictureBlob(dataUrl: string): Blob {
  const [head = '', base64 = ''] = dataUrl.split(',', 2);
  const type = /^data:([^;]+);base64$/.exec(head)?.[1] ?? 'application/octet-stream';
  return new Blob([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], { type });
}

interface Size {
  width: number;
  height: number;
}

/**
 * The picture's pixels, scaled smoothly to the size that `sizeFor` gives for its natural size.
 * The picture is decoded only once: a phone's photo takes a while.
 */
export async function pictureToPixels(
  dataUrl: string,
  sizeFor: (natural: Size) => Size,
): Promise<RgbaPixels> {
  const full = await createImageBitmap(pictureBlob(dataUrl));
  try {
    const size = sizeFor({ width: full.width, height: full.height });
    const scaled = await createImageBitmap(full, {
      resizeWidth: size.width,
      resizeHeight: size.height,
      resizeQuality: 'high',
    });
    try {
      const canvas = new OffscreenCanvas(size.width, size.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No 2D canvas');
      context.drawImage(scaled, 0, 0);
      return context.getImageData(0, 0, size.width, size.height);
    } finally {
      scaled.close();
    }
  } finally {
    full.close();
  }
}

const isOpaque = (image: ImageData): boolean => {
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i] !== 255) return false;
  return true;
};

/** The styled picture: a JPEG, or a PNG where the photo had transparent parts. */
export async function pixelsToPicture(image: ImageData): Promise<string> {
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  context.putImageData(image, 0, 0);
  const blob = isOpaque(image)
    ? await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 })
    : await canvas.convertToBlob({ type: 'image/png' });
  return blobToDataUrl(blob);
}
