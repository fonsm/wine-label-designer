// Renders every label studio candidate with the app's own label renderer and checks it, for
// scripts/studio-render.mjs: the hard checks (check.ts) and whether every text fits its box, as
// designed and with long buyer texts (stress.ts), measured with Konva's own line breaking.
// The result is put on window.studio; the script writes the previews and report.json.
import '../fonts/fonts.css';
import { LabelRenderer, prepareDesign } from '../render/renderLabel';
import { renderSizePx } from '../render/resolution';
import licenses from '../../LICENSES.md?raw';
import { TEMPLATES } from '../templates/catalog';
import { licensedPictures } from '../templates/pictures';
import { templateChecksum } from '../templates/thumbnails';
import { candidateVersions, latestVersions } from './catalog';
import { checkCandidate, type Issue } from './check';
import { fitIssues } from './fit';
import { hasPhotoSpot, withSamplePhoto } from './samplePhoto';
import { stressDesign } from './stress';

/** Longer side of a candidate's preview, in pixels. */
const PREVIEW_PX = 1200;

export interface StudioResult {
  dir: string;
  checksum: string;
  preview: string;
  stressPreview: string;
  /** With a sample photo in its photo spot, as its filter makes it; null without a spot. */
  photoPreview: string | null;
  issues: Issue[];
}

async function renderAll(): Promise<StudioResult[]> {
  const renderer = new LabelRenderer();
  const latest = latestVersions();
  const others = [
    ...TEMPLATES.map((template) => ({ id: template.id, design: template.design })),
    ...latest.map((entry) => ({ id: entry.candidate.id, design: entry.design })),
  ];
  const results: StudioResult[] = [];
  try {
    for (const { dir, design, candidate } of candidateVersions()) {
      const issues = checkCandidate(design, candidate, others, {
        licensedPictures: licensedPictures(licenses),
      });
      const stressed = stressDesign(design, candidate);
      await prepareDesign(design);
      await prepareDesign(stressed);
      const { pxPerMm } = renderSizePx(design.labelSize, PREVIEW_PX);
      issues.push(
        ...fitIssues(design, pxPerMm, 'As designed:'),
        ...fitIssues(stressed, pxPerMm, 'Buyer texts:'),
      );
      const preview = renderer.draw(design, PREVIEW_PX).toDataURL('image/png');
      const stressPreview = renderer.draw(stressed, PREVIEW_PX).toDataURL('image/png');
      let photoPreview: string | null = null;
      if (hasPhotoSpot(design)) {
        const filled = await withSamplePhoto(design, candidate.photoFilter ?? 'original');
        await prepareDesign(filled);
        photoPreview = renderer.draw(filled, PREVIEW_PX).toDataURL('image/png');
      }
      results.push({
        dir,
        checksum: await templateChecksum(design),
        preview,
        stressPreview,
        photoPreview,
        issues,
      });
    }
  } finally {
    renderer.dispose();
  }
  return results;
}

(window as unknown as { studio: Promise<StudioResult[]> }).studio = renderAll();
