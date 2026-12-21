// The full cover's parts of the designer (docs/specs/full-cover-label.md), the same in the shop's
// popup and in the admin page's full-cover template editor: the fixed panel locked left of the
// canvas, and "Back of the bottle" first in the side panel, where its colour is chosen. A click on
// the panel brings "Back of the bottle" into view.
import { useRef } from 'react';
import type { EditorDispatch } from '../editor/useEditorState';
import type { Design } from '../model/schema';
import { BLEED_MM } from '../print/geometry';
import { BackOfBottle } from './BackOfBottle';
import { PAPER_COLOR } from './design';
import type { FullCoverOffer } from './offer';
import { PanelBeside, panelBesideWidthMm } from './PanelBeside';
import type { PanelLayout } from './panelLayout';

/** The Editor's `beside` and `panelTop` for a full cover; none (null) for a label. */
export function useFullCoverParts(
  cover: { layout: PanelLayout; offer: FullCoverOffer } | null,
  design: Design,
  dispatch: EditorDispatch,
) {
  const backRef = useRef<HTMLElement>(null);
  if (!cover) return { beside: null, panelTop: null };
  return {
    beside: {
      widthMm: panelBesideWidthMm(cover.layout, BLEED_MM),
      node: (
        <PanelBeside
          layout={cover.layout}
          panelColor={design.fullCover?.panelColor ?? PAPER_COLOR}
          overlapMm={cover.offer.overlapMm}
          bleedMm={BLEED_MM}
          onOpen={() => {
            backRef.current?.scrollIntoView({ block: 'nearest' });
            backRef.current?.focus();
          }}
        />
      ),
    },
    panelTop: (
      <BackOfBottle
        ref={backRef}
        design={design}
        onColor={(color, merge) => {
          dispatch({ type: 'setPanelColor', color, merge });
        }}
      />
    ),
  };
}
