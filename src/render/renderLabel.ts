// Draws a design without any editor overlay (no handles, guides or bleed tint): only the trim
// area, as it will look printed, except that an empty photo spot shows its figure (photoSpot.ts;
// the PDF, drawn element by element, never does). Used for the 3D preview's texture and the 2D fallback.
import {
  Ellipse,
  Group,
  KonvaImage,
  KonvaText,
  Layer,
  Line,
  Rect,
  Shape,
  Stage,
  TextPath,
} from './konva';
import { effectTextConfig } from './drawTextEffects';
import { NO_REACH, type Reach } from './textEffects';
import { tracePath } from './clip';
import { drawPhotoSpot } from './photoSpot';
import { toNodePosition } from '../editor/units';
import type { CollarTemplate, Design, DesignElement, ImageElement } from '../model/schema';
import type { CollarSheet } from '../collar/sheet';
import { PAPER_COLOR, elementNode, type ElementNode } from './elementNodes';
import { designFontSpecs, loadFonts } from './fonts';
import { cachedImage, loadImage } from './images';
import { graphicImageUrl, loadGraphicSvg } from '../graphics/load';
import { renderSizePx } from './resolution';
import { shortenToFit } from './shortenText';
import { sealPhotoDiameterMm, sealPhotoUrl } from '../collar/seal';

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
  const measure = new KonvaText({ ...node.config, height: undefined });
  const fits = (candidate: string) => measure.text(candidate).height() <= box;
  const fitted = shortenToFit(text, fits);
  measure.destroy();
  return fitted === text ? node : { kind: 'text', config: { ...node.config, text: fitted } };
}

function createNode(node: ElementNode): Shape | Group {
  switch (node.kind) {
    case 'effectText':
      return new Shape(effectTextConfig(node));
    case 'text':
      return new KonvaText(node.config);
    case 'textPath':
      return new TextPath(node.config);
    case 'image': {
      const image = new KonvaImage(node.config);
      const { clip } = node;
      if (!clip) return image;
      // Cut to the photo's outline (clip.ts).
      const group = new Group({
        clipFunc: (context) => {
          tracePath(context, clip);
        },
      });
      group.add(image);
      return group;
    }
    case 'rect':
      return new Rect(node.config);
    case 'ellipse':
      return new Ellipse(node.config);
    case 'line':
      return new Line(node.config);
  }
}

function createdNode(node: ElementNode | null): Shape | Group | null {
  return node && createNode(node);
}

/** An empty photo spot, for pictures on screen (photoSpot.ts). */
function emptySpotNode(element: ImageElement, pxPerMm: number): Shape {
  return new Shape({
    listening: false,
    sceneFunc: (context) => {
      drawPhotoSpot(
        context._context,
        element.style.clip,
        element.width * pxPerMm,
        element.height * pxPerMm,
      );
    },
  });
}

/** Waits until the fonts and images a design uses are ready to draw. */
export async function prepareDesign(design: Design): Promise<void> {
  const template = design.collar.enabled ? design.collar.template : undefined;
  const dataUrls = [
    ...design.elements.flatMap((element) =>
      element.type === 'image' && element.assetId !== null
        ? [design.assets[element.assetId]?.dataUrl ?? '']
        : [],
    ),
    // The shopper's photo in the seal.
    template ? (sealPhotoUrl(design) ?? '') : '',
  ];
  // The label's graphics, and those of a collar template (its band and its seal).
  const collarElements = template?.elements ?? [];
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
  private readonly stage: Stage;
  private readonly layer: Layer;

  constructor() {
    // The container is never attached to the page.
    this.stage = new Stage({ container: document.createElement('div'), width: 1, height: 1 });
    this.layer = new Layer({ listening: false });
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
    this.layer.add(new Rect({ width, height, fill: PAPER_COLOR }));
    for (const element of design.elements) {
      const node =
        element.type === 'image' && element.assetId === null
          ? emptySpotNode(element, pxPerMm)
          : createdNode(elementNode(element, design, pxPerMm, cachedImage));
      if (!node) continue;
      const group = new Group({
        ...toNodePosition(element, pxPerMm),
        rotation: element.rotation,
        opacity: element.opacity,
      });
      group.add(node);
      this.layer.add(group);
    }
    this.layer.draw();
    return this.layer.getNativeCanvasElement();
  }

  /**
   * Draws one element alone, unrotated and without opacity, filling widthPx × heightPx on a
   * transparent background (for the PDF, which places, rotates and fades it itself). `reach`:
   * the room around its box (mm) for a text's effects, included in widthPx × heightPx.
   */
  drawElement(
    element: DesignElement,
    design: Design,
    widthPx: number,
    heightPx: number,
    reach: Reach = NO_REACH,
  ) {
    const pxPerMm = widthPx / (element.width + reach.left + reach.right);
    this.stage.size({ width: widthPx, height: heightPx });
    this.layer.destroyChildren();
    const node = elementNode(element, design, pxPerMm, cachedImage);
    if (node) {
      const group = new Group({ x: reach.left * pxPerMm, y: reach.top * pxPerMm });
      group.add(createNode(node));
      this.layer.add(group);
    }
    this.layer.draw();
    return this.layer.getNativeCanvasElement();
  }

  /**
   * A part of a collar template's sheet (src/collar/sheet.ts) on a transparent picture: `frame`
   * in the sheet's coordinates (mm), at pxPerMm. First the shopper's photo, filling the seal's
   * circle (if the seal has a photo spot and a photo), then the template's elements as designed
   * (texts shortened if they do not fit). A template made for another bottle's sheet is centred
   * on this one. The background colour is the caller's.
   */
  drawCollarSheet(
    design: Design,
    template: CollarTemplate,
    sheet: CollarSheet,
    frame: { x: number; y: number; width: number; height: number },
    pxPerMm: number,
  ) {
    const width = Math.max(1, Math.round(frame.width * pxPerMm));
    const height = Math.max(1, Math.round(frame.height * pxPerMm));
    this.stage.size({ width, height });
    this.layer.destroyChildren();
    const toPx = (point: { x: number; y: number }) => ({
      x: (point.x - frame.x) * pxPerMm,
      y: (point.y - frame.y) * pxPerMm,
    });
    const photoUrl = template.seal?.photo ? sealPhotoUrl(design) : null;
    const photo = photoUrl ? cachedImage(photoUrl) : null;
    if (photo) {
      const centre = toPx(sheet.seal.centre);
      // Inside its frame: the background colour shows in the ring around it.
      const radius = (sealPhotoDiameterMm(sheet.seal.diameterMm) / 2) * pxPerMm;
      const circle = new Group({
        clipFunc: (context) => {
          context.arc(centre.x, centre.y, radius, 0, 2 * Math.PI);
        },
      });
      // Fills the circle, cropped like "cover".
      const size = 2 * radius;
      const scale = Math.max(size / photo.naturalWidth, size / photo.naturalHeight);
      const photoWidth = photo.naturalWidth * scale;
      const photoHeight = photo.naturalHeight * scale;
      circle.add(
        new KonvaImage({
          image: photo,
          x: centre.x - photoWidth / 2,
          y: centre.y - photoHeight / 2,
          width: photoWidth,
          height: photoHeight,
        }),
      );
      this.layer.add(circle);
    }
    // The sheet's 0, 0 on the picture, and a template made for another sheet centred on this one.
    const origin = toPx({
      x: (sheet.widthMm - template.widthMm) / 2,
      y: (sheet.heightMm - template.heightMm) / 2,
    });
    for (const element of template.elements) {
      const drawn = elementNode(element, design, pxPerMm, cachedImage);
      if (!drawn) continue;
      const position = toNodePosition(element, pxPerMm);
      const group = new Group({
        x: position.x + origin.x,
        y: position.y + origin.y,
        rotation: element.rotation,
        opacity: element.opacity,
      });
      group.add(createNode(fittedCollarText(drawn)));
      this.layer.add(group);
    }
    this.layer.draw();
    return this.layer.getNativeCanvasElement();
  }

  dispose(): void {
    this.stage.destroy();
  }
}
