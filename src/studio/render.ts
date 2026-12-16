// Renders every label studio candidate with the app's own label renderer and checks it, for
// scripts/studio-render.mjs: the hard checks (check.ts) and whether every text fits its box, as
// designed and with long buyer texts (stress.ts), measured with Konva's own line breaking.
// The result is put on window.studio; the script writes the previews and report.json.
import { KonvaText } from '../render/konva';
import '../fonts/fonts.css';
import type { Design } from '../model/schema';
import { elementNode } from '../render/elementNodes';
import { LabelRenderer, prepareDesign } from '../render/renderLabel';
import { renderSizePx } from '../render/resolution';
import licenses from '../../LICENSES.md?raw';
import { TEMPLATES } from '../templates/catalog';
import { licensedPictures } from '../templates/pictures';
import { templateChecksum } from '../templates/thumbnails';
import { candidateVersions, latestVersions } from './catalog';
import { checkCandidate, type Issue } from './check';
import { arcLength, stressDesign } from './stress';

/** Longer side of a candidate's preview, in pixels. */
const PREVIEW_PX = 1200;
/** Rounding slack when comparing measured and available sizes, in pixels. */
const SLACK_PX = 0.5;

export interface StudioResult {
  dir: string;
  checksum: string;
  preview: string;
  stressPreview: string;
  issues: Issue[];
}

/** Texts that do not fit their box in this design (`label` names the variant in messages). */
function fitIssues(design: Design, pxPerMm: number, label: string): Issue[] {
  const issues: Issue[] = [];
  for (const element of design.elements) {
    if (element.type !== 'text') continue;
    const node = elementNode(element, design, pxPerMm, () => null);
    if (!node) continue;
    const width = element.width * pxPerMm;
    const height = element.height * pxPerMm;
    if (node.kind === 'textPath') {
      const { fontFamily, fontSize, fontStyle, letterSpacing, text } = node.config;
      const line = new KonvaText({
        fontFamily,
        fontSize,
        fontStyle,
        letterSpacing,
        text,
        wrap: 'none',
      });
      const length = arcLength(width, element.style.curveDeg);
      if (line.width() > length + SLACK_PX) {
        issues.push({
          code: 'text-fit',
          message: `${label} ${element.id}: curved text needs ${String(Math.round(line.width()))} px, its arc is ${String(Math.round(length))} px`,
        });
      }
      line.destroy();
      continue;
    }
    if (node.kind !== 'text') continue;
    const measure = new KonvaText({ ...node.config, height: undefined });
    if (measure.height() > height + SLACK_PX) {
      issues.push({
        code: 'text-fit',
        message: `${label} ${element.id}: text needs ${String(Math.round(measure.height()))} px height, its box has ${String(Math.round(height))} px`,
      });
    }
    for (const word of element.text.split(/\s+/).filter(Boolean)) {
      measure.setAttrs({ text: word, width: undefined, wrap: 'none' });
      if (measure.width() > width + SLACK_PX) {
        issues.push({
          code: 'text-fit',
          message: `${label} ${element.id}: "${word}" is wider than its box`,
        });
      }
    }
    measure.destroy();
  }
  return issues;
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
      results.push({
        dir,
        checksum: await templateChecksum(design),
        preview,
        stressPreview,
        issues,
      });
    }
  } finally {
    renderer.dispose();
  }
  return results;
}

(window as unknown as { studio: Promise<StudioResult[]> }).studio = renderAll();
