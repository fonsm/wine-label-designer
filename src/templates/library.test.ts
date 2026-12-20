// The occasion library (docs/specs/templates-and-graphics.md, "The occasion library"): the
// templates the shop owner adds to a bottle in the admin page, one file per label size.
import { describe, expect, it } from 'vitest';
import { upgradeDesign } from '../model/migrate';
import licenses from '../../LICENSES.md?raw';
import { createI18n } from '../i18n';
import { designSchema } from '../model/schema';
import { candidateVersions } from '../studio/catalog';
import { checkCandidate } from '../studio/check';
import { TEMPLATES } from './catalog';
import { LIBRARY, OCCASIONS, occasionOf } from './library';
import { licensedPictures } from './pictures';

const files = import.meta.glob('./data/library/*/*.json', { eager: true, import: 'default' });
const ids = [...new Set(LIBRARY.map((template) => template.id))].sort();
const sizeOf = (widthMm: number, heightMm: number) => `${String(widthMm)}x${String(heightMm)}`;

describe('the occasion library', () => {
  it('has the 82 templates the owner approved on 2026-12-20, each for every label size of the bottles', () => {
    expect(ids).toHaveLength(82);
    for (const id of ids) {
      const sizes = LIBRARY.filter((template) => template.id === id).map(({ design }) =>
        sizeOf(design.labelSize.widthMm, design.labelSize.heightMm),
      );
      expect(sizes.sort(), id).toEqual(['90x100', '90x110', '90x120']);
    }
  });

  it('lies in the folder of its label size, under its id', () => {
    for (const [path, data] of Object.entries(files)) {
      const design = designSchema.parse(upgradeDesign(data));
      const { widthMm, heightMm } = design.labelSize;
      expect(path).toBe(`./data/library/${sizeOf(widthMm, heightMm)}/${design.templateId}.json`);
    }
  });

  it('shares no id with the built-in templates', () => {
    const builtIn = new Set(TEMPLATES.map((template) => template.id));
    expect(ids.filter((id) => builtIn.has(id))).toEqual([]);
  });

  it('has one occasion for each template, and no occasion for a missing one', () => {
    const listed = Object.values(OCCASIONS).flat();
    expect([...listed].sort()).toEqual(ids);
    expect(occasionOf('nussknacker')).toBe('christmas');
    // A built-in template has none of its own.
    expect(occasionOf('classic')).toBe('more');
  });

  it('has a name for each template and occasion in German and English', () => {
    for (const language of ['de', 'en'] as const) {
      const { t } = createI18n(language);
      for (const id of ids)
        expect(t(`library:names.${id}`), `${language} ${id}`).not.toContain('names.');
      for (const occasion of Object.keys(OCCASIONS))
        expect(t(`library:occasions.${occasion}`), occasion).not.toContain('occasions.');
    }
  });

  it('is listed in LICENSES.md', () => {
    expect(licenses).toContain('src/templates/data/library/');
  });

  const candidates = candidateVersions();
  for (const { id, design } of LIBRARY) {
    const { widthMm, heightMm } = design.labelSize;
    it(`${id} (${sizeOf(widthMm, heightMm)}) is an approved candidate and passes every hard check`, () => {
      const versions = candidates.filter((each) => each.candidate.id === id);
      const newest = versions.sort((a, b) => b.candidate.version - a.candidate.version)[0];
      if (!newest) throw new Error(`no candidate ${id}`);
      // Only the owner's approval puts a template here.
      expect(newest.candidate.status).toBe('published');
      // The candidate's file as stored (an older design version, read with its upgrade).
      if (heightMm === 120) expect(design).toEqual(upgradeDesign(newest.design));
      expect(
        checkCandidate(design, newest.candidate, [], {
          labelSize: design.labelSize,
          licensedPictures: licensedPictures(licenses),
        }),
      ).toEqual([]);
    });
  }
});
