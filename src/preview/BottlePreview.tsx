// The bottle preview: the label drawn by LabelRenderer, wrapped around a 3D bottle (WebGL), or
// shown on a flat bottle if WebGL is unavailable or too slow. Loaded lazily (LazyBottlePreview).
import { useEffect, useRef, useState } from 'react';
import type { PaperFinish } from './scene';
import { useT } from '../i18n/context';
import type { Design } from '../model/schema';
import { collarBand } from '../collar/geometry';
import { drawCollarPicture, drawSealPicture } from '../collar/render';
import { collarSheet } from '../collar/sheet';
import { LabelRenderer, prepareDesign } from '../render/renderLabel';
import type { BottleShape } from '../templates/bottles';
import { bottleShape } from '../templates/catalog';
import { drawFlatPreview } from './flat';
import { chooseQuality } from './performance';
import { PreviewSection, type PreviewMode } from './PreviewSection';
import { createLatestRunner } from './schedule';
import { keeps3dForTests } from './testSwitch';
import { createViewer, supportsWebGL2, type Viewer } from './viewer';
import { labelWrap, type WrappedSize } from './wrap';
import { drawWholeLabel } from '../fullCover/wholeLabel';
import type { PanelLayout } from '../fullCover/panelLayout';
import type { FullCoverSize } from '../print/geometry';

/** Edits are collected for this long, then drawn at once (well within the 300 ms target). */
const UPDATE_DELAY_MS = 30;
/** Longer side of the label texture: about 220 dpi on a 90 × 120 mm label. */
const LABEL_TEXTURE_MAX_PX = 1024;
/** Resolution of the collar label's picture in the 3D view (sharp at preview sizes). */
const COLLAR_TEXTURE_PX_PER_MM = 8;
/** Resolution of the flat fallback picture, in pixels per millimetre of bottle. */
const FLAT_PX_PER_MM = 3;
/** Frames rendered to decide whether this device is fast enough for 3D. */
const MEASURED_FRAMES = 5;

/** Pause before measuring the 3D speed a second time. */
const RETRY_PAUSE_MS = 500;

type FallbackReason = 'webgl' | 'slow';

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Resolves after the next frame (the viewer renders in requestAnimationFrame before that). */
const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });

/** A full cover's fixed panel and size, for the picture of the whole label. */
export interface PreviewFullCover {
  layout: PanelLayout;
  cover: FullCoverSize;
}

export default function BottlePreview({
  design,
  small = false,
  paper = 'matt',
  bottle: shape,
  fullCover = null,
}: {
  design: Design;
  /** A full cover: its panel is drawn left of the design, and the whole label goes around. */
  fullCover?: PreviewFullCover | null;
  small?: boolean;
  /** The label's paper (the shop popup's last step): matt or glossy. */
  paper?: PaperFinish;
  /** The bottle, if not the design's own (the admin: with the shop's collar height). */
  bottle?: BottleShape | undefined;
}) {
  const t = useT();
  const bottle = shape ?? bottleShape(design.bottleId);
  const [mode, setMode] = useState<PreviewMode>('loading');
  const [reason, setReason] = useState<FallbackReason | null>(null);
  // A new bottle gets a new 3D view, measured again: until then the preview is loading, not
  // still the old bottle's result (React's way to adjust state when a prop changes).
  const [shownBottle, setShownBottle] = useState(bottle);
  if (shownBottle !== bottle) {
    setShownBottle(bottle);
    setMode('loading');
    setReason(null);
  }
  const sectionRef = useRef<HTMLElement>(null);
  // Counts the drawn updates (data-revision, for the browser tests). It keeps counting when the
  // bottle changes and the 3D view is made anew, so a test never reads the old view's count as
  // the new one's.
  const revisionRef = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const pushRef = useRef<((design: Design) => void) | null>(null);
  const paperRef = useRef(paper);
  const fullCoverRef = useRef(fullCover);

  useEffect(() => {
    const stage = stageRef.current;
    const flat = flatRef.current;
    if (!stage || !flat) return;
    const renderer = new LabelRenderer();
    // Its own renderer: each one reuses its canvas, and the label's picture must stay as drawn.
    const collarRenderer = new LabelRenderer();
    // The collar label's picture: one canvas, redrawn for each update.
    const collarCanvas = document.createElement('canvas');
    // A collar template's seal: one canvas too.
    const sealCanvas = document.createElement('canvas');
    // A full cover's whole label: its panel and the design's picture.
    const wholeCanvas = document.createElement('canvas');
    let latest: Design | null = null;
    let measured = false;
    let active = true;

    /** False after unmount, or when the viewer was replaced (TypeScript cannot see `await` changing `active`). */
    const stillShowing = (viewer: Viewer) => active && viewerRef.current === viewer;

    function showFlat(why: FallbackReason) {
      viewerRef.current?.dispose();
      viewerRef.current = null;
      canvas.remove();
      setReason(why);
      setMode('flat');
    }

    // A fresh canvas per viewer: a canvas whose WebGL context was released cannot get a new one.
    const canvas = document.createElement('canvas');
    canvas.className = 'bottle-preview-canvas';
    stage.append(canvas);
    if (supportsWebGL2()) {
      try {
        viewerRef.current = createViewer(canvas, bottle, () => {
          showFlat('webgl');
          if (latest) runner.push(latest);
        });
      } catch {
        viewerRef.current = null;
      }
    }
    if (!viewerRef.current) showFlat('webgl');

    const runner = createLatestRunner<Design>(UPDATE_DELAY_MS, async (next) => {
      await prepareDesign(next);
      if (!active) return;
      const drawn = renderer.draw(next, LABEL_TEXTURE_MAX_PX);
      const cover = fullCoverRef.current;
      const panelColor = next.fullCover?.panelColor;
      const image =
        cover && panelColor
          ? drawWholeLabel(wholeCanvas, drawn, cover.layout, panelColor, cover.cover)
          : drawn;
      const size: WrappedSize = cover && panelColor ? cover.cover : next.labelSize;
      const viewer = viewerRef.current;
      if (viewer) {
        viewer.setFinish(paperRef.current);
        viewer.setLabel(image, size);
        const band = next.collar.enabled ? collarBand(bottle) : null;
        // A collar template: its whole sheet once, wrapped around the neck for the band and cut
        // out for the seal (one picture, so band and seal match).
        const template = band ? next.collar.template : undefined;
        const sheet = template ? collarSheet(bottle) : null;
        const sheetPicture =
          template && sheet
            ? collarRenderer.drawCollarSheet(
                next,
                template,
                sheet,
                { x: 0, y: 0, width: sheet.widthMm, height: sheet.heightMm },
                COLLAR_TEXTURE_PX_PER_MM,
              )
            : null;
        viewer.setCollar(
          band
            ? drawCollarPicture(
                collarCanvas,
                next,
                band,
                COLLAR_TEXTURE_PX_PER_MM,
                sheetPicture && sheet ? { picture: sheetPicture, sheet } : null,
              )
            : null,
        );
        viewer.setSeal(
          template?.seal && sheet && sheetPicture
            ? drawSealPicture(
                sealCanvas,
                next.collar.background,
                sheetPicture,
                sheet,
                COLLAR_TEXTURE_PX_PER_MM,
              )
            : null,
        );
        if (!measured) {
          measured = true;
          const quality = await chooseQuality(
            {
              measure: () => viewer.measureFrames(MEASURED_FRAMES),
              pixelRatio: () => viewer.pixelRatio(),
              setPixelRatio: (ratio) => {
                viewer.setPixelRatio(ratio);
              },
            },
            () => wait(RETRY_PAUSE_MS),
          );
          // Unmounted, or WebGL was lost during the pause (that path redraws on its own).
          if (!stillShowing(viewer)) return;
          // The browser tests' switch keeps 3D (src/preview/testSwitch.ts); the lower resolution
          // the check chose on a slow machine stays.
          if (quality === 'flat' && !keeps3dForTests()) showFlat('slow');
          else setMode('3d');
        }
      }
      if (!viewerRef.current) {
        drawFlatPreview(flat, image, bottle, labelWrap(size, bottle), FLAT_PX_PER_MM);
      }
      // Marks the update as visible once the frame with it is drawn (used by the browser tests).
      await nextFrame();
      revisionRef.current++;
      if (sectionRef.current) sectionRef.current.dataset.revision = String(revisionRef.current);
    });
    pushRef.current = (next) => {
      latest = next;
      runner.push(next);
    };

    return () => {
      active = false;
      runner.cancel();
      pushRef.current = null;
      viewerRef.current?.dispose();
      viewerRef.current = null;
      canvas.remove();
      renderer.dispose();
      collarRenderer.dispose();
    };
  }, [bottle]);

  useEffect(() => {
    // Before the push: the update draws with the full cover it is given now.
    fullCoverRef.current = fullCover;
    pushRef.current?.(design);
  }, [design, bottle, fullCover]);

  useEffect(() => {
    paperRef.current = paper;
    viewerRef.current?.setFinish(paper);
  }, [paper]);

  const message = reason === 'slow' ? t('preview:fallbackSlow') : t('preview:fallbackNoWebgl');
  return (
    <PreviewSection
      mode={mode}
      bottleId={bottle.id}
      paper={paper}
      fallback={reason}
      sectionRef={sectionRef}
      small={small}
    >
      {mode === 'loading' && <p className="editor-hint">{t('preview:loading')}</p>}
      {reason && (
        <p role="status" className="bottle-preview-message">
          {message}
        </p>
      )}
      <div
        ref={stageRef}
        className="bottle-preview-stage"
        role="img"
        aria-label={t('preview:canvasLabel')}
        hidden={mode === 'flat'}
      />
      <canvas
        ref={flatRef}
        className="bottle-preview-flat"
        role="img"
        aria-label={t('preview:flatLabel')}
        hidden={mode !== 'flat'}
      />
    </PreviewSection>
  );
}
