// Full-cover templates in the admin (docs/specs/full-cover-label.md, "In the admin page"): the
// bottle's full cover with the spec's dummy wine on its panel, and the design a template starts as.
import { describe, expect, it } from 'vitest';
import { createEmptyDesign, CURRENT_SCHEMA_VERSION, type Design } from '../model/schema';
import type { AdminBottle, AdminTemplate } from './api';
import { adminFullCover, fullCoverTemplateDesign } from './fullCover';

const riesling: AdminBottle = {
  id: 'gid://shopify/Metaobject/3',
  handle: 'riesling',
  name: 'Riesling',
  shape: 'schlegel-750',
  labelSize: null,
  templateIds: [],
  collar: false,
  collarHeightMm: null,
  collarTemplateIds: [],
  glassColor: null,
  capsuleColor: null,
  fullCover: { size: { widthMm: 247, heightMm: 110, panelWidthMm: 127 }, templateIds: [] },
};

const offerOf = (bottle: AdminBottle) => {
  const found = adminFullCover(bottle);
  if (!found || 'problem' in found) throw new Error('no full cover');
  return found.offer;
};

describe('adminFullCover', () => {
  it("is the bottle's full cover, with the dummy wine on its panel", () => {
    const offer = offerOf(riesling);
    expect(offer).toMatchObject({
      widthMm: 247,
      heightMm: 110,
      panelWidthMm: 127,
      designArea: { widthMm: 120, heightMm: 110 },
      labelLanguage: 'de',
    });
    expect(offer.wine).toMatchObject({ producer: 'Weingut Muster', spineText: 'RIESLING' });
  });

  it('is null for a bottle without a full cover', () => {
    expect(adminFullCover({ ...riesling, fullCover: undefined })).toBeNull();
  });

  it('says which fields are missing, and what does not fit the bottle', () => {
    expect(adminFullCover({ ...riesling, fullCover: { size: null, templateIds: [] } })).toEqual({
      problem: expect.stringContaining('full_cover_width_mm') as unknown,
    });
    const tooShort = { widthMm: 200, heightMm: 110, panelWidthMm: 127 };
    expect(adminFullCover({ ...riesling, fullCover: { size: tooShort, templateIds: [] } })).toEqual(
      { problem: expect.stringContaining('overlap') as unknown },
    );
  });
});

describe('fullCoverTemplateDesign', () => {
  const template = (design: unknown): AdminTemplate => ({
    id: 'gid://shopify/Metaobject/80',
    handle: 'green',
    name: 'Green',
    design,
  });
  const cover: Design = {
    ...createEmptyDesign(),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    labelSize: { widthMm: 100, heightMm: 100 },
    labelKind: 'fullCover',
    fullCover: { panelColor: '#1f4d2b' },
  };

  it('a new one is an empty full cover at the design area, on the bottle, with a white panel', () => {
    const design = fullCoverTemplateDesign(null, offerOf(riesling), riesling.shape);
    expect(design).toMatchObject({
      labelSize: { widthMm: 120, heightMm: 110 },
      bottleId: 'schlegel-750',
      labelKind: 'fullCover',
      fullCover: { panelColor: '#ffffff' },
      elements: [],
    });
  });

  it("a saved one keeps its panel colour and is fitted to this bottle's design area", () => {
    const design = fullCoverTemplateDesign(template(cover), offerOf(riesling), riesling.shape);
    expect(design).toMatchObject({
      labelSize: { widthMm: 120, heightMm: 110 },
      bottleId: 'schlegel-750',
      fullCover: { panelColor: '#1f4d2b' },
    });
  });

  it("a copy starts from its design, with its panel colour, fitted to this bottle's design area", () => {
    const design = fullCoverTemplateDesign(
      { ...cover, labelSize: { widthMm: 130, heightMm: 110 } },
      offerOf(riesling),
      riesling.shape,
    );
    expect(design).toMatchObject({
      labelSize: { widthMm: 120, heightMm: 110 },
      fullCover: { panelColor: '#1f4d2b' },
    });
  });

  it('a label, or a file that is no design, is not a full-cover template', () => {
    const label = { ...createEmptyDesign(), schemaVersion: CURRENT_SCHEMA_VERSION };
    expect(fullCoverTemplateDesign(template(label), offerOf(riesling), riesling.shape)).toBeNull();
    expect(
      fullCoverTemplateDesign(template('broken'), offerOf(riesling), riesling.shape),
    ).toBeNull();
  });
});
