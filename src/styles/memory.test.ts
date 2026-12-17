import { describe, expect, it } from 'vitest';
import { createStyleMemory } from './memory';

describe('createStyleMemory (the original photos and styled pictures, while the design is open)', () => {
  it('takes the shown picture as the original the first time a photo is styled', () => {
    const memory = createStyleMemory();
    expect(memory.baseFor('logo', 'photo')).toBe('photo');
    expect(memory.original('logo')).toBe('photo');
  });

  it('styles from the original, also when a styled picture is shown', () => {
    const memory = createStyleMemory();
    memory.baseFor('logo', 'photo');
    memory.rememberResult('logo', 'mosaic', 'mosaic-picture');
    expect(memory.baseFor('logo', 'mosaic-picture')).toBe('photo');
  });

  it('knows which style is shown, from the picture (also after undo)', () => {
    const memory = createStyleMemory();
    memory.baseFor('logo', 'photo');
    memory.rememberResult('logo', 'mosaic', 'mosaic-picture');
    memory.rememberResult('logo', 'udnie', 'udnie-picture');
    expect(memory.shownStyle('logo', 'udnie-picture')).toBe('udnie');
    expect(memory.shownStyle('logo', 'mosaic-picture')).toBe('mosaic');
    expect(memory.shownStyle('logo', 'photo')).toBe('original');
    expect(memory.result('logo', 'udnie')).toBe('udnie-picture');
  });

  it('starts again when another picture is shown (a new photo in the same place)', () => {
    const memory = createStyleMemory();
    memory.baseFor('logo', 'photo');
    memory.rememberResult('logo', 'mosaic', 'mosaic-picture');
    expect(memory.baseFor('logo', 'other-photo')).toBe('other-photo');
    expect(memory.result('logo', 'mosaic')).toBeUndefined();
  });

  it('keeps each photo apart (the same photo twice on the label)', () => {
    const memory = createStyleMemory();
    memory.baseFor('a', 'photo');
    memory.rememberResult('a', 'mosaic', 'mosaic-picture');
    expect(memory.shownStyle('b', 'photo')).toBe('original');
    expect(memory.result('b', 'mosaic')).toBeUndefined();
  });
});
