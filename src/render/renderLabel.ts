// Draws a design without any editor overlay (no handles, guides or bleed tint): only the trim
// area, as it will look printed. Used for the 3D preview's texture and the 2D fallback.
import Konva from 'konva';
import { toNodePosition } from '../editor/units';
import type { CollarTemplate, Design, DesignElement } from '../model/schema';
import { PAPER_COLOR, elementNode, type ElementNode } from './elementNodes';
import { designFontSpecs, loadFonts } from './fonts';
import { cachedImage, loadImage } from './images';
import { graphicImageUrl, loadGraphicSvg } from '../graphics/load';
import { renderSizePx } from './resolution';
import { shortenToFit } from './shortenText';

/**
 * A collar template's text, shortened if it does not fit its box (the owner's rule: the last
 * whole word that fits, then "…"), measured with Konva's own line breaking. Shoppers type these
 * texts without seeing the box, so nothing may disappear silently.
 */
function fittedCollarText(node: ElementNode): ElementNode {
  if (node.kind !== 'text') return node;
  const { height, text } = node.config;
  if (height === undefined || text === undefined) return node;
  const box = height + 0.5;
  const measure = new Konva.Text({ ...node.config, height: undefined });
  const fits = (candidate: string) => measure.text(candidate).height() <= box;
  const fitted = shortenToFit(text, fits);
  measure.destroy();
  return fitted === text ? node : { kind: 'text', config: { ...node.config, text: fitted } };
}

function createNode({ kind, config }: ElementNode): Konva.Shape {
  switch (kind) {
    case 'text':
      return new Konva.Text(config);
    case 'textPath':
      return new Konva.TextPath(config);
    case 'image':
      return new Konva.Image(config);
    case 'rect':
      return new Konva.Rect(config);
    case 'ellipse':
      return new Konva.Ellipse(config);
    case 'line':
      return new Konva.Line(config);
  }
}

/** Waits until the fonts and images a design uses are ready to draw. */
export async function prepareDesign(design: Design): Promise<void> {
  const dataUrls = design.elements.flatMap((element) =>
    element.type === 'image' ? [design.assets[element.assetId]?.dataUrl ?? ''] : [],
  );
  // The label's graphics, and those of a collar template.
  const collarElements = design.collar.enabled ? (design.collar.template?.elements ?? []) : [];
  const graphics = [...design.elements, ...collarElements].flatMap((element) =>
    element.type === 'graphic' ? [element] : [],
  );
  await Promise.all([
    loadFonts(designFontSpecs(design)),
    ...dataUrls.filter(Boolean).map((dataUrl) => loadImage(dataUrl)),
    // A graphic's picture, once its file is there.
    ...graphics.map(async (element) => {
      await loadGraphicSvg(element.graphicId);
      const url = graphicImageUrl(element);
      if (url) await loadImage(url);
    }),
  ]);
}

/** Owns one off-screen Konva stage and redraws designs into it. Call dispose() when done. */
export class LabelRenderer {
  private readonly stage: Konva.Stage;
  private readonly layer: Konva.Layer;

  constructor() {
    // The container is never attached to the page.
    this.stage = new Konva.Stage({ container: document.createElement('div'), width: 1, height: 1 });
    this.layer = new Konva.Layer({ listening: false });
    // Exactly one canvas pixel per stage pixel, whatever the screen's pixel ratio.
    this.layer.getCanvas().setPixelRatio(1);
    this.stage.add(this.layer);
  }

  /**
   * Draws the design (call prepareDesign first, or images still loading are left out) with its
   * longer side maxSidePx pixels. Returns the canvas, which is reused by the next draw.
   */
  draw(design: Design, maxSidePx: number): HTMLCanvasElement {
    const { width, height, pxPerMm } = renderSizePx(design.labelSize, maxSidePx);
    this.stage.size({ width, height });
    this.layer.destroyChildren();
    this.layer.add(new Konva.Rect({ width, height, fill: PAPER_COLOR }));
    for (const element of design.elements) {
      const node = elementNode(element, design, pxPerMm, cachedImage);
      if (!node) continue;
      const group = new Konva.Group({
        ...toNodePosition(element, pxPerMm),
        rotation: element.rotation,
        opacity: element.opacity,
      });
      group.add(createNode(node));
      this.layer.add(group);
    }
    this.layer.draw();
    return this.layer.getNativeCanvasElement();
  }

  /**
   * Draws one element alone, unrotated and without opacity, filling widthPx × heightPx on a
   * transparent background (for the PDF, which places, rotates and fades it itself).
   */
  drawElement(element: DesignElement, design: Design, widthPx: number, heightPx: number) {
    const pxPerMm = widthPx / element.width;
    this.stage.size({ width: widthPx, height: heightPx });
    this.layer.destroyChildren();
    const node = elementNode(element, design, pxPerMm, cachedImage);
    if (node) this.layer.add(createNode(node));
    this.layer.draw();
    return this.layer.getNativeCanvasElement();
  }

  /**
   * A collar template's elements on a transparent picture of its size (the collar's background
   * is drawn under it): for the 3D preview's collar and, bent, for print.
   */
  drawCollarTemplate(design: Design, template: CollarTemplate, pxPerMm: number) {
    const width = Math.max(1, Math.round(template.widthMm * pxPerMm));
    const height = Math.max(1, Math.round(template.heightMm * pxPerMm));
    this.stage.size({ width, height });
    this.layer.destroyChildren();
    for (const element of template.elements) {
      const drawn = elementNode(element, design, pxPerMm, cachedImage);
      if (!drawn) continue;
      const node = fittedCollarText(drawn);
      const group = new Konva.Group({
        ...toNodePosition(element, pxPerMm),
        rotation: element.rotation,
        opacity: element.opacity,
      });
      group.add(createNode(node));
      this.layer.add(group);
    }
    this.layer.draw();
    return this.layer.getNativeCanvasElement();
  }

  dispose(): void {
    this.stage.destroy();
  }
}
