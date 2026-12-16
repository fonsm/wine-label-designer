// Checks every candidate in design-studio/candidates/ (docs/specs/design-studio.md): valid
// metadata, the hard checks, and a passed report from `npm run studio:render` for exactly this
// version of the design, with its previews. CI runs this, so a broken candidate cannot merge.
import { describe, expect, it } from 'vitest';
import licenses from '../../LICENSES.md?raw';
import { TEMPLATES } from '../templates/catalog';
import { licensedPictures } from '../templates/pictures';
import { templateChecksum } from '../templates/thumbnails';
import { candidateSchema } from './candidate';
import { candidateVersions, incompleteDirs, latestVersions } from './catalog';
import { checkCandidate, type Issue } from './check';

const reports = import.meta.glob<{ checksum: string; passed: boolean; issues: Issue[] }>(
  '../../design-studio/candidates/*/v*/report.json',
  { eager: true, import: 'default' },
);
const previews = import.meta.glob('../../design-studio/candidates/*/v*/preview*.png');

const RERUN = 'Run "npm run studio:render" after changing a candidate.';

describe('label studio candidates', () => {
  it('has no folder with only a design or only its metadata', () => {
    expect(incompleteDirs()).toEqual([]);
  });

  const others = [
    ...TEMPLATES.map((template) => ({ id: template.id, design: template.design })),
    ...latestVersions().map((entry) => ({ id: entry.candidate.id, design: entry.design })),
  ];

  for (const { dir, design, candidate } of candidateVersions()) {
    describe(dir, () => {
      it('has valid metadata', () => {
        expect(candidateSchema.safeParse(candidate).error?.issues ?? []).toEqual([]);
      });

      it('lies in the folder of its id and version', () => {
        expect(dir).toBe(`design-studio/candidates/${candidate.id}/v${String(candidate.version)}`);
      });

      it('passes every hard check', () => {
        expect(
          checkCandidate(design, candidate, others, {
            licensedPictures: licensedPictures(licenses),
          }),
        ).toEqual([]);
      });

      it('has a passed render report for this version, and its previews', async () => {
        const report = reports[`../../${dir}/report.json`];
        expect(report, `report.json missing. ${RERUN}`).toBeDefined();
        expect(report?.checksum, RERUN).toBe(await templateChecksum(design));
        expect(report?.issues).toEqual([]);
        expect(report?.passed).toBe(true);
        expect(Object.keys(previews)).toContain(`../../${dir}/preview.png`);
        expect(Object.keys(previews)).toContain(`../../${dir}/preview-stress.png`);
      });
    });
  }
});
