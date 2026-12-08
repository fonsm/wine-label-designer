import { describe, expect, it } from 'vitest';
import { newDesignId, withDesignId } from './designId';
import { createEmptyDesign, designSchema } from './schema';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newDesignId', () => {
  it('is a random UUID (version 4), different every time', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newDesignId()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(UUID_V4);
  });
});

describe('withDesignId', () => {
  it('gives a design without an ID a new one, and the design stays valid', () => {
    const design = createEmptyDesign();
    const withId = withDesignId(design);
    expect(withId.designId).toMatch(UUID_V4);
    expect(withId).toEqual({ ...design, designId: withId.designId });
    expect(designSchema.safeParse(withId).success).toBe(true);
  });

  it('keeps the ID a design already has: one ID per design, also when it is saved again', () => {
    const design = { ...createEmptyDesign(), designId: newDesignId() };
    expect(withDesignId(design)).toBe(design);
  });
});
