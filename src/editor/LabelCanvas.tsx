import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ellipse,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Shape,
  Stage,
  Text,
  TextPath,
  Transformer,
} from 'react-konva';
import type { Design, DesignElement } from '../model/schema';
import { elementNode } from '../render/elementNodes';
import { LABEL_SURFACE, type EditSurface } from './surface';
import { designFontSpecs, loadFonts } from '../render/fonts';
import { cachedImage, loadImage } from '../render/images';
import { MIN_ELEMENT_SIZE_MM, type ElementPatch } from './operations';
import { SNAP_THRESHOLD_PX, snapBox, snapGuides, type Guides } from './snap';
import { fromNodePosition, toNodePosition } from './units';
import { GRAPHIC_DRAG_TYPE } from '../graphics/library';
import { graphicImageUrl, loadGraphicSvg } from '../graphics/load';

interface LabelCanvasProps {
  design: Design;
  selectedId: string | null;
  label: string;
  helpId: string;
  onSelect: (id: string | null) => void;
  onChange: (id: string, patch: ElementPatch) => void;
  onEditText: (id: string) => void;
  /** Bleed, safety margin and paper colour around the design (a collar template has its own). */
  surface?: EditSurface;
  /** A graphic from the gallery dropped on the label, at this point (label mm). */
  onDropGraphic?: (graphicId: string, at: { x: number; y: number }) => void;
}

interface ActiveGuides {
  vertical: number | null;
  horizontal: number | null;
}

/** A shape's points (mm) as Konva's flat list of pixels, from `origin` (px). */
function toPoints(points: readonly { x: number; y: number }[], origin: number, pxPerMm: number) {
  return points.flatMap((point) => [origin + point.x * pxPerMm, origin + point.y * pxPerMm]);
}

const COLORS = {
  bleed: 'rgba(0, 0, 0, 0.07)',
  /** Outside a shaped surface (cut away). */
  outside: 'rgba(240, 240, 240, 0.8)',
  /** A shaped surface's safety margin: faint. */
  safeFaint: 'rgba(0, 0, 0, 0.22)',
  trim: '#8a8a8a',
  safe: '#b8b8b8',
  guide: '#d6336c',
  handle: '#2563eb',
};

/** Shows the design on a Konva stage. The design is read-only here; changes go through onChange. */
export function LabelCanvas({
  design,
  selectedId,
  label,
  helpId,
  onSelect,
  onChange,
  onEditText,
  onDropGraphic,
  surface = LABEL_SURFACE,
}: LabelCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const dragGuides = useRef<Guides>({ vertical: [], horizontal: [] });
  const [width, setWidth] = useState(0);
  const [guides, setGuides] = useState<ActiveGuides | null>(null);
  const fontsVersion = useFontsVersion(design);
  // Bigger handles on touch screens. (No window during server-side rendering in unit tests.)
  const coarsePointer = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
    [],
  );

  // The stage fills the wrapper's width; the zoom follows from that.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(wrapper);
    return () => {
      observer.disconnect();
    };
  }, []);

  const { widthMm, heightMm } = design.labelSize;
  const totalWidthMm = widthMm + 2 * surface.bleedMm;
  const totalHeightMm = heightMm + 2 * surface.bleedMm;
  const pxPerMm = width / totalWidthMm;
  const origin = surface.bleedMm * pxPerMm;
  const selected = design.elements.find((element) => element.id === selectedId) ?? null;

  // Attach the resize/rotate handles to the selected element.
  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    const node = selectedId
      ? stage.findOne((candidate: Konva.Node) => candidate.id() === selectedId)
      : undefined;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, design, pxPerMm, fontsVersion]);

  function handlePointerDownOnStage(event: KonvaEventObject<MouseEvent | TouchEvent>) {
    if (event.target === event.target.getStage() || event.target.name() === 'background')
      onSelect(null);
  }

  function handleDragMove(element: DesignElement, event: KonvaEventObject<DragEvent>) {
    const node = event.target;
    const position = fromNodePosition(node.position(), element, pxPerMm);
    const snapped = snapBox(
      { ...element, ...position },
      dragGuides.current,
      SNAP_THRESHOLD_PX / pxPerMm,
    );
    node.position(toNodePosition({ ...element, x: snapped.x, y: snapped.y }, pxPerMm));
    setGuides({ vertical: snapped.vertical, horizontal: snapped.horizontal });
  }

  function handleDragEnd(element: DesignElement, event: KonvaEventObject<DragEvent>) {
    const position = fromNodePosition(event.target.position(), element, pxPerMm);
    setGuides(null);
    onChange(element.id, position);
  }

  function handleTransformEnd(element: DesignElement, event: KonvaEventObject<Event>) {
    const node = event.target;
    const size = {
      width: element.width * Math.abs(node.scaleX()),
      height: element.height * Math.abs(node.scaleY()),
      rotation: node.rotation(),
    };
    node.scale({ x: 1, y: 1 });
    onChange(element.id, { ...size, ...fromNodePosition(node.position(), size, pxPerMm) });
  }

  return (
    <div
      ref={wrapperRef}
      className="label-canvas"
      style={surface.atMostPrintSize ? { maxWidth: `${String(totalWidthMm)}mm` } : undefined}
      data-testid="label-canvas"
      role="application"
      aria-label={label}
      aria-describedby={helpId}
      onDragOver={(event) => {
        if (!onDropGraphic || !event.dataTransfer.types.includes(GRAPHIC_DRAG_TYPE)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={(event) => {
        const graphicId = event.dataTransfer.getData(GRAPHIC_DRAG_TYPE);
        const wrapper = wrapperRef.current;
        if (!onDropGraphic || !graphicId || !wrapper || pxPerMm <= 0) return;
        event.preventDefault();
        const box = wrapper.getBoundingClientRect();
        onDropGraphic(graphicId, {
          x: (event.clientX - box.left - origin) / pxPerMm,
          y: (event.clientY - box.top - origin) / pxPerMm,
        });
      }}
      tabIndex={0}
    >
      {width > 0 && (
        <Stage
          ref={stageRef}
          width={totalWidthMm * pxPerMm}
          height={totalHeightMm * pxPerMm}
          onMouseDown={handlePointerDownOnStage}
          onTouchStart={handlePointerDownOnStage}
        >
          <Layer>
            {surface.shape ? (
              <Line
                name="background"
                points={toPoints(surface.shape.outline, origin, pxPerMm)}
                closed
                fill={surface.paper}
              />
            ) : (
              <Rect
                name="background"
                width={totalWidthMm * pxPerMm}
                height={totalHeightMm * pxPerMm}
                fill={surface.paper}
              />
            )}
          </Layer>
          <Layer>
            <Group x={origin} y={origin}>
              {design.elements.map((element) => (
                <Group
                  key={element.id}
                  id={element.id}
                  {...toNodePosition(element, pxPerMm)}
                  rotation={element.rotation}
                  opacity={element.opacity}
                  draggable
                  onMouseDown={() => {
                    onSelect(element.id);
                  }}
                  onTouchStart={() => {
                    onSelect(element.id);
                  }}
                  onDblClick={() => {
                    if (element.type === 'text') onEditText(element.id);
                  }}
                  onDblTap={() => {
                    if (element.type === 'text') onEditText(element.id);
                  }}
                  onDragStart={() => {
                    dragGuides.current = snapGuides(design, element.id, surface);
                    onSelect(element.id);
                  }}
                  onDragMove={(event) => {
                    handleDragMove(element, event);
                  }}
                  onDragEnd={(event) => {
                    handleDragEnd(element, event);
                  }}
                  onTransformEnd={(event) => {
                    handleTransformEnd(element, event);
                  }}
                >
                  {/* Invisible hit area: the whole box is grabbable, also for thin text. */}
                  <Rect
                    width={element.width * pxPerMm}
                    height={element.height * pxPerMm}
                    fill="rgba(0,0,0,0)"
                  />
                  <ElementContent
                    element={element}
                    design={design}
                    pxPerMm={pxPerMm}
                    fontsVersion={fontsVersion}
                  />
                </Group>
              ))}
            </Group>
            <Transformer
              ref={transformerRef}
              rotateEnabled
              flipEnabled={false}
              keepRatio={
                selected?.type === 'image' ||
                (selected?.type === 'graphic' && selected.style.fit === 'contain')
              }
              rotationSnaps={[0, 90, 180, 270]}
              rotationSnapTolerance={4}
              anchorSize={coarsePointer ? 22 : 10}
              rotateAnchorOffset={coarsePointer ? 36 : 24}
              anchorStroke={COLORS.handle}
              borderStroke={COLORS.handle}
              boundBoxFunc={(oldBox, newBox) =>
                Math.abs(newBox.width) < MIN_ELEMENT_SIZE_MM * pxPerMm ||
                Math.abs(newBox.height) < MIN_ELEMENT_SIZE_MM * pxPerMm
                  ? oldBox
                  : newBox
              }
            />
          </Layer>
          <Layer listening={false}>
            <Overlay
              widthMm={widthMm}
              heightMm={heightMm}
              pxPerMm={pxPerMm}
              guides={guides}
              surface={surface}
            />
          </Layer>
        </Stage>
      )}
    </div>
  );
}

/** Bleed area, trim line, safe margin and active snap guides. */
function Overlay({
  widthMm,
  heightMm,
  pxPerMm,
  guides,
  surface,
}: {
  widthMm: number;
  heightMm: number;
  pxPerMm: number;
  guides: ActiveGuides | null;
  surface: EditSurface;
}) {
  const s = pxPerMm;
  const b = surface.bleedMm * s;
  const w = widthMm * s;
  const h = heightMm * s;
  const totalW = w + 2 * b;
  const totalH = h + 2 * b;
  const m = surface.safeMarginMm * s;
  if (surface.shape) {
    const outline = toPoints(surface.shape.outline, b, s);
    return (
      <>
        {/* Outside the shape is cut away: shaded over the elements (the cut itself not drawn). */}
        <Shape
          sceneFunc={(context) => {
            context.beginPath();
            context.rect(0, 0, totalW, totalH);
            for (let i = 0; i < outline.length; i += 2) {
              const x = outline[i] ?? 0;
              const y = outline[i + 1] ?? 0;
              if (i === 0) context.moveTo(x, y);
              else context.lineTo(x, y);
            }
            context.closePath();
            context.setAttr('fillStyle', COLORS.outside);
            context.fill('evenodd');
          }}
          listening={false}
        />
        <Line
          points={toPoints(surface.shape.safe, b, s)}
          closed
          stroke={COLORS.safeFaint}
          strokeWidth={1}
          dash={[3, 4]}
          listening={false}
        />
        <GuideLines guides={guides} b={b} s={s} totalW={totalW} totalH={totalH} />
      </>
    );
  }
  return (
    <>
      <Rect width={totalW} height={b} fill={COLORS.bleed} />
      <Rect y={b + h} width={totalW} height={b} fill={COLORS.bleed} />
      <Rect y={b} width={b} height={h} fill={COLORS.bleed} />
      <Rect x={b + w} y={b} width={b} height={h} fill={COLORS.bleed} />
      <Rect x={b} y={b} width={w} height={h} stroke={COLORS.trim} strokeWidth={1} />
      <Rect
        x={b + m}
        y={b + m}
        width={w - 2 * m}
        height={h - 2 * m}
        stroke={COLORS.safe}
        strokeWidth={1}
        dash={[4, 4]}
      />
      <GuideLines guides={guides} b={b} s={s} totalW={totalW} totalH={totalH} />
    </>
  );
}

/** The snap guides shown while an element is dragged. */
function GuideLines({
  guides,
  b,
  s,
  totalW,
  totalH,
}: {
  guides: ActiveGuides | null;
  b: number;
  s: number;
  totalW: number;
  totalH: number;
}) {
  return (
    <>
      {guides?.vertical != null && (
        <Line
          points={[b + guides.vertical * s, 0, b + guides.vertical * s, totalH]}
          stroke={COLORS.guide}
          strokeWidth={1}
        />
      )}
      {guides?.horizontal != null && (
        <Line
          points={[0, b + guides.horizontal * s, totalW, b + guides.horizontal * s]}
          stroke={COLORS.guide}
          strokeWidth={1}
        />
      )}
    </>
  );
}

function ElementContent({
  element,
  design,
  pxPerMm,
  fontsVersion,
}: {
  element: DesignElement;
  design: Design;
  pxPerMm: number;
  fontsVersion: number;
}) {
  useLoadedImage(element.type === 'image' ? design.assets[element.assetId]?.dataUrl : undefined);
  useLoadedGraphic(
    element.type === 'graphic' ? element.graphicId : undefined,
    element.type === 'graphic' ? element.style.color : null,
  );
  const node = elementNode(element, design, pxPerMm, cachedImage);
  switch (node?.kind) {
    case undefined:
      return null;
    case 'text':
      // Re-create the node when fonts finish loading, so Konva measures with the real font.
      return <Text key={fontsVersion} {...node.config} />;
    case 'textPath':
      return <TextPath key={fontsVersion} {...node.config} />;
    case 'image':
      return <KonvaImage {...node.config} />;
    case 'ellipse':
      return <Ellipse {...node.config} />;
    case 'line':
      return <Line {...node.config} />;
    case 'rect':
      return <Rect {...node.config} />;
  }
}

/** Starts decoding an image and re-renders once it is ready. */
function useLoadedImage(dataUrl: string | undefined): void {
  const [, setLoaded] = useState(0);
  useEffect(() => {
    if (!dataUrl || cachedImage(dataUrl)) return;
    let active = true;
    void loadImage(dataUrl).then(() => {
      if (active) setLoaded((count) => count + 1);
    });
    return () => {
      active = false;
    };
  }, [dataUrl]);
}

/** Loads a graphic's file and its picture in this colour, and re-renders once both are ready. */
function useLoadedGraphic(graphicId: string | undefined, color: string | null): void {
  const [, setLoaded] = useState(0);
  useEffect(() => {
    if (!graphicId) return;
    let active = true;
    void loadGraphicSvg(graphicId)
      .then(() => {
        const url = graphicImageUrl({ graphicId, style: { color } });
        return url && !cachedImage(url) ? loadImage(url) : null;
      })
      .then(() => {
        if (active) setLoaded((count) => count + 1);
      });
    return () => {
      active = false;
    };
  }, [graphicId, color]);
}

/** Loads the fonts used by text elements and returns a counter that changes when fonts finish loading. */
function useFontsVersion(design: Design): number {
  const [version, setVersion] = useState(0);
  const fontSpecs = useMemo(() => designFontSpecs(design).join('|'), [design]);

  useEffect(() => {
    if (!fontSpecs) return;
    let active = true;
    void loadFonts(fontSpecs.split('|')).then(() => {
      if (active) setVersion((count) => count + 1);
    });
    return () => {
      active = false;
    };
  }, [fontSpecs]);

  return version;
}
