// Editor state: the design (with undo history) is the only document state. The selection is
// view state and is never saved or put on the undo stack.
import { collarDefaults } from '../collar/defaults';
import { graphicInfo } from '../graphics/library';
import {
  designSchema,
  type CollarTemplate,
  type Design,
  type DesignElement,
} from '../model/schema';
import type { LabelSize } from '../print/geometry';
import {
  commit,
  createHistory,
  redo,
  undo,
  canRedo as historyCanRedo,
  canUndo as historyCanUndo,
  type History,
} from './history';
import {
  addGraphicElement,
  addImageElement,
  addTextElement,
  deleteElement,
  type ElementPatch,
  type LayerDirection,
  makeBackground,
  moveElementTo,
  reorderElement,
  resizeLabel,
  setImageAsset,
  clearImageAsset,
  updateElement,
} from './operations';

export interface EditorState {
  history: History<Design>;
  selectedId: string | null;
}

export type EditorAction =
  | { type: 'addText'; id: string; text: string; fontFamily: string }
  | {
      type: 'addImage';
      elementId: string;
      assetId: string;
      dataUrl: string;
      widthPx: number;
      heightPx: number;
    }
  /** A graphic from the library; `at`: where it was dropped (label mm), else in the middle. */
  | {
      type: 'addGraphic';
      elementId: string;
      graphicId: string;
      aspect: number;
      at?: { x: number; y: number };
    }
  /** "Use as background": over the whole label with bleed, behind everything. */
  | { type: 'makeBackground'; id: string }
  /** Photo styles: another picture in a photo element (the styled one, or the original). */
  | { type: 'setImageAsset'; id: string; assetId: string; dataUrl: string }
  /** "Remove photo": the photo element stays as an empty photo spot. */
  | { type: 'clearImageAsset'; id: string }
  /** `merge`: consecutive changes to the same fields of the same element become one undo step (typing). */
  | { type: 'update'; id: string; patch: ElementPatch; merge?: boolean }
  | { type: 'delete'; id: string }
  | { type: 'reorder'; id: string; direction: LayerDirection }
  /** Drag-and-drop in the layers panel: to a place in the order (0 = back). */
  | { type: 'moveLayer'; id: string; index: number }
  /** `merge`: typing a size into the fields becomes one undo step. */
  | { type: 'resizeLabel'; size: LabelSize; merge?: boolean }
  | { type: 'select'; id: string | null }
  /** Ends the selection, if this element is still the selected one (a click outside, after it). */
  | { type: 'deselect'; id: string }
  /** The next change starts a new undo step, even if it could be merged (typing on the label). */
  | { type: 'newUndoStep' }
  | { type: 'undo' }
  | { type: 'redo' }
  /** Replaces the label with a template (one undo step); the chosen bottle stays. */
  /** A template starts a new design: with `designId`, its new ID (never the template's own). */
  | { type: 'applyTemplate'; design: Design; designId?: string }
  | { type: 'setBottle'; bottleId: string }
  /** Switched on with no text yet, the collar starts with the label's text and colour. */
  | { type: 'switchCollar'; enabled: boolean }
  /** `merge`: typing the text becomes one undo step. */
  | { type: 'setCollar'; patch: Partial<Omit<Design['collar'], 'enabled'>>; merge?: boolean }
  /**
   * The shop popup's collar choice: a collar template (with its background colour), or null for
   * no collar label.
   */
  | { type: 'chooseCollarTemplate'; template: CollarTemplate; background: string }
  | { type: 'chooseCollarTemplate'; template: null }
  /** One of the chosen collar template's texts; typing in a row is one undo step per text. */
  | { type: 'setCollarTemplateText'; elementId: string; text: string }
  /**
   * The shopper's photo in the chosen template's seal (it needs a photo spot), as one of the
   * design's images; null removes it. A previous photo's image goes.
   */
  | { type: 'setSealPhoto'; photo: { assetId: string; dataUrl: string } | null }
  /** A full cover's panel colour ("Back of the bottle"); `merge`: dragging it is one undo step. */
  | { type: 'setPanelColor'; color: string; merge?: boolean }
  /** Replaces the design (opened from a file) and starts a fresh history. */
  | { type: 'load'; design: Design };

export function createEditorState(design: Design): EditorState {
  return { history: createHistory(design), selectedId: null };
}

const hasElement = (design: Design, id: string | null): id is string =>
  id !== null && design.elements.some((element) => element.id === id);

/** Keeps the selection only if the element still exists (for example after undo). */
function withHistory(
  state: EditorState,
  history: History<Design>,
  selectedId = state.selectedId,
): EditorState {
  if (history === state.history && selectedId === state.selectedId) return state;
  return { history, selectedId: hasElement(history.present, selectedId) ? selectedId : null };
}

function mergeKey(id: string, patch: ElementPatch): string {
  const fields = Object.keys(patch).filter((key) => key !== 'style');
  const styleFields = Object.keys(patch.style ?? {}).map((key) => `style.${key}`);
  return `update:${id}:${[...fields, ...styleFields].sort().join(',')}`;
}

/**
 * The editor's reducer, checking whole designs against `schema`: the label format, or the collar
 * format while a collar template is designed (its front area is smaller than a label).
 */
export function createEditorReducer(
  schema: { safeParse: (data: unknown) => { success: boolean } } = designSchema,
) {
  return (state: EditorState, action: EditorAction): EditorState => reduce(state, action, schema);
}

/** The editor's reducer for labels. */
export const editorReducer = createEditorReducer();

function reduce(
  state: EditorState,
  action: EditorAction,
  schema: { safeParse: (data: unknown) => { success: boolean } },
): EditorState {
  const design = state.history.present;
  switch (action.type) {
    case 'addText':
      return withHistory(state, commit(state.history, addTextElement(design, action)), action.id);
    case 'addImage': {
      const next = addImageElement(design, action);
      // The image data comes from outside the editor: validate the whole design once.
      if (!schema.safeParse(next).success) return state;
      return withHistory(state, commit(state.history, next), action.elementId);
    }
    case 'addGraphic': {
      const graphic = graphicInfo(action.graphicId);
      if (!graphic) return state;
      const next = addGraphicElement(design, { ...action, graphic });
      if (!schema.safeParse(next).success) return state;
      return withHistory(state, commit(state.history, next), action.elementId);
    }
    case 'setImageAsset': {
      const next = setImageAsset(design, action.id, action);
      // The picture comes from outside the editor: validate the whole design once.
      if (next === design || !schema.safeParse(next).success) return state;
      return withHistory(state, commit(state.history, next));
    }
    case 'clearImageAsset': {
      const next = clearImageAsset(design, action.id);
      return next === design ? state : withHistory(state, commit(state.history, next));
    }
    case 'makeBackground':
      return withHistory(state, commit(state.history, makeBackground(design, action.id)));
    case 'update': {
      const next = updateElement(design, action.id, action.patch);
      const key = action.merge ? mergeKey(action.id, action.patch) : undefined;
      return withHistory(state, commit(state.history, next, key));
    }
    case 'delete':
      return withHistory(state, commit(state.history, deleteElement(design, action.id)));
    case 'reorder':
      return withHistory(
        state,
        commit(state.history, reorderElement(design, action.id, action.direction)),
      );
    case 'moveLayer': {
      const next = moveElementTo(design, action.id, action.index);
      return next === design ? state : withHistory(state, commit(state.history, next));
    }
    case 'resizeLabel':
      return withHistory(
        state,
        commit(
          state.history,
          resizeLabel(design, action.size),
          action.merge ? 'resizeLabel' : undefined,
        ),
      );
    case 'select':
      return action.id === null || hasElement(design, action.id)
        ? { ...state, selectedId: action.id }
        : state;
    case 'deselect':
      return state.selectedId === action.id ? { ...state, selectedId: null } : state;
    case 'newUndoStep':
      return state.history.mergeKey === null
        ? state
        : { ...state, history: { ...state.history, mergeKey: null } };
    case 'undo':
      return withHistory(state, undo(state.history));
    case 'redo':
      return withHistory(state, redo(state.history));
    case 'applyTemplate': {
      const next: Design = { ...action.design, bottleId: design.bottleId, collar: design.collar };
      // A template never passes on an ID of its own: the new design gets its own, or none yet.
      if (action.designId === undefined) delete next.designId;
      else next.designId = action.designId;
      if (!schema.safeParse(next).success) return state;
      return withHistory(state, commit(state.history, next), null);
    }
    case 'setBottle':
      if (action.bottleId === design.bottleId) return state;
      return withHistory(state, commit(state.history, { ...design, bottleId: action.bottleId }));
    case 'switchCollar': {
      if (action.enabled === design.collar.enabled) return state;
      const collar =
        action.enabled && design.collar.text === ''
          ? collarDefaults(design)
          : { ...design.collar, enabled: action.enabled };
      return withHistory(state, commit(state.history, { ...design, collar }));
    }
    case 'chooseCollarTemplate': {
      const rest = {
        enabled: false,
        text: design.collar.text,
        background: design.collar.background,
      };
      const collar: Design['collar'] = action.template
        ? { ...rest, enabled: true, background: action.background, template: action.template }
        : rest;
      // The seal photo belonged to the template chosen before: it goes, with its image.
      const next = { ...design, assets: withoutSealPhoto(design), collar };
      if (!schema.safeParse(next).success) return state;
      return withHistory(state, commit(state.history, next));
    }
    case 'setCollarTemplateText': {
      const template = design.collar.template;
      const target = template?.elements.find((each) => each.id === action.elementId);
      if (!template || target?.type !== 'text') return state;
      const retext = (elements: typeof template.elements) =>
        elements.map((each) =>
          each.id === action.elementId && each.type === 'text'
            ? { ...each, text: action.text }
            : each,
        );
      const next = {
        ...design,
        collar: {
          ...design.collar,
          template: { ...template, elements: retext(template.elements) },
        },
      };
      if (!schema.safeParse(next).success) return state;
      return withHistory(
        state,
        commit(state.history, next, `collar-template-text:${action.elementId}`),
      );
    }
    case 'setSealPhoto': {
      const { photo } = action;
      const collar = { ...design.collar };
      delete collar.sealPhoto;
      const assets = withoutSealPhoto(design);
      const next: Design = photo
        ? {
            ...design,
            assets: { ...assets, [photo.assetId]: { dataUrl: photo.dataUrl } },
            collar: { ...collar, sealPhoto: photo.assetId },
          }
        : { ...design, assets, collar };
      // The data comes from outside the editor (and the seal needs a photo spot).
      if (!schema.safeParse(next).success) return state;
      return withHistory(state, commit(state.history, next));
    }
    case 'setCollar': {
      const next = { ...design, collar: { ...design.collar, ...action.patch } };
      if (!schema.safeParse(next).success) return state;
      return withHistory(
        state,
        // Typing the text, or dragging the colour, each in a row is one undo step.
        commit(
          state.history,
          next,
          action.merge ? `collar:${Object.keys(action.patch).join(',')}` : undefined,
        ),
      );
    }
    case 'setPanelColor': {
      if (!design.fullCover || design.fullCover.panelColor === action.color) return state;
      const next = { ...design, fullCover: { panelColor: action.color } };
      if (!schema.safeParse(next).success) return state;
      return withHistory(
        state,
        commit(state.history, next, action.merge ? 'panel-color' : undefined),
      );
    }
    case 'load':
      return createEditorState(action.design);
  }
}

export const canUndo = (state: EditorState): boolean => historyCanUndo(state.history);
export const canRedo = (state: EditorState): boolean => historyCanRedo(state.history);

export function selectedElement(state: EditorState): DesignElement | null {
  return state.history.present.elements.find((element) => element.id === state.selectedId) ?? null;
}

/** The design's images without the seal photo's (only the seal uses it). */
function withoutSealPhoto(design: Design): Design['assets'] {
  const { sealPhoto } = design.collar;
  if (sealPhoto === undefined) return design.assets;
  return Object.fromEntries(Object.entries(design.assets).filter(([id]) => id !== sealPhoto));
}
