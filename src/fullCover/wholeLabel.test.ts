import { describe, expect, it } from 'vitest';
import { wholeLabelSize } from './wholeLabel';

describe('wholeLabelSize: the preview picture of the whole full cover', () => {
  it("adds the panel at the design picture's scale, the same height", () => {
    const cover = { widthMm: 247, heightMm: 110, panelWidthMm: 127 };
    const size = wholeLabelSize({ width: 1024, height: 939 }, cover);
    expect(size.pxPerMm).toBeCloseTo(1024 / 120, 9);
    expect(size.width).toBe(Math.round((247 * 1024) / 120));
    expect(size.panelPx).toBe(Math.round((127 * 1024) / 120));
    expect(size.width - size.panelPx).toBe(1024);
    expect(size.height).toBe(939);
  });
});
