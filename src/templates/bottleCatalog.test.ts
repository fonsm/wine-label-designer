// The built-in bottles are imported one by one (see bottleCatalog.ts): none may be forgotten.
import { describe, expect, it } from 'vitest';
import { BOTTLE_FILES } from './bottleCatalog';

describe('BOTTLE_FILES', () => {
  it('holds every bottle file of src/templates/data/bottles, as it is', () => {
    const folder = import.meta.glob('./data/bottles/*.json', { eager: true, import: 'default' });
    expect(Object.keys(BOTTLE_FILES).sort()).toEqual(Object.keys(folder).sort());
    for (const [path, data] of Object.entries(folder)) expect(BOTTLE_FILES[path]).toEqual(data);
  });
});
