import { describe, expect, it } from 'vitest';
import { TEXT_ROLES } from './candidate';
import { STRESS_TEXTS, arcLength, stressDesign } from './stress';
import { sampleCandidate, sampleDesign, sampleText } from './testing';

describe('stress texts', () => {
  it('has a long, realistic buyer text for every role', () => {
    for (const role of TEXT_ROLES) expect(STRESS_TEXTS[role].length, role).toBeGreaterThan(3);
  });

  it('puts the longer of the two texts into each text element', () => {
    const design = sampleDesign([
      sampleText('estate', { text: 'Weingut Ott' }),
      sampleText('vintage', { y: 90, text: 'Jahrgang 2024 · Spätlese' }),
    ]);
    const candidate = sampleCandidate({ fields: { estate: 'estate', vintage: 'vintage' } });
    const stressed = stressDesign(design, candidate);
    const texts = stressed.elements.map((element) => (element.type === 'text' ? element.text : ''));
    expect(texts).toEqual([STRESS_TEXTS.estate, 'Jahrgang 2024 · Spätlese']);
  });

  it('does not change the design it was given', () => {
    const design = sampleDesign();
    const before = JSON.stringify(design);
    stressDesign(design, sampleCandidate());
    expect(JSON.stringify(design)).toBe(before);
  });
});

describe('arcLength', () => {
  it('is the width for a straight line and longer for a curve', () => {
    expect(arcLength(100, 0)).toBe(100);
    expect(arcLength(100, 180)).toBeCloseTo(Math.PI * 50, 6);
    expect(arcLength(100, 90)).toBeGreaterThan(100);
  });

  it('is a full circle as wide as the box at 360°', () => {
    expect(arcLength(100, 360)).toBeCloseTo(Math.PI * 100, 6);
    expect(arcLength(100, -360)).toBeCloseTo(Math.PI * 100, 6);
  });
});
