import { useMemo, useReducer, type Dispatch } from 'react';
import { createEmptyDesign, type Design } from '../model/schema';
import {
  createEditorReducer,
  createEditorState,
  type EditorAction,
  type EditorState,
} from './state';

export type EditorDispatch = Dispatch<EditorAction>;

/**
 * The app's document state: the design with undo history, plus the selection.
 * Owned by the app, so the editor and other views (for example the 3D preview) share it.
 */
export function useEditorState(
  initialDesign?: Design,
  /** The format whole designs are checked against: labels (default) or collar templates. */
  schema?: Parameters<typeof createEditorReducer>[0],
): [EditorState, EditorDispatch] {
  const reducer = useMemo(() => createEditorReducer(schema), [schema]);
  return useReducer(reducer, initialDesign ?? null, (design) =>
    createEditorState(design ?? createEmptyDesign()),
  );
}
