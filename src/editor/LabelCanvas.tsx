import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
} from 'react-konva/lib/ReactKonvaCore';
// Konva's core and the shapes drawn here (render/konva.ts), for react-konva's core.
import '../render/konva';
import type { Design, DesignElement, TextElement } from '../model/schema';
import { elementNode } from '../render/elementNodes';
import { effectTextConfig } from '../render/drawTextEffects';
import { clipPath, tracePath, type PhotoClip } from '../render/clip';
import { LABEL_SURFACE, type EditSurface } from './surface';
import { designFontSpecs, loadFonts } from '../render/fonts';
import { cachedImage, loadImage } from '../render/images';
import { MIN_ELEMENT_SIZE_MM, type ElementPatch } from './operations';
import { SNAP_THRESHOLD_PX, snapBox, snapGuides, type Guides } from './snap';
import { fromNodePosition, toNodePosition } from './units';
import { GRAPHIC_DRAG_TYPE } from '../graphics/library';
import { grownHeightMm, textEditBox, typingPaddingPx } from './textEditBox';
import { graphicImageUrl, loadGraphicSvg } from '../graphics/load';

interface LabelCanvasProps {
  design: Design;
  selectedId: string | null;
  label: string;
  helpId: string;
  onSelect: (id: string | null) => void;
  onChange: (id: string, patch: ElementPatch) => void;
  /** The text being typed directly on the label, or null. */
  typingId?: string | null;
  /** Start or end typing on the label (null: end). */
  onTyping?: (id: string | null) => void;
  /** A text typed on the label, with its box's height (grown for more lines): one undo step. */
  onTypeText?: (id: string, text: string, height: number) => void;
  /** The text's accessible name while it is typed on the label. */
  typingLabel?: string;
  maxTextLength?: number;
  /** Bleed, safety margin and paper colour around the design (a collar template has its own). */
  surface?: EditSurface;
  /** A graphic from the gallery dropped on the label, at this point (label mm). */
  onDropGraphic?: (graphicId: string, at: { x: number; y: number }) => void;
  /** The text in an empty photo spot ("Your photo"). */
  photoSpotLabel?: string;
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
  typingId = null,
  onTyping,
  onTypeText,
  typingLabel = '',
  photoSpotLabel = '',
  maxTextLength,
  onDropGraphic,
  surface = LABEL_SURFACE,
}: LabelCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const dragGuides = useRef<Guides>({ vertical: [], horizontal: [] });
  // Whether the element pressed was already selected: a click on it then starts typing.
  const pressedSelected = useRef(false);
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
  const typing = design.elements.find(
    (element): element is TextElement => element.id === typingId && element.type === 'text',
  );

  // Attach the resize/rotate handles to the selected element.
  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    // No handles while typing on the label: the typing box is there.
    const node =
      selectedId && selectedId !== typingId
        ? stage.findOne((candidate: Konva.Node) => candidate.id() === selectedId)
        : undefined;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, typingId, design, pxPerMm, fontsVersion]);

  function press(element: DesignElement) {
    pressedSelected.current = element.id === selectedId;
    onSelect(element.id);
  }

  /** A click or tap without a drag: on a text that was already selected, start typing. */
  function release(element: DesignElement) {
    if (element.type === 'text' && pressedSelected.current) onTyping?.(element.id);
  }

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
                    press(element);
                  }}
                  onTouchStart={() => {
                    press(element);
                  }}
                  onClick={() => {
                    release(element);
                  }}
                  onTap={() => {
                    release(element);
                  }}
                  onDblClick={() => {
                    if (element.type === 'text') onTyping?.(element.id);
                  }}
                  onDblTap={() => {
                    if (element.type === 'text') onTyping?.(element.id);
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
                  {/* While it is typed on the label, the typing box shows the text instead. */}
                  {element.id !== typingId && (
                    <ElementContent
                      element={element}
                      design={design}
                      pxPerMm={pxPerMm}
                      fontsVersion={fontsVersion}
                      photoSpotLabel={photoSpotLabel}
                    />
                  )}
                </Group>
              ))}
            </Group>
            <Transformer
              ref={transformerRef}
              rotateEnabled
              flipEnabled={false}
              keepRatio={
                // A photo keeps its proportions; a photo spot (empty, or cut to an outline) is
                // shaped freely, its photo covering it.
                (selected?.type === 'image' &&
                  selected.assetId !== null &&
                  (selected.style.clip ?? 'rect') === 'rect') ||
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
      {typing && width > 0 && (
        <TypingBox
          element={typing}
          pxPerMm={pxPerMm}
          origin={origin}
          label={typingLabel}
          maxLength={maxTextLength}
          onType={(text, height) => onTypeText?.(typing.id, text, height)}
          onDone={(refocus) => {
            onTyping?.(null);
            if (refocus) wrapperRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}

/**
 * The box for typing a text directly on the label (textEditBox.ts): over the text, in its look.
 * Escape ends typing (and does not close a popup around the editor); so does Enter for a curved
 * text, which has one line; a click elsewhere ends it too. A text in the middle or at the bottom
 * of its box is typed there: the space above its lines is padding (typingPaddingPx).
 */
function TypingBox({
  element,
  pxPerMm,
  origin,
  label,
  maxLength,
  onType,
  onDone,
}: {
  element: TextElement;
  pxPerMm: number;
  origin: number;
  label: string;
  maxLength: number | undefined;
  onType: (text: string, height: number) => void;
  onDone: (refocus: boolean) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const box = textEditBox(element, pxPerMm, origin);
  const value = box.singleLine ? element.text.replace(/\s*\n\s*/g, ' ') : element.text;
  // Opened: the caret goes to the end of the text.
  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  }, []);
  // The lines' own height, without the padding above them. A text box's scroll height is never
  // less than the box, so it is measured with the box collapsed for a moment.
  const contentHeight = (field: HTMLTextAreaElement) => {
    const { paddingTop, height } = field.style;
    field.style.paddingTop = '0px';
    field.style.height = '0px';
    const lines = field.scrollHeight;
    field.style.paddingTop = paddingTop;
    field.style.height = height;
    return lines;
  };
  // Where the lines sit: again after every change, as the number of lines changes.
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.paddingTop = `${String(typingPaddingPx(box, contentHeight(field)))}px`;
  });
  return (
    <textarea
      ref={ref}
      className="label-canvas-typing"
      aria-label={label}
      value={value}
      maxLength={maxLength}
      spellCheck={false}
      style={{
        left: box.centreX - box.width / 2,
        top: box.centreY - box.height / 2,
        width: box.width,
        height: box.height,
        transform: `rotate(${String(box.rotation)}deg) scale(${String(box.scale)})`,
        fontFamily: box.fontFamily,
        fontSize: box.fontSize,
        fontWeight: box.fontWeight,
        fontStyle: box.fontStyle,
        color: box.color,
        caretColor: box.color,
        textAlign: box.align,
        lineHeight: box.lineHeight,
        letterSpacing: box.letterSpacing,
        whiteSpace: box.singleLine ? 'nowrap' : 'pre-wrap',
      }}
      onChange={(event) => {
        const field = event.target;
        // Grow the box at once, so the new line shows while typing.
        const grown = grownHeightMm(box, contentHeight(field), pxPerMm);
        if (grown !== null) field.style.height = `${String((grown * pxPerMm) / box.scale)}px`;
        onType(field.value, grown ?? element.height);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' || (event.key === 'Enter' && box.singleLine)) {
          // Not the popup's Escape: only typing ends.
          event.preventDefault();
          event.stopPropagation();
          onDone(true);
        }
      }}
      onBlur={() => {
        onDone(false);
      }}
    />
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
  photoSpotLabel,
}: {
  element: DesignElement;
  design: Design;
  pxPerMm: number;
  fontsVersion: number;
  photoSpotLabel: string;
}) {
  useLoadedImage(
    element.type === 'image' && element.assetId !== null
      ? design.assets[element.assetId]?.dataUrl
      : undefined,
  );
  useLoadedGraphic(
    element.type === 'graphic' ? element.graphicId : undefined,
    element.type === 'graphic' ? element.style.color : null,
  );
  if (element.type === 'image' && element.assetId === null) {
    return (
      <PhotoSpotPlaceholder
        width={element.width * pxPerMm}
        height={element.height * pxPerMm}
        clip={element.style.clip}
        label={photoSpotLabel}
      />
    );
  }
  const node = elementNode(element, design, pxPerMm, cachedImage);
  switch (node?.kind) {
    case undefined:
      return null;
    case 'text':
      // Re-create the node when fonts finish loading, so Konva measures with the real font.
      return <Text key={fontsVersion} {...node.config} />;
    case 'textPath':
      return <TextPath key={fontsVersion} {...node.config} />;
    case 'effectText':
      return <Shape key={fontsVersion} {...effectTextConfig(node)} />;
    case 'image': {
      const { clip } = node;
      if (!clip) return <KonvaImage {...node.config} />;
      // Cut to the photo's outline (render/clip.ts).
      return (
        <Group
          clipFunc={(context) => {
            tracePath(context, clip);
          }}
        >
          <KonvaImage {...node.config} />
        </Group>
      );
    }
    case 'ellipse':
      return <Ellipse {...node.config} />;
    case 'line':
      return <Line {...node.config} />;
    case 'rect':
      return <Rect {...node.config} />;
  }
}

/** The placeholder's colours: a warm grey area, a darker dashed edge, its picture and text. */
const SPOT = { fill: '#ebe4d8', edge: '#8a8178', ink: '#5f574e' };

/**
 * An empty photo spot in the editor only (the print and the previews show nothing there): its
 * outline filled and dashed, a small picture of a photo, and "Your photo".
 */
function PhotoSpotPlaceholder({
  width,
  height,
  clip,
  label,
}: {
  width: number;
  height: number;
  clip: PhotoClip | undefined;
  label: string;
}) {
  const outline = clipPath(clip, width, height) ?? [
    ['M', 0, 0],
    ['L', width, 0],
    ['L', width, height],
    ['L', 0, height],
    ['Z'],
  ];
  const icon = Math.min(width, height) * 0.22;
  const fontSize = Math.max(9, Math.min(16, Math.min(width, height) * 0.1));
  const iconTop = height / 2 - (icon * 0.8 + fontSize * 1.6) / 2;
  return (
    <>
      <Shape
        listening={false}
        fill={SPOT.fill}
        stroke={SPOT.edge}
        strokeWidth={1.5}
        dash={[6, 4]}
        sceneFunc={(context, shape) => {
          context.beginPath();
          tracePath(context, outline);
          context.fillStrokeShape(shape);
        }}
      />
      <Rect
        listening={false}
        x={width / 2 - icon / 2}
        y={iconTop}
        width={icon}
        height={icon * 0.8}
        cornerRadius={icon * 0.08}
        stroke={SPOT.ink}
        strokeWidth={1.5}
      />
      <Line
        listening={false}
        points={[
          width / 2 - icon * 0.38,
          iconTop + icon * 0.66,
          width / 2 - icon * 0.1,
          iconTop + icon * 0.38,
          width / 2 + icon * 0.08,
          iconTop + icon * 0.56,
          width / 2 + icon * 0.2,
          iconTop + icon * 0.46,
          width / 2 + icon * 0.38,
          iconTop + icon * 0.66,
        ]}
        stroke={SPOT.ink}
        strokeWidth={1.5}
        lineJoin="round"
      />
      <Ellipse
        listening={false}
        x={width / 2 + icon * 0.2}
        y={iconTop + icon * 0.24}
        radiusX={icon * 0.08}
        radiusY={icon * 0.08}
        fill={SPOT.ink}
      />
      <Text
        listening={false}
        y={iconTop + icon * 0.8 + fontSize * 0.5}
        width={width}
        text={label}
        align="center"
        fontSize={fontSize}
        fontFamily="system-ui, sans-serif"
        fill={SPOT.ink}
      />
    </>
  );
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
