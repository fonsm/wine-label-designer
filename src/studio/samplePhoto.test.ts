import { describe, expect, it } from 'vitest';
import { ideaDetailsOf } from '../admin/templateIdeas';
import type { ImageElement } from '../model/schema';
import { candidateSchema } from './candidate';
import { checkCandidate } from './check';
import { hasPhotoSpot, inkOnTransparent, withPhoto } from './samplePhoto';
import { sampleCandidate, sampleDesign } from './testing';

const spot: ImageElement = {
  id: 'photo',
  type: 'image',
  x: 10,
  y: 30,
  width: 40,
  height: 50,
  rotation: 0,
  opacity: 1,
  assetId: null,
  style: { fit: 'cover', clip: 'ellipse' },
};
const withSpot = () => {
  const design = sampleDesign();
  return { ...design, elements: [...design.elements, spot] };
};

describe('a candidate made for a photo filter', () => {
  it('names the filter it is made for, or none', () => {
    expect(candidateSchema.safeParse(sampleCandidate()).success).toBe(true);
    for (const photoFilter of ['original', 'udnie', 'sketch', 'ink'] as const) {
      expect(candidateSchema.safeParse(sampleCandidate({ photoFilter })).success).toBe(true);
    }
    expect(
      candidateSchema.safeParse(sampleCandidate({ photoFilter: 'mosaic' as never })).success,
    ).toBe(false);
  });

  it('needs a photo spot', () => {
    const codes = (design: ReturnType<typeof sampleDesign>) =>
      checkCandidate(design, sampleCandidate({ photoFilter: 'sketch' }), []).map(
        (issue) => issue.code,
      );
    expect(codes(sampleDesign())).toContain('photo-filter');
    expect(codes(withSpot())).not.toContain('photo-filter');
  });

  it("is not part of a shop idea's details, so the shop's admin page reads them as before", () => {
    expect(ideaDetailsOf(sampleCandidate({ photoFilter: 'ink' }))).toEqual(
      ideaDetailsOf(sampleCandidate()),
    );
  });
});

describe('the sample photo in a photo spot', () => {
  it('knows a design with an empty spot', () => {
    expect(hasPhotoSpot(sampleDesign())).toBe(false);
    expect(hasPhotoSpot(withSpot())).toBe(true);
  });

  it('fills every empty spot, in its place and outline, and leaves the design as it was', () => {
    const design = withSpot();
    const filled = withPhoto(design, 'data:image/png;base64,AAAA');
    const photo = filled.elements.find((element) => element.id === 'photo');
    expect(photo).toMatchObject({ x: 10, y: 30, width: 40, height: 50, style: spot.style });
    expect(photo?.type === 'image' && photo.assetId !== null).toBe(true);
    expect(hasPhotoSpot(filled)).toBe(false);
    expect(hasPhotoSpot(design)).toBe(true);
  });

  it('a drawing is black on a transparent ground, as the filters make it', () => {
    // White paper, a black line, grey.
    const pixels = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 128, 128, 128, 255]);
    inkOnTransparent(pixels);
    expect([...pixels]).toEqual([0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 127]);
  });
});
