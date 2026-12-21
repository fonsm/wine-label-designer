import { describe, expect, it } from 'vitest';
import {
  collarDesignSchema,
  createEmptyDesign,
  type CollarTemplate,
  type Design,
  type TextElement,
} from '../model/schema';
import { PNG_DATA_URL, fullCoverDesign, sampleDesign } from '../model/testing/fixtures';
import { jpegHeader } from '../upload/testing/fixtures';
import {
  canRedo,
  canUndo,
  createEditorReducer,
  createEditorState,
  type EditorAction,
  editorReducer,
  type EditorState,
  selectedElement,
} from './state';

const run = (state: EditorState, ...actions: EditorAction[]) =>
  actions.reduce(editorReducer, state);
const design = (state: EditorState) => state.history.present;
const ids = (state: EditorState) => design(state).elements.map((element) => element.id);

const addText: EditorAction = { type: 'addText', id: 't1', text: 'Riesling', fontFamily: 'Inter' };
const addImage: EditorAction = {
  type: 'addImage',
  elementId: 'i1',
  assetId: 'a1',
  dataUrl: PNG_DATA_URL,
  widthPx: 100,
  heightPx: 50,
};

describe('editorReducer', () => {
  it('starts with the given design and nothing selected', () => {
    const start = createEditorState(sampleDesign());
    expect(design(start)).toEqual(sampleDesign());
    expect(start.selectedId).toBeNull();
    expect(canUndo(start)).toBe(false);
  });

  it('adding text adds and selects it; undo removes it and clears the selection', () => {
    const added = run(createEditorState(createEmptyDesign()), addText);
    expect(ids(added)).toEqual(['t1']);
    expect(added.selectedId).toBe('t1');

    const undone = run(added, { type: 'undo' });
    expect(ids(undone)).toEqual([]);
    expect(undone.selectedId).toBeNull();

    const redone = run(undone, { type: 'redo' });
    expect(ids(redone)).toEqual(['t1']);
  });

  it('adding an image adds the asset and the element in one undo step', () => {
    const added = run(createEditorState(createEmptyDesign()), addImage);
    expect(Object.keys(design(added).assets)).toEqual(['a1']);
    expect(added.selectedId).toBe('i1');
    const undone = run(added, { type: 'undo' });
    expect(design(undone)).toEqual(createEmptyDesign());
  });

  it('add text, add image, move, undo: the move is undone, the elements stay', () => {
    const moved = run(createEditorState(createEmptyDesign()), addText, addImage, {
      type: 'update',
      id: 'i1',
      patch: { x: 1, y: 2 },
    });
    expect(selectedElement(moved)).toMatchObject({ id: 'i1', x: 1, y: 2 });

    const undone = run(moved, { type: 'undo' });
    expect(ids(undone)).toEqual(['t1', 'i1']);
    expect(selectedElement(undone)?.x).not.toBe(1);
    expect(canRedo(undone)).toBe(true);
  });

  it('every drag is its own undo step', () => {
    const state = run(
      createEditorState(createEmptyDesign()),
      addText,
      { type: 'update', id: 't1', patch: { x: 1 } },
      { type: 'update', id: 't1', patch: { x: 2 } },
    );
    expect(selectedElement(run(state, { type: 'undo' }))?.x).toBe(1);
  });

  it('typing into one field is merged into one undo step', () => {
    const state = run(
      createEditorState(createEmptyDesign()),
      addText,
      { type: 'update', id: 't1', patch: { text: 'R' }, merge: true },
      { type: 'update', id: 't1', patch: { text: 'Ro' }, merge: true },
      { type: 'update', id: 't1', patch: { text: 'Rosé' }, merge: true },
    );
    const undone = run(state, { type: 'undo' });
    expect(selectedElement(undone)).toMatchObject({ text: 'Riesling' });
  });

  it('newUndoStep: typing on the label after typing in the side field is its own undo step', () => {
    const state = run(
      createEditorState(createEmptyDesign()),
      addText,
      { type: 'update', id: 't1', patch: { text: 'Rosé' }, merge: true },
      { type: 'newUndoStep' },
      { type: 'update', id: 't1', patch: { text: 'Rosé 2024' }, merge: true },
      { type: 'update', id: 't1', patch: { text: 'Rosé 2024!' }, merge: true },
    );
    expect(selectedElement(run(state, { type: 'undo' }))).toMatchObject({ text: 'Rosé' });
    // Nothing else changes: no undo step of its own.
    const before = run(createEditorState(createEmptyDesign()), addText);
    expect(run(before, { type: 'newUndoStep' }).history.past).toBe(before.history.past);
  });

  it('deselect ends the selection only while that element is still selected', () => {
    const state = run(createEditorState(createEmptyDesign()), addText);
    expect(run(state, { type: 'deselect', id: 't1' }).selectedId).toBeNull();
    // Something else was selected in the meantime: it stays selected.
    const other = run(state, addImage);
    expect(run(other, { type: 'deselect', id: 't1' }).selectedId).toBe('i1');
    expect(run(other, { type: 'deselect', id: 't1' })).toBe(other);
  });

  it('changes to different fields are separate undo steps even when merged', () => {
    const state = run(
      createEditorState(createEmptyDesign()),
      addText,
      { type: 'update', id: 't1', patch: { text: 'Rosé' }, merge: true },
      { type: 'update', id: 't1', patch: { style: { fontSizePt: 30 } }, merge: true },
    );
    expect(selectedElement(run(state, { type: 'undo' }))).toMatchObject({ text: 'Rosé' });
  });

  it('delete removes and deselects; undo brings the element and its image back', () => {
    const start = run(createEditorState(createEmptyDesign()), addImage);
    const deleted = run(start, { type: 'delete', id: 'i1' });
    expect(ids(deleted)).toEqual([]);
    expect(design(deleted).assets).toEqual({});
    expect(deleted.selectedId).toBeNull();

    const undone = run(deleted, { type: 'undo' });
    expect(ids(undone)).toEqual(['i1']);
    expect(Object.keys(design(undone).assets)).toEqual(['a1']);
  });

  it('changes the layer order as an undoable step', () => {
    const state = run(createEditorState(sampleDesign()), {
      type: 'reorder',
      id: 'bg',
      direction: 'front',
    });
    expect(ids(state)).toEqual(['frame', 'title', 'logo', 'bg']);
    expect(ids(run(state, { type: 'undo' }))).toEqual(['bg', 'frame', 'title', 'logo']);
  });

  it('selecting does not create undo steps', () => {
    const state = run(createEditorState(sampleDesign()), { type: 'select', id: 'title' });
    expect(state.selectedId).toBe('title');
    expect(canUndo(state)).toBe(false);
  });

  it('ignores selecting an unknown element', () => {
    expect(
      run(createEditorState(sampleDesign()), { type: 'select', id: 'nope' }).selectedId,
    ).toBeNull();
  });

  it('ignores invalid updates without creating an undo step', () => {
    const start = run(createEditorState(createEmptyDesign()), addText);
    const state = run(start, { type: 'update', id: 't1', patch: { style: { color: 'nope' } } });
    expect(state).toBe(start);
  });

  it('opening a design replaces it and starts a fresh history', () => {
    const state = run(createEditorState(createEmptyDesign()), addText, {
      type: 'load',
      design: sampleDesign(),
    });
    expect(design(state)).toEqual(sampleDesign());
    expect(canUndo(state)).toBe(false);
    expect(state.selectedId).toBeNull();
  });

  it('every state on the undo stack is a valid design', async () => {
    const { designSchema } = await import('../model/schema');
    const state = run(createEditorState(createEmptyDesign()), addText, addImage, {
      type: 'update',
      id: 'i1',
      patch: { rotation: 30, width: 10 },
    });
    for (const snapshot of [...state.history.past, state.history.present]) {
      expect(designSchema.safeParse(snapshot).success).toBe(true);
    }
  });

  it('changing the label size is one undo step; typing a size is merged', () => {
    const start = createEditorState(sampleDesign());
    const state = run(
      start,
      { type: 'resizeLabel', size: { widthMm: 100, heightMm: 120 }, merge: true },
      { type: 'resizeLabel', size: { widthMm: 100, heightMm: 140 }, merge: true },
    );
    expect(design(state).labelSize).toEqual({ widthMm: 100, heightMm: 140 });
    expect(design(run(state, { type: 'undo' }))).toEqual(sampleDesign());
  });

  it('ignores invalid label sizes', () => {
    const start = createEditorState(sampleDesign());
    expect(run(start, { type: 'resizeLabel', size: { widthMm: 5, heightMm: 120 } })).toBe(start);
  });
});

describe('templates and bottles', () => {
  const OLD_ID = '428b6b26-72d4-4010-bdb2-520e4c6802de';
  const NEW_ID = 'db64c620-2540-49f3-8692-728486104d7a';
  const template = (): Design => ({
    ...sampleDesign(),
    templateId: 'classic',
    bottleId: 'schlegel-750',
    labelSize: { widthMm: 100, heightMm: 100 },
  });

  it('applying a template replaces the label, keeps the chosen bottle and can be undone', () => {
    const start = run(createEditorState(createEmptyDesign()), addText, {
      type: 'setBottle',
      bottleId: 'schlegel-750',
    });
    const applied = run(start, { type: 'applyTemplate', design: template() });
    expect(design(applied)).toEqual({ ...template(), bottleId: 'schlegel-750' });
    expect(applied.selectedId).toBeNull();

    const undone = run(applied, { type: 'undo' });
    expect(design(undone)).toEqual(design(start));
  });

  it('picking a bottle changes only the bottle and can be undone', () => {
    const start = run(createEditorState(createEmptyDesign()), addText);
    const picked = run(start, { type: 'setBottle', bottleId: 'champagne-750' });
    expect(design(picked)).toEqual({ ...design(start), bottleId: 'champagne-750' });
    expect(picked.selectedId).toBe('t1');
    expect(design(run(picked, { type: 'undo' })).bottleId).toBe(design(start).bottleId);
  });

  it('picking the bottle that is already chosen adds no undo step', () => {
    const start = createEditorState(createEmptyDesign());
    const same = run(start, { type: 'setBottle', bottleId: design(start).bottleId });
    expect(same).toBe(start);
  });

  it('applying a template keeps the collar label too', () => {
    const start = run(createEditorState(createEmptyDesign()), addText, {
      type: 'switchCollar',
      enabled: true,
    });
    const applied = run(start, { type: 'applyTemplate', design: template() });
    expect(design(applied).collar).toEqual(design(start).collar);
  });

  it('a template starts a new design: it gets the new design ID, never the template file’s own', () => {
    const start = createEditorState({ ...createEmptyDesign(), designId: OLD_ID });
    const fromFile = { ...template(), designId: OLD_ID };
    const applied = run(start, { type: 'applyTemplate', design: fromFile, designId: NEW_ID });
    expect(design(applied).designId).toBe(NEW_ID);
    expect(design(run(applied, { type: 'undo' })).designId).toBe(OLD_ID);

    const withoutId = run(start, { type: 'applyTemplate', design: fromFile });
    expect(design(withoutId)).not.toHaveProperty('designId');
  });

  it('refuses a template that is not a valid design', () => {
    const start = createEditorState(createEmptyDesign());
    const broken = { ...template(), elements: [{ id: '__proto__' }] } as unknown as Design;
    expect(run(start, { type: 'applyTemplate', design: broken })).toBe(start);
  });
});

describe('editorReducer: the collar label', () => {
  const withText = () => run(createEditorState(createEmptyDesign()), addText);

  it("switched on, starts with the label's first text and background, as one undo step", () => {
    const start = withText();
    const on = run(start, { type: 'switchCollar', enabled: true });
    expect(design(on).collar).toEqual({ enabled: true, text: 'Riesling', background: '#ffffff' });
    expect(design(run(on, { type: 'undo' })).collar).toEqual(design(start).collar);
  });

  it('switched off and on again, keeps what the shopper typed', () => {
    const typed = run(
      withText(),
      { type: 'switchCollar', enabled: true },
      { type: 'setCollar', patch: { text: 'Cuvée Anna', background: '#7b1e3a' } },
      { type: 'switchCollar', enabled: false },
    );
    expect(design(typed).collar.enabled).toBe(false);
    const again = run(typed, { type: 'switchCollar', enabled: true });
    expect(design(again).collar).toEqual({
      enabled: true,
      text: 'Cuvée Anna',
      background: '#7b1e3a',
    });
  });

  it('typing the collar text in a row is one undo step', () => {
    const on = run(withText(), { type: 'switchCollar', enabled: true });
    const typed = run(
      on,
      { type: 'setCollar', patch: { text: 'C' }, merge: true },
      { type: 'setCollar', patch: { text: 'Cu' }, merge: true },
      { type: 'setCollar', patch: { text: 'Cuv' }, merge: true },
    );
    expect(design(typed).collar.text).toBe('Cuv');
    expect(design(run(typed, { type: 'undo' })).collar.text).toBe('Riesling');
  });

  it('refuses an invalid collar (too long, or not a colour)', () => {
    const on = run(withText(), { type: 'switchCollar', enabled: true });
    expect(run(on, { type: 'setCollar', patch: { text: 'x'.repeat(500) } })).toBe(on);
    expect(run(on, { type: 'setCollar', patch: { background: 'red' } })).toBe(on);
  });
});

describe('editorReducer: collar templates (the shop popup)', () => {
  const goldBand = {
    id: 'gold-band',
    seal: null,
    widthMm: 50,
    heightMm: 16,
    elements: [
      {
        id: 'name',
        type: 'text',
        text: 'WEINGUT SONNENHANG',
        x: 2,
        y: 3,
        width: 46,
        height: 6,
        rotation: 0,
        opacity: 1,
        style: {
          fontFamily: 'Playfair Display',
          fontSizePt: 10,
          fontWeight: 'normal',
          fontStyle: 'normal',
          color: '#1d1a2b',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
      {
        id: 'year',
        type: 'text',
        text: '2024',
        x: 2,
        y: 10,
        width: 46,
        height: 4,
        rotation: 0,
        opacity: 1,
        style: {
          fontFamily: 'Playfair Display',
          fontSizePt: 8,
          fontWeight: 'normal',
          fontStyle: 'normal',
          color: '#1d1a2b',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
    ],
  } satisfies CollarTemplate;
  const start = () => createEditorState(createEmptyDesign());
  const choose = run(start(), {
    type: 'chooseCollarTemplate',
    template: goldBand,
    background: '#f2ede4',
  });

  it('choosing one switches the collar on with the template and its background, one undo step', () => {
    expect(design(choose).collar).toMatchObject({
      enabled: true,
      background: '#f2ede4',
      template: goldBand,
    });
    expect(design(run(choose, { type: 'undo' })).collar).toEqual(design(start()).collar);
  });

  it('"no collar" switches it off and forgets the template', () => {
    const off = run(choose, { type: 'chooseCollarTemplate', template: null });
    expect(design(off).collar.enabled).toBe(false);
    expect(design(off).collar.template).toBeUndefined();
  });

  it("changes one of the template's texts; typing in a row is one undo step per field", () => {
    const typed = run(
      choose,
      { type: 'setCollarTemplateText', elementId: 'name', text: 'W' },
      { type: 'setCollarTemplateText', elementId: 'name', text: 'We' },
      { type: 'setCollarTemplateText', elementId: 'year', text: '2025' },
    );
    const texts = design(typed).collar.template?.elements.map((each) =>
      each.type === 'text' ? each.text : null,
    );
    expect(texts).toEqual(['We', '2025']);
    const once = run(typed, { type: 'undo' });
    expect(
      design(once).collar.template?.elements.map((each) =>
        each.type === 'text' ? each.text : null,
      ),
    ).toEqual(['We', '2024']);
    const twice = run(once, { type: 'undo' });
    expect(design(twice).collar.template).toEqual(goldBand);
  });

  it('refuses a text over 120 characters, or an element that is not a text', () => {
    expect(
      run(choose, { type: 'setCollarTemplateText', elementId: 'name', text: 'x'.repeat(121) }),
    ).toBe(choose);
    expect(run(choose, { type: 'setCollarTemplateText', elementId: 'nope', text: 'x' })).toBe(
      choose,
    );
  });
});

describe('editorReducer: the seal of a collar template (the shop popup)', () => {
  const text = (id: string, value: string): TextElement => ({
    id,
    type: 'text',
    text: value,
    x: 2,
    y: 2,
    width: 30,
    height: 8,
    rotation: 0,
    opacity: 1,
    style: {
      fontFamily: 'Playfair Display',
      fontSizePt: 10,
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#1d1a2b',
      align: 'center',
      lineHeight: 1.2,
      letterSpacingEm: 0,
      curveDeg: 0,
    },
  });
  // Version 8: one design on the sheet; the year lies on the seal, the name on the band.
  const sealed = (photo: boolean): CollarTemplate => ({
    id: 'gold-seal',
    seal: { photo },
    widthMm: 150,
    heightMm: 55,
    elements: [text('name', 'WEINGUT'), text('year', '2024')],
  });
  const chosen = (photo = true) =>
    run(createEditorState(createEmptyDesign()), {
      type: 'chooseCollarTemplate',
      template: sealed(photo),
      background: '#f2ede4',
    });

  it('changes one text, and only that one', () => {
    const typed = run(chosen(), { type: 'setCollarTemplateText', elementId: 'year', text: '2025' });
    const elements = design(typed).collar.template?.elements;
    expect(elements?.[1]).toMatchObject({ text: '2025' });
    expect(elements?.[0]).toMatchObject({ text: 'WEINGUT' });
  });

  it("adds the shopper's photo to a seal with a photo spot, as one of the design's images", () => {
    const withPhoto = run(chosen(), {
      type: 'setSealPhoto',
      photo: { assetId: 'me', dataUrl: PNG_DATA_URL },
    });
    expect(design(withPhoto).collar.sealPhoto).toBe('me');
    expect(design(withPhoto).assets.me).toEqual({ dataUrl: PNG_DATA_URL });
    // One undo step.
    expect(design(run(withPhoto, { type: 'undo' })).collar.sealPhoto).toBeUndefined();
  });

  it('a new photo replaces the old one (its image goes too); removing it removes its image', () => {
    const first = run(chosen(), {
      type: 'setSealPhoto',
      photo: { assetId: 'one', dataUrl: PNG_DATA_URL },
    });
    const second = run(first, {
      type: 'setSealPhoto',
      photo: { assetId: 'two', dataUrl: PNG_DATA_URL },
    });
    expect(Object.keys(design(second).assets)).toEqual(['two']);
    const removed = run(second, { type: 'setSealPhoto', photo: null });
    expect(design(removed).collar.sealPhoto).toBeUndefined();
    expect(design(removed).assets).toEqual({});
  });

  it('refuses a photo for a seal without a photo spot', () => {
    const state = chosen(false);
    expect(
      run(state, { type: 'setSealPhoto', photo: { assetId: 'me', dataUrl: PNG_DATA_URL } }),
    ).toBe(state);
  });

  it('choosing another template, or no collar label, removes the seal photo and its image', () => {
    const withPhoto = run(chosen(), {
      type: 'setSealPhoto',
      photo: { assetId: 'me', dataUrl: PNG_DATA_URL },
    });
    for (const next of [
      run(withPhoto, { type: 'chooseCollarTemplate', template: null }),
      run(withPhoto, {
        type: 'chooseCollarTemplate',
        template: { ...sealed(true), id: 'other' },
        background: '#ffffff',
      }),
    ]) {
      expect(design(next).collar.sealPhoto).toBeUndefined();
      expect(design(next).assets).toEqual({});
    }
  });
});

describe('editorReducer: moving a layer (drag-and-drop)', () => {
  it('moves the element and keeps it selected, as one undo step', () => {
    const start = run(createEditorState(createEmptyDesign()), addText, addImage, {
      type: 'select',
      id: 't1',
    });
    expect(ids(start)).toEqual(['t1', 'i1']);
    const moved = run(start, { type: 'moveLayer', id: 't1', index: 1 });
    expect(ids(moved)).toEqual(['i1', 't1']);
    expect(moved.selectedId).toBe('t1');
    expect(ids(run(moved, { type: 'undo' }))).toEqual(['t1', 'i1']);
  });

  it('adds no undo step when nothing moves', () => {
    const start = run(createEditorState(createEmptyDesign()), addText, addImage);
    expect(run(start, { type: 'moveLayer', id: 't1', index: 0 })).toBe(start);
  });
});

describe('createEditorReducer: the format it checks against', () => {
  // A collar template's front area: smaller than a label may be.
  const front = createEditorState({
    ...createEmptyDesign(),
    labelSize: { widthMm: 50, heightMm: 16 },
  });
  const addGraphic = {
    type: 'addGraphic',
    elementId: 'g',
    graphicId: 'grapes',
    aspect: 0.8,
  } as const;

  it('labels: refuses changes to a design smaller than a label', () => {
    expect(editorReducer(front, addGraphic)).toBe(front);
  });

  it('collar templates: works on the front area', () => {
    const reducer = createEditorReducer(collarDesignSchema);
    expect(reducer(front, addGraphic).history.present.elements).toHaveLength(1);
  });
});

describe('setImageAsset (photo styles)', () => {
  const STYLED = `data:image/jpeg;base64,${btoa(String.fromCharCode(...jpegHeader(8, 8)))}`;
  const start = () => ({ ...createEditorState(sampleDesign()), selectedId: 'logo' });
  const logoAsset = (state: EditorState) => {
    const logo = design(state).elements.find((element) => element.id === 'logo');
    return logo?.type === 'image' ? logo.assetId : undefined;
  };

  it('shows the styled picture as one undo step, and undo brings the photo back', () => {
    const styled = run(start(), {
      type: 'setImageAsset',
      id: 'logo',
      assetId: 'styled',
      dataUrl: STYLED,
    });
    expect(logoAsset(styled)).toBe('styled');
    expect(styled.selectedId).toBe('logo');
    const undone = run(styled, { type: 'undo' });
    expect(logoAsset(undone)).toBe('img-1');
    expect(canUndo(undone)).toBe(false);
  });

  it('refuses a picture that is not a PNG or JPEG', () => {
    const state = start();
    const next = run(state, {
      type: 'setImageAsset',
      id: 'logo',
      assetId: 'bad',
      dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=',
    });
    expect(next).toBe(state);
  });
});

describe('clearImageAsset ("Remove photo": the photo spot stays)', () => {
  const start = () => ({ ...createEditorState(sampleDesign()), selectedId: 'logo' });
  const logo = (state: EditorState) =>
    design(state).elements.find((element) => element.id === 'logo');

  it('empties the photo as one undo step; the spot stays selected; undo brings the photo back', () => {
    const emptied = run(start(), { type: 'clearImageAsset', id: 'logo' });
    expect(logo(emptied)).toMatchObject({ type: 'image', assetId: null });
    expect(emptied.selectedId).toBe('logo');
    const undone = run(emptied, { type: 'undo' });
    expect(logo(undone)).toMatchObject({ assetId: 'img-1' });
  });

  it('changes nothing for an empty spot', () => {
    const emptied = run(start(), { type: 'clearImageAsset', id: 'logo' });
    expect(run(emptied, { type: 'clearImageAsset', id: 'logo' })).toBe(emptied);
  });
});

describe('setPanelColor (the full cover\'s "Back of the bottle")', () => {
  it("changes a full cover's panel colour; dragging the colour is one undo step", () => {
    const state = run(
      createEditorState(fullCoverDesign('#7a2230')),
      { type: 'setPanelColor', color: '#112233', merge: true },
      { type: 'setPanelColor', color: '#445566', merge: true },
    );
    expect(design(state).fullCover).toEqual({ panelColor: '#445566' });
    expect(design(run(state, { type: 'undo' })).fullCover).toEqual({ panelColor: '#7a2230' });
  });

  it('does nothing on a label, or with a colour that is not #rrggbb', () => {
    const label = createEditorState(sampleDesign());
    expect(run(label, { type: 'setPanelColor', color: '#112233' })).toBe(label);
    const cover = createEditorState(fullCoverDesign());
    expect(run(cover, { type: 'setPanelColor', color: 'red' })).toBe(cover);
  });
});
