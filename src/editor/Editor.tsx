import {
  type KeyboardEvent,
  lazy,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { DEFAULT_FONT_FAMILY } from '../fonts/fonts';
import { useT } from '../i18n/I18nContext';
import type { LabelSize } from '../print/geometry';
import { SaveLabelPanel, type LabelSave } from '../embed/SaveLabelPanel';
import { bottleShape, templateDesign } from '../templates/catalog';
import { CollarPanel } from './CollarPanel';
import { GalleryPanel } from '../templates/GalleryPanel';
import type { CropView } from '../upload/crop';
import type { CropSource } from '../upload/PhotoCrop';
import type { CleanImage } from '../upload/types';
import './editor.css';
import { blobToDataUrl, newId } from './ids';
import { LazyGraphicsPanel, preloadGraphicsPanel } from '../graphics/LazyGraphicsPanel';
import { graphicAspect, loadGraphicSvg } from '../graphics/load';
import { LabelCanvas } from './LabelCanvas';
import { resizeLabel } from './operations';
import { LayersPanel } from './LayersPanel';
import type { ElementPatch } from './operations';
import { PropertiesPanel } from './PropertiesPanel';
import { LABEL_SURFACE, type EditSurface } from './surface';
import { ObjectToolbar } from './ObjectToolbar';
import { ShapeToolbar } from './ShapeToolbar';
import { TextToolbar } from './TextToolbar';
import { ToolbarDocked } from './FloatingToolbar';
import { SideBlock } from './SideBlock';
import { Tooltips } from './Tooltips';
import { GraphicsIcon, PhotoIcon, RedoIcon, TemplatesIcon, TextIcon, UndoIcon } from './icons';
import { canRedo, canUndo, selectedElement, type EditorState } from './state';
import type { EditorDispatch } from './useEditorState';
import { createStyleMemory, type StyleMemory } from '../styles/memory';
import type { StyleBackend, StyleSources } from '../styles/runner';
import { stylesOnCpuForTests } from '../styles/testSwitch';

// The print download and the label size are only in the workshop (never in the shop or the
// admin page): loaded when they are shown.
const ExportPanel = lazy(() =>
  import('../export/ExportPanel').then((module) => ({ default: module.ExportPanel })),
);
// The photo upload (its checks, metadata removal and cropping): loaded when the "Photo" block opens.
const loadUploadField = () => import('../upload/UploadField');
const UploadField = lazy(() =>
  loadUploadField().then((module) => ({ default: module.UploadField })),
);
const loadTextEffectsPanel = () => import('./TextEffectsPanel');
const TextEffectsPanel = lazy(() =>
  loadTextEffectsPanel().then((module) => ({ default: module.TextEffectsPanel })),
);
// Choosing the part of a photo for its spot: loaded with the photo upload.
const loadPhotoCropDialog = () => import('./PhotoCropDialog');
const PhotoCropDialog = lazy(() =>
  loadPhotoCropDialog().then((module) => ({ default: module.PhotoCropDialog })),
);
// Photo styles (docs/specs/editor.md): the "Filter" block's code, and the check for WebGPU,
// loaded only when the editor offers styles.
const loadStylePanel = () => import('../styles/StylePanel');
const StylePanel = lazy(() => loadStylePanel().then((module) => ({ default: module.StylePanel })));
const LabelSizePanel = lazy(() =>
  import('./LabelSizePanel').then((module) => ({ default: module.LabelSizePanel })),
);
// The end of the side panel (design file, licences): loaded right after the editor.
const DesignFileControls = lazy(() =>
  import('../model/DesignFileControls').then((module) => ({ default: module.DesignFileControls })),
);
const LicencesButton = lazy(() =>
  import('./LicencesButton').then((module) => ({ default: module.LicencesButton })),
);

const NUDGE_MM = 1;
const NUDGE_LARGE_MM = 10;

const ARROWS: Readonly<Record<string, [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Keys typed into form fields belong to the field (including the browser's own undo). */
function isFormField(target: EventTarget): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

interface EditorProps {
  /** Document state from useEditorState, owned by the app. */
  state: EditorState;
  dispatch: EditorDispatch;
  /** Shown beside the canvas, for example the bottle preview. */
  preview?: ReactNode;
  /** "Save label" for the personalised label in a shop's popup (embedded only). */
  labelSave?: LabelSave | null;
  /** The bottle is set from outside (the shop's product): no bottle choice. */
  fixedBottle?: boolean;
  /** The collar label may be offered (the shop switches it on per bottle; standalone always). */
  collarAllowed?: boolean;
  /** The label size is set from outside (the shop's bottle): no size choice. */
  fixedLabelSize?: LabelSize | null;
  /**
   * The "Print PDF" section (download for one's own printer or a print shop, calibration page).
   * Not in the shop: there "Save label" makes the PDF for the order.
   */
  printDownload?: boolean;
  /** The templates gallery (the shop popup offers templates in its own first step). */
  templates?: boolean;
  /** Saving and opening design files (the shop popup has them in its first and last step). */
  designFiles?: boolean;
  /** Photo upload (a collar template has none). */
  photos?: boolean;
  /** Text effects (a collar template's format has none). */
  textEffects?: boolean;
  /** At most this many characters per text (a collar template's texts: 120). */
  maxTextLength?: number;
  /** Bleed, safety margin and paper around the design (a collar template has its own). */
  surface?: EditSurface;
  /**
   * A long, low design (a collar template's sheet): from 900px wide, the layers and the
   * properties left of the canvas, the preview below it.
   */
  sheetLayout?: boolean;
  /**
   * Where the selected element's toolbar and the open block go instead of over the label and
   * below it: the shop popup's place below the step, on phones (decided by the project owner,
   * 2026-12-16). Used only while it is shown (its CSS decides when).
   */
  dock?: HTMLElement | null;
  /**
   * The photo styles' files (AGENTS.md, "Photo styles"): a selected photo gets "Filter" where the
   * browser has WebGPU. None: no styles.
   */
  styleSources?: StyleSources | null;
  /**
   * A click on an empty photo spot opens the device's file window (decided by the project owner,
   * 2026-12-18). Not in the admin page's template editor: there a spot is left empty on purpose.
   */
  openPhotoSpots?: boolean;
  /**
   * Shown left of the canvas at the canvas's scale, `widthMm` wide and as high as the canvas
   * with its bleed: the full cover's fixed panel (src/fullCover/PanelBeside.tsx).
   */
  beside?: { node: ReactNode; widthMm: number } | null;
  /** Shown first in the side panel: the full cover's "Back of the bottle". */
  panelTop?: ReactNode;
}

/** The photo being cut to its spot: all of it, and where the cropper starts (its last view). */
interface Cropping {
  id: string;
  source: CropSource;
  view?: CropView;
}

type SideBlockName = 'position' | 'effects' | 'graphics' | 'photo' | 'templates' | 'style';

/** A button with a picture: its name is its accessible name and its tooltip. */
function IconButton({
  label,
  onClick,
  disabled,
  expanded,
  controls,
  buttonRef,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** For a button that opens a block: whether it is open, and the block's id. */
  expanded?: boolean;
  controls?: string;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="editor-icon-button"
      aria-label={label}
      data-tooltip={label}
      disabled={disabled}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function Editor({
  state,
  dispatch,
  preview,
  labelSave = null,
  fixedBottle = false,
  collarAllowed = true,
  fixedLabelSize = null,
  printDownload = true,
  templates = true,
  designFiles = true,
  photos = true,
  textEffects = true,
  maxTextLength,
  surface,
  sheetLayout = false,
  dock = null,
  styleSources = null,
  openPhotoSpots = true,
  beside = null,
  panelTop = null,
}: EditorProps) {
  const t = useT();
  const design = state.history.present;
  const selected = selectedElement(state);
  // The block below the layers, one at a time (SideBlock.tsx): "Position", opened by the selected
  // element's toolbar, which closes when the selection ends (decided by the project owner,
  // 2026-12-15), or "Graphics", opened by the editor's button, which stays (2026-12-16). Each
  // button takes the other block's place.
  const [sideBlock, setSideBlock] = useState<SideBlockName | null>(null);
  const propertiesId = useId();
  const graphicsId = useId();
  const photoId = useId();
  const templatesId = useId();
  const templatesButtonRef = useRef<HTMLButtonElement>(null);
  const photoButtonRef = useRef<HTMLButtonElement>(null);
  const positionButtonRef = useRef<HTMLButtonElement>(null);
  const graphicsButtonRef = useRef<HTMLButtonElement>(null);
  const effectsId = useId();
  const effectsButtonRef = useRef<HTMLButtonElement>(null);
  const styleId = useId();
  const styleButtonRef = useRef<HTMLButtonElement>(null);
  // The photo the "Photo" block fills ("Add photo" / "Replace photo" of a selected photo, photo
  // spots), or null: the block adds a new photo.
  const [photoTarget, setPhotoTarget] = useState<string | null>(null);
  const pictureButtonRef = useRef<HTMLButtonElement>(null);
  const [cropping, setCropping] = useState<Cropping | null>(null);
  // The whole photo behind each cut picture (by its data URL), for "Adjust photo": only in memory
  // while the editor is open, never in the design file or the order.
  const [uncut] = useState(() => new Map<string, Omit<Cropping, 'id'>>());
  // The photo block's field opens the file window itself, once per request (UploadField).
  const openFileWindow = useRef(false);
  const [, setFileRequests] = useState(0);
  const takeOpenRequest = useCallback(() => {
    const requested = openFileWindow.current;
    openFileWindow.current = false;
    return requested;
  }, []);
  // The photo styles: where they run (undefined: not offered), and the originals in memory.
  const [styleBackendFound, setStyleBackendFound] = useState<StyleBackend | undefined>();
  const [styleMemory] = useState<StyleMemory>(createStyleMemory);
  useEffect(() => {
    if (!styleSources || !photos) return;
    let current = true;
    void import('../styles/runner')
      .then((module) => module.styleBackend(stylesOnCpuForTests()))
      .then((backend) => {
        if (current) setStyleBackendFound(backend);
        // The panel shows by itself for a photo: its code is ready before the first one, so that
        // nothing at all is loaded during an upload.
        if (current && backend) void loadStylePanel();
      });
    return () => {
      current = false;
    };
  }, [styleSources, photos]);
  // The photo to fill, while it is there.
  const fillTarget = design.elements.some(
    (element) => element.id === photoTarget && element.type === 'image',
  )
    ? photoTarget
    : null;
  if (!selected && sideBlock === 'position') setSideBlock(null);
  // "Effects" is only for a text: it closes with it, and leaves its place to "Filter" (below).
  const effectsLeft = selected?.type !== 'text' && sideBlock === 'effects';
  if (effectsLeft) setSideBlock(null);
  // "Filter" shows by itself for a photo that is added or selected (decided by the project owner,
  // 2026-12-18). Next to an open "Photo" block it shows above it, as that one still says how the
  // upload went (its preview, "too small for print"). Any other open block stays, without it. A
  // photo whose "Filter" was closed keeps it closed.
  const filterPhoto =
    selected?.type === 'image' && selected.assetId !== null && styleSources && styleBackendFound
      ? selected.id
      : null;
  const [filterShownFor, setFilterShownFor] = useState<string | null>(null);
  const [filterClosedFor, setFilterClosedFor] = useState<ReadonlySet<string>>(new Set());
  const [filterAbovePhoto, setFilterAbovePhoto] = useState(false);
  const [filterTakesFocus, setFilterTakesFocus] = useState(false);
  const showFilter = () => {
    setFilterTakesFocus(false);
    if (sideBlock === 'photo') setFilterAbovePhoto(true);
    else setSideBlock('style');
  };
  if (filterPhoto !== filterShownFor) {
    setFilterShownFor(filterPhoto);
    setFilterAbovePhoto(false);
    if (filterPhoto === null || filterClosedFor.has(filterPhoto)) {
      if (sideBlock === 'style') setSideBlock(null);
    } else if (sideBlock === null || sideBlock === 'photo' || effectsLeft) {
      showFilter();
    }
  }
  const filterOpen = sideBlock === 'style' || (sideBlock === 'photo' && filterAbovePhoto);
  const rememberFilter = (closed: boolean) => {
    if (!filterPhoto) return;
    const next = new Set(filterClosedFor);
    if (closed) next.add(filterPhoto);
    else next.delete(filterPhoto);
    setFilterClosedFor(next);
  };
  const toggleBlock = (block: SideBlockName) => {
    setFilterAbovePhoto(false);
    setSideBlock((open) => (open === block ? null : block));
  };
  const position = {
    open: sideBlock === 'position',
    panelId: propertiesId,
    onToggle: () => {
      toggleBlock('position');
    },
    setButton: (button: HTMLButtonElement | null) => {
      positionButtonRef.current = button;
    },
  };
  const closeProperties = () => {
    setSideBlock(null);
    positionButtonRef.current?.focus();
  };
  const effects = {
    open: sideBlock === 'effects',
    panelId: effectsId,
    onToggle: () => {
      toggleBlock('effects');
    },
    setButton: (button: HTMLButtonElement | null) => {
      effectsButtonRef.current = button;
    },
  };
  const closeEffects = () => {
    setSideBlock(null);
    effectsButtonRef.current?.focus();
  };
  const closeGraphics = () => {
    setSideBlock(null);
    graphicsButtonRef.current?.focus();
  };
  const closeTemplates = () => {
    setSideBlock(null);
    templatesButtonRef.current?.focus();
  };
  const closeStyle = () => {
    rememberFilter(true);
    setFilterAbovePhoto(false);
    if (sideBlock === 'style') setSideBlock(null);
    styleButtonRef.current?.focus();
  };
  const closePhoto = () => {
    // "Filter" above it stays.
    setSideBlock(filterOpen ? 'style' : null);
    setFilterAbovePhoto(false);
    (fillTarget ? pictureButtonRef : photoButtonRef).current?.focus();
    setPhotoTarget(null);
  };
  const deleteSelected = () => {
    if (selected) dispatch({ type: 'delete', id: selected.id });
  };
  // The blocks' code loads right after the editor, as when they were always shown, so they open
  // without a wait.
  useEffect(() => {
    preloadGraphicsPanel();
    // The photo block's code too: right after the editor, not in its first load.
    if (photos) {
      void loadUploadField();
      void loadPhotoCropDialog();
    }
    if (textEffects) void loadTextEffectsPanel();
  }, [photos, textEffects]);
  const helpId = useId();
  // The help under the label, behind "Tips" (decided by the project owner, 2026-12-16).
  const [tipsOpen, setTipsOpen] = useState(false);
  const canvasAreaRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const activeSurface = surface ?? LABEL_SURFACE;
  const totalWidthMm = design.labelSize.widthMm + 2 * activeSurface.bleedMm;
  const totalHeightMm = design.labelSize.heightMm + 2 * activeSurface.bleedMm;
  const docked = useShownElement(dock);
  // The text being typed directly on the label (LabelCanvas, TypingBox), or null.
  const [typingId, setTypingId] = useState<string | null>(null);

  function update(patch: ElementPatch, merge = false) {
    if (selected) dispatch({ type: 'update', id: selected.id, patch, merge });
  }

  async function addImage(image: CleanImage) {
    const dataUrl = await blobToDataUrl(image.blob);
    dispatch({
      type: 'addImage',
      elementId: newId(),
      assetId: newId(),
      dataUrl,
      widthPx: image.width,
      heightPx: image.height,
    });
  }

  /** Opens the "Photo" block for this photo (spot), and the device's file window at once. */
  function choosePhotoFor(id: string) {
    openFileWindow.current = true;
    setFileRequests((count) => count + 1);
    setPhotoTarget(id);
    setFilterAbovePhoto(false);
    setSideBlock('photo');
  }

  /** A photo chosen for a photo element: first the part of it to use. */
  async function cropFor(id: string, image: CleanImage) {
    const dataUrl = await blobToDataUrl(image.blob);
    setCropping({ id, source: { dataUrl, type: image.type } });
  }

  /** "Adjust photo": the whole photo again if it is known, else the picture on the label. */
  function adjustPhoto(id: string, shown: string) {
    // A filter's picture is made from the cut photo.
    const cut =
      styleMemory.shownStyle(id, shown) === 'original' ? shown : styleMemory.baseFor(id, shown);
    const type = cut.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png';
    setCropping({
      id,
      ...(uncut.get(cut) ?? { source: { dataUrl: cut, type } }),
    });
  }

  /** Puts the cut photo into its element (a photo spot), keeping its place, size and outline. */
  async function fillPhoto({ id, source }: Cropping, image: CleanImage, view: CropView) {
    const dataUrl = await blobToDataUrl(image.blob);
    uncut.set(dataUrl, { source, view });
    setCropping(null);
    // The "Photo" block has done its work; "Filter" may take its place (below).
    setSideBlock((open) => (open === 'photo' ? null : open));
    setPhotoTarget(null);
    setFilterAbovePhoto(false);
    canvasAreaRef.current
      ?.querySelector<HTMLElement>('.label-canvas')
      ?.focus({ preventScroll: true });
    dispatch({ type: 'setImageAsset', id, assetId: newId(), dataUrl });
    // Another photo in the same place: its filters, as for a new one.
    if (id === filterPhoto) {
      rememberFilter(false);
      setFilterTakesFocus(false);
      setSideBlock('style');
    }
  }

  const onCanvas = (target: EventTarget) =>
    target instanceof Element && target.closest('.label-canvas') !== null;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isFormField(event.target)) return;
    const command = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();

    if (command && key === 'z') {
      dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
    } else if (command && key === 'y') {
      dispatch({ type: 'redo' });
    } else if (selected && (event.key === 'Delete' || event.key === 'Backspace')) {
      dispatch({ type: 'delete', id: selected.id });
    } else if (selected?.type === 'text' && event.key === 'Enter' && onCanvas(event.target)) {
      dispatch({ type: 'newUndoStep' });
      setTypingId(selected.id);
    } else if (
      photos &&
      openPhotoSpots &&
      selected?.type === 'image' &&
      selected.assetId === null &&
      event.key === 'Enter' &&
      onCanvas(event.target)
    ) {
      choosePhotoFor(selected.id);
    } else if (selected && event.key === 'Escape' && onCanvas(event.target)) {
      // Only on the canvas, where the selection is worked with. Elsewhere Escape is left to the
      // page, for example to close the shop's popup.
      dispatch({ type: 'select', id: null });
    } else if (selected && !command && event.key in ARROWS) {
      const [dx, dy] = ARROWS[event.key] ?? [0, 0];
      const step = event.shiftKey ? NUDGE_LARGE_MM : NUDGE_MM;
      // Nudges in a row become one undo step.
      update({ x: selected.x + dx * step, y: selected.y + dy * step }, true);
    } else {
      return;
    }
    event.preventDefault();
  }

  /**
   * A click outside the label, its text toolbar and the panels that work with the selection
   * (the buttons above, the layers, the properties) ends the selection, as in most graphics tools.
   * Only after the click: the panels change size when the selection ends, and the click must
   * first reach what it was aimed at (a change during the click is lost, for example a radio
   * button's). And only if the element is still selected: a control may select another one.
   */
  function handleClickOutside(event: MouseEvent<HTMLDivElement>) {
    const id = state.selectedId;
    if (id === null || !(event.target instanceof Element)) return;
    if (event.target.closest('.label-canvas, .floating-toolbar, [data-keeps-selection]')) return;
    setTimeout(() => {
      dispatch({ type: 'deselect', id });
    }, 0);
  }

  /** Adds a graphic from the library, once its file is loaded (its size gives its proportions). */
  function addGraphic(graphicId: string, at?: { x: number; y: number }) {
    // A graphic from the block goes into the label's middle, which may be out of sight
    // (2026-12-17): with the tools below the step (the shop's popup on phones) the sheet can hide
    // it, and on small phones the page has scrolled past the label to the block below it. It is
    // then scrolled into view; a graphic dropped at a place is in view already.
    const reveal = at === undefined;
    const dockedNow = docked !== null;
    void loadGraphicSvg(graphicId).then((svg) => {
      if (!svg) return;
      dispatch({
        type: 'addGraphic',
        elementId: newId(),
        graphicId,
        aspect: graphicAspect(svg),
        at,
      });
      if (reveal) {
        // After the toolbar for the new graphic has taken its place.
        requestAnimationFrame(() => {
          const area = canvasAreaRef.current;
          if (!area) return;
          // Without the dock, only when the middle is off the screen: the page does not jump.
          if (!dockedNow) {
            const { top, height } = area.getBoundingClientRect();
            const middle = top + height / 2;
            if (middle >= 0 && middle <= window.innerHeight) return;
          }
          area.scrollIntoView({ block: 'center', inline: 'nearest' });
        });
      }
    });
  }

  // "Filter": alone, or above the "Photo" block right after an upload.
  let filterBlock: ReactNode = null;
  if (
    filterOpen &&
    selected?.type === 'image' &&
    selected.assetId !== null &&
    styleSources &&
    styleBackendFound &&
    design.assets[selected.assetId]
  ) {
    const photo = selected;
    const shown = design.assets[selected.assetId]?.dataUrl ?? '';
    filterBlock = (
      <SideBlock
        id={styleId}
        title={t('editor:style.title')}
        closeLabel={t('editor:style.close')}
        onClose={closeStyle}
        className="style-block"
        takesFocus={filterTakesFocus}
      >
        <Suspense fallback={null}>
          <StylePanel
            key={photo.id}
            element={photo}
            shown={shown}
            sources={styleSources}
            backend={styleBackendFound}
            memory={styleMemory}
            onPicture={(dataUrl) => {
              dispatch({ type: 'setImageAsset', id: photo.id, assetId: newId(), dataUrl });
            }}
          />
        </Suspense>
      </SideBlock>
    );
  }

  // The open block (one at a time): below the layers, on phones below the label, or in the dock.
  let openBlock: ReactNode = null;
  if (templates && sideBlock === 'templates') {
    openBlock = (
      <GalleryPanel
        id={templatesId}
        onClose={closeTemplates}
        design={design}
        onApplyTemplate={(id) => {
          // A fixed size (the shop's bottle) stays; the template's elements keep their place
          // relative to the centre, as when the size changes.
          const template = templateDesign(id);
          dispatch({
            type: 'applyTemplate',
            design: fixedLabelSize ? resizeLabel(template, fixedLabelSize) : template,
          });
        }}
        onPickBottle={
          fixedBottle
            ? undefined
            : (bottleId) => {
                dispatch({ type: 'setBottle', bottleId });
              }
        }
      />
    );
  } else if (photos && sideBlock === 'photo') {
    const target = fillTarget;
    openBlock = (
      <SideBlock
        id={photoId}
        title={t(target ? 'editor:photoSpot.title' : 'editor:photo.title')}
        closeLabel={t(target ? 'editor:photoSpot.close' : 'editor:photo.close')}
        onClose={closePhoto}
        className="photo-block"
      >
        <Suspense fallback={null}>
          <UploadField
            key={target ?? ''}
            labelSize={design.labelSize}
            takeOpenRequest={takeOpenRequest}
            onImage={(image) => void (target ? cropFor(target, image) : addImage(image))}
          />
        </Suspense>
      </SideBlock>
    );
  } else if (sideBlock === 'graphics') {
    openBlock = (
      <LazyGraphicsPanel
        id={graphicsId}
        onAdd={(graphicId) => {
          addGraphic(graphicId);
        }}
        onClose={closeGraphics}
      />
    );
  } else if (textEffects && selected?.type === 'text' && sideBlock === 'effects') {
    openBlock = (
      <Suspense fallback={null}>
        <TextEffectsPanel
          id={effectsId}
          style={selected.style}
          onChange={(style, merge) => {
            update({ style }, merge);
          }}
          onClose={closeEffects}
        />
      </Suspense>
    );
  } else if (selected && sideBlock === 'position') {
    openBlock = (
      <PropertiesPanel
        id={propertiesId}
        element={selected}
        onChange={update}
        onReorder={(direction) => {
          dispatch({ type: 'reorder', id: selected.id, direction });
        }}
        onClose={closeProperties}
      />
    );
  }
  // The selected element's toolbar: over the label, or in the dock.
  let elementToolbar: ReactNode = null;
  if (selected?.type === 'text') {
    elementToolbar = (
      <TextToolbar
        key={selected.id}
        element={selected}
        onChange={update}
        areaRef={canvasAreaRef}
        bleedMm={activeSurface.bleedMm}
        totalWidthMm={totalWidthMm}
        position={position}
        onDelete={deleteSelected}
        effects={textEffects ? effects : null}
      />
    );
  } else if (selected?.type === 'shape') {
    elementToolbar = (
      <ShapeToolbar
        key={selected.id}
        element={selected}
        onChange={update}
        onMakeBackground={() => {
          dispatch({ type: 'makeBackground', id: selected.id });
        }}
        areaRef={canvasAreaRef}
        bleedMm={activeSurface.bleedMm}
        totalWidthMm={totalWidthMm}
        position={position}
        onDelete={deleteSelected}
      />
    );
  } else if (selected?.type === 'graphic' || selected?.type === 'image') {
    elementToolbar = (
      <ObjectToolbar
        key={selected.id}
        element={selected}
        onChange={update}
        onMakeBackground={() => {
          dispatch({ type: 'makeBackground', id: selected.id });
        }}
        areaRef={canvasAreaRef}
        bleedMm={activeSurface.bleedMm}
        totalWidthMm={totalWidthMm}
        position={position}
        onDelete={deleteSelected}
        picture={
          selected.type === 'image' && photos
            ? {
                open: sideBlock === 'photo' && fillTarget === selected.id,
                panelId: photoId,
                onFill: () => {
                  choosePhotoFor(selected.id);
                },
                onAdjust: () => {
                  const shown = selected.assetId && design.assets[selected.assetId]?.dataUrl;
                  if (shown) adjustPhoto(selected.id, shown);
                },
                onRemove: () => {
                  dispatch({ type: 'clearImageAsset', id: selected.id });
                },
                setButton: (button: HTMLButtonElement | null) => {
                  pictureButtonRef.current = button;
                },
              }
            : null
        }
        style={
          selected.type === 'image' &&
          selected.assetId !== null &&
          styleSources &&
          styleBackendFound
            ? {
                open: filterOpen,
                panelId: styleId,
                onToggle: () => {
                  if (filterOpen) {
                    closeStyle();
                    return;
                  }
                  rememberFilter(false);
                  setFilterTakesFocus(true);
                  toggleBlock('style');
                },
                setButton: (button: HTMLButtonElement | null) => {
                  styleButtonRef.current = button;
                },
              }
            : null
        }
      />
    );
  }

  const croppedElement = design.elements.find((element) => element.id === cropping?.id);

  const canvasArea = (
    <div
      ref={canvasAreaRef}
      className="editor-canvas-area"
      style={activeSurface.atMostPrintSize ? { maxWidth: `${String(totalWidthMm)}mm` } : undefined}
    >
      <LabelCanvas
        design={design}
        surface={surface}
        selectedId={state.selectedId}
        label={t('editor:canvasLabel')}
        photoSpotLabel={t('editor:photoSpot.placeholder')}
        onOpenPhotoSpot={photos && openPhotoSpots ? choosePhotoFor : undefined}
        helpId={helpId}
        onSelect={(id) => {
          dispatch({ type: 'select', id });
        }}
        onChange={(id, patch) => {
          dispatch({ type: 'update', id, patch });
        }}
        typingId={typingId}
        onTyping={(id) => {
          if (id) dispatch({ type: 'select', id });
          // One typing session on the label is one undo step of its own.
          dispatch({ type: 'newUndoStep' });
          setTypingId(id);
        }}
        onTypeText={(id, text, height) => {
          // Typing in a row is one undo step, with the box growing for more lines.
          dispatch({ type: 'update', id, patch: { text, height }, merge: true });
        }}
        typingLabel={t('editor:textOnLabel')}
        maxTextLength={maxTextLength}
        onDropGraphic={(graphicId, at) => {
          addGraphic(graphicId, at);
        }}
      />
      {!docked && elementToolbar}
    </div>
  );

  return (
    // Keyboard shortcuts for everything inside the editor (they bubble up to here).
    // The order of the parts is the focus order; it matches the layout (see editor.css).
    <div
      ref={editorRef}
      className={sheetLayout ? 'editor editor-sheet-layout' : 'editor'}
      onKeyDown={handleKeyDown}
      onClickCapture={handleClickOutside}
    >
      <Tooltips rootRef={editorRef} />
      {/* Adding on the left (text, graphics, photo), then undo and redo: pictures, their names
          as tooltips (decided by the project owner, 2026-12-16). "Delete" is in the selected
          element's toolbar over the label. */}
      <div className="editor-toolbar" data-keeps-selection>
        {templates && (
          <div className="editor-toolbar-group">
            <IconButton
              buttonRef={templatesButtonRef}
              label={t(fixedBottle ? 'templates:titleTemplatesOnly' : 'templates:title')}
              expanded={sideBlock === 'templates'}
              controls={templatesId}
              onClick={() => {
                toggleBlock('templates');
              }}
            >
              <TemplatesIcon />
            </IconButton>
          </div>
        )}
        <div className="editor-toolbar-group">
          <IconButton
            label={t('editor:addText')}
            onClick={() => {
              dispatch({
                type: 'addText',
                id: newId(),
                text: t('editor:defaultText'),
                fontFamily: DEFAULT_FONT_FAMILY,
              });
            }}
          >
            <TextIcon />
          </IconButton>
          <IconButton
            buttonRef={graphicsButtonRef}
            label={t('editor:graphics.title')}
            expanded={sideBlock === 'graphics'}
            controls={graphicsId}
            onClick={() => {
              toggleBlock('graphics');
            }}
          >
            <GraphicsIcon />
          </IconButton>
          {photos && (
            <IconButton
              buttonRef={photoButtonRef}
              label={t('editor:photo.title')}
              expanded={sideBlock === 'photo' && !fillTarget}
              controls={photoId}
              onClick={() => {
                // Open for a photo spot: it now adds a new photo instead.
                setPhotoTarget(null);
                if (!(sideBlock === 'photo' && fillTarget)) toggleBlock('photo');
              }}
            >
              <PhotoIcon />
            </IconButton>
          )}
        </div>
        <div className="editor-toolbar-group">
          <IconButton
            label={t('editor:undo')}
            disabled={!canUndo(state)}
            onClick={() => {
              dispatch({ type: 'undo' });
            }}
          >
            <UndoIcon />
          </IconButton>
          <IconButton
            label={t('editor:redo')}
            disabled={!canRedo(state)}
            onClick={() => {
              dispatch({ type: 'redo' });
            }}
          >
            <RedoIcon />
          </IconButton>
        </div>
      </div>

      {/* The left column: the layers and, below them, the "Position", "Graphics" or "Photo" block
          (on phones, the block goes below the label: see editor.css). */}
      <div className="editor-side">
        <div className="editor-layers-area">
          <LayersPanel
            design={design}
            selectedId={state.selectedId}
            onSelect={(id) => {
              dispatch({ type: 'select', id });
            }}
            onMove={(id, index) => {
              dispatch({ type: 'moveLayer', id, index });
            }}
            onReorder={(id, direction) => {
              dispatch({ type: 'reorder', id, direction });
            }}
          />
        </div>
        {!docked && (filterBlock || openBlock) && (
          <div className="editor-side-block">
            {filterBlock}
            {openBlock}
          </div>
        )}
      </div>

      <div
        className="editor-stage"
        // Width to height, for the label's height limit on large screens (editor.css).
        style={
          {
            '--label-aspect': String(((beside?.widthMm ?? 0) + totalWidthMm) / totalHeightMm),
          } as CSSProperties
        }
      >
        {/* The text toolbar floats over the label, so the label never moves when it shows. */}
        {beside ? (
          // The columns share the width by millimetres, so both are drawn at the same scale.
          <div
            className="editor-label-row"
            style={
              {
                gridTemplateColumns: `${String(beside.widthMm)}fr ${String(totalWidthMm)}fr`,
                '--row-scale': String((beside.widthMm + totalWidthMm) / totalWidthMm),
              } as CSSProperties
            }
          >
            {beside.node}
            {canvasArea}
          </div>
        ) : (
          canvasArea
        )}
        {/* Folded away; the label keeps it as its description for screen readers. As wide as the
            label, so "Tips" starts at its left edge. */}
        <div className="editor-below-label">
          <button
            type="button"
            className="editor-tips"
            aria-expanded={tipsOpen}
            aria-controls={helpId}
            onClick={() => {
              setTipsOpen((open) => !open);
            }}
          >
            {t('editor:tips')}
          </button>
          <p id={helpId} className="editor-hint" hidden={!tipsOpen}>
            {t('editor:canvasHelp')}
          </p>
        </div>
      </div>

      {preview && <div className="editor-preview">{preview}</div>}

      <div className="editor-panel">
        {panelTop}
        {!fixedLabelSize && (
          <Suspense fallback={null}>
            <LabelSizePanel
              size={design.labelSize}
              onChange={(size, merge) => {
                dispatch({ type: 'resizeLabel', size, merge });
              }}
            />
          </Suspense>
        )}
        {collarAllowed && bottleShape(design.bottleId).collar && (
          <CollarPanel
            collar={design.collar}
            onSwitch={(enabled) => {
              dispatch({ type: 'switchCollar', enabled });
            }}
            onChange={(patch, merge) => {
              dispatch({ type: 'setCollar', patch, merge });
            }}
          />
        )}
        {labelSave && <SaveLabelPanel design={design} save={labelSave} />}
        {printDownload && (
          <Suspense fallback={null}>
            <ExportPanel design={design} />
          </Suspense>
        )}
        <Suspense fallback={null}>
          {designFiles && (
            <DesignFileControls
              design={design}
              onLoad={(loaded) => {
                // A fixed bottle and label size (the shop's product) stay, whatever the file was made
                // for.
                const kept = fixedBottle ? { ...loaded, bottleId: design.bottleId } : loaded;
                dispatch({
                  type: 'load',
                  design: fixedLabelSize ? resizeLabel(kept, fixedLabelSize) : kept,
                });
              }}
            />
          )}
          <LicencesButton />
        </Suspense>
      </div>

      {cropping && croppedElement?.type === 'image' && (
        <Suspense fallback={null}>
          <PhotoCropDialog
            key={cropping.source.dataUrl}
            source={cropping.source}
            view={cropping.view}
            element={croppedElement}
            onApply={(image, view) => void fillPhoto(cropping, image, view)}
            onCancel={() => {
              setCropping(null);
            }}
          />
        </Suspense>
      )}

      {/* On phones in the shop's popup: the open block and the toolbar below the step, so they
          never lie over the label (the label stays in view above them). */}
      {docked &&
        (filterBlock || openBlock || elementToolbar) &&
        createPortal(
          <EditorDock>
            {(filterBlock || openBlock) && (
              <div className="editor-dock-sheet">
                {filterBlock}
                {openBlock}
              </div>
            )}
            {elementToolbar && (
              <div className="editor-dock-bar">
                <ToolbarDocked.Provider value>{elementToolbar}</ToolbarDocked.Provider>
              </div>
            )}
          </EditorDock>,
          docked,
        )}
    </div>
  );
}

/**
 * The open block and the selected element's toolbar in the shop popup's place below the step
 * (`dock`): the block as a sheet that scrolls on its own, the toolbar below it. A click in it
 * keeps the selection; it has its own tooltips, as it lies outside the editor.
 */
function EditorDock({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className="editor-dock" data-keeps-selection>
      <Tooltips rootRef={ref} />
      {children}
    </div>
  );
}

/** The element while it is shown (its CSS can hide it, for example at some widths), else null. */
function useShownElement(element: HTMLElement | null): HTMLElement | null {
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    if (!element) return;
    const check = () => {
      setShown(getComputedStyle(element).display !== 'none');
    };
    // Hidden, it has no size of its own: its parent's width changes with the layout.
    const observer = new ResizeObserver(check);
    observer.observe(element.parentElement ?? element);
    check();
    return () => {
      observer.disconnect();
    };
  }, [element]);
  return element && shown ? element : null;
}
