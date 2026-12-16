// Sample candidates and designs for the label studio's unit tests.
import {
  createEmptyDesign,
  type Design,
  type DesignElement,
  type GraphicElement,
  type TextElement,
} from '../model/schema';
import type { Candidate } from './candidate';

export function sampleCandidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    id: 'cand-20261216-quiet-gold',
    version: 1,
    runId: '2026-12-16',
    status: 'pending_review',
    title: { de: 'Stilles Gold', en: 'Quiet Gold' },
    category: 'modern-luxury',
    description: 'A centred label with a thin gold frame.',
    rationale: 'Restraint and a clear hierarchy read as premium.',
    placeholderCopy: true,
    fields: { estate: 'estate', wine: 'wine', vintage: 'vintage' },
    createdAt: '2026-12-16T05:00:00Z',
    createdBy: 'label-studio/claude-opus-5-5',
    ...overrides,
  };
}

export function sampleText(
  id: string,
  overrides: Partial<Omit<TextElement, 'style'>> = {},
  style: Partial<TextElement['style']> = {},
): TextElement {
  return {
    id,
    type: 'text',
    x: 10,
    y: 20,
    width: 70,
    height: 10,
    rotation: 0,
    opacity: 1,
    text: 'Weingut Beispiel',
    style: {
      fontFamily: 'Cormorant Garamond',
      fontSizePt: 14,
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#2b2118',
      align: 'center',
      lineHeight: 1.2,
      letterSpacingEm: 0,
      curveDeg: 0,
      ...style,
    },
    ...overrides,
  };
}

export const sampleFrame: DesignElement = {
  id: 'frame',
  type: 'shape',
  shape: 'rect',
  x: 5,
  y: 5,
  width: 80,
  height: 110,
  rotation: 0,
  opacity: 1,
  style: { fill: null, stroke: '#a8874a', strokeWidthMm: 0.4, cornerRadiusMm: 0 },
};

export function sampleGraphic(overrides: Partial<GraphicElement> = {}): DesignElement {
  return {
    id: 'seal',
    type: 'graphic',
    graphicId: 'seal-ring',
    x: 35,
    y: 62,
    width: 20,
    height: 20,
    rotation: 0,
    opacity: 1,
    style: { color: '#a8874a', fit: 'contain' },
    ...overrides,
  };
}

/** A candidate's design: a frame and three texts (estate, wine, vintage). */
export function sampleDesign(elements?: DesignElement[]): Design {
  return {
    ...createEmptyDesign(),
    templateId: 'cand-20261216-quiet-gold',
    elements: elements ?? [
      sampleFrame,
      sampleText('estate', { y: 20 }),
      sampleText('wine', { y: 45 }),
      sampleText('vintage', { y: 90 }),
    ],
  };
}
