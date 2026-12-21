// Editing one full-cover template in the admin (docs/specs/full-cover-label.md, "In the admin
// page"): the designer on the bottle's design area, with the fixed panel locked left of it, filled
// with the spec's sample wine (a template is not tied to a product), in the template's panel
// colour, chosen in "Back of the bottle". The 3D bottle shows the whole label. "Save in the shop"
// writes a Label template entry whose design is a full cover (a new one is created and linked to
// the bottle's field `full_cover_templates`); the sample wine is never part of it.
import { useEffect, useMemo, useState } from 'react';
import { Editor } from '../editor/Editor';
import { useEditorState } from '../editor/useEditorState';
import type { FullCoverOffer } from '../fullCover/offer';
import type { PanelLayout } from '../fullCover/panelLayout';
import { preparePanel } from '../fullCover/preparePanel';
import { useFullCoverParts } from '../fullCover/useFullCoverParts';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import { appStyleSources } from '../styles/appSources';
import type { AdminBottle, AdminTemplate } from './api';
import { adminFullCover, fullCoverTemplateDesign } from './fullCover';
import { sizeText } from './ideaReview';
import type { TemplateStart } from './TemplatesPage';
import { TemplateSaveBar, useTemplateSaving } from './TemplateSaveBar';

interface FullCoverTemplateEditorProps {
  bottle: AdminBottle;
  /** The full-cover template to edit, or null for a new one. */
  template: AdminTemplate | null;
  /** What a new one starts with (a copy, or one made for another front size), instead of empty. */
  start: TemplateStart | null;
  /** The page "Back" goes to. */
  backLabel: string;
  onBack: () => void;
  /** A new full-cover template was created and linked: the bottle's new list. */
  onTemplateIds: (ids: string[]) => void;
}

type Panel =
  | { kind: 'loading' }
  | { kind: 'problem'; problem: string }
  | { kind: 'ready'; layout: PanelLayout };

export function FullCoverTemplateEditor(props: FullCoverTemplateEditorProps) {
  const t = useT();
  const found = useMemo(() => adminFullCover(props.bottle), [props.bottle]);
  const offer = found && 'offer' in found ? found.offer : null;
  const design = useMemo(
    () =>
      offer &&
      fullCoverTemplateDesign(
        props.template ?? props.start?.design ?? null,
        offer,
        props.bottle.shape,
      ),
    [offer, props.template, props.start, props.bottle.shape],
  );
  const [panel, setPanel] = useState<Panel>({ kind: 'loading' });

  useEffect(() => {
    if (!offer) return;
    let active = true;
    void preparePanel(offer).then((prepared) => {
      if (!active) return;
      setPanel(
        'problem' in prepared
          ? { kind: 'problem', problem: prepared.problem }
          : { kind: 'ready', layout: prepared.layout },
      );
    });
    return () => {
      active = false;
    };
  }, [offer]);

  const problem = !found
    ? t('admin:fullCoverProblem', { problem: '–' })
    : 'problem' in found
      ? t('admin:fullCoverProblem', { problem: found.problem })
      : !design
        ? t('admin:brokenFullCover')
        : panel.kind === 'problem'
          ? t('admin:fullCoverPanelProblem', { problem: panel.problem })
          : null;
  if (problem !== null || !offer || !design || panel.kind !== 'ready') {
    return (
      <section className="admin-panel">
        <button type="button" className="admin-back" onClick={props.onBack}>
          ← {props.backLabel}
        </button>
        {problem !== null ? (
          <p role="alert" className="admin-error">
            {problem}
          </p>
        ) : (
          <p role="status">{t('admin:fullCoverPreparing')}</p>
        )}
      </section>
    );
  }
  return <FullCoverDesigner {...props} design={design} cover={{ offer, layout: panel.layout }} />;
}

function FullCoverDesigner({
  bottle,
  template,
  start,
  backLabel,
  onBack,
  onTemplateIds,
  design: first,
  cover,
}: FullCoverTemplateEditorProps & {
  design: Design;
  cover: { offer: FullCoverOffer; layout: PanelLayout };
}) {
  const t = useT();
  const [state, dispatch] = useEditorState(first);
  const design = state.history.present;
  const parts = useFullCoverParts(cover, design, dispatch);
  const saving = useTemplateSaving({
    bottle,
    kind: 'fullCover',
    template,
    defaultName: start?.name ?? t('admin:fullCoverDefaultName'),
    occasion: start?.occasion ?? null,
    watched: [design],
    onTemplateIds,
  });

  return (
    <section className="admin-panel">
      <TemplateSaveBar
        backLabel={backLabel}
        onBack={onBack}
        saving={saving}
        onSave={() => void saving.save(design)}
      />
      <p className="editor-hint">
        {t('admin:fullCoverSheet', { size: sizeText(cover.offer.designArea) })}
      </p>
      <Editor
        state={state}
        dispatch={dispatch}
        fixedBottle
        fixedLabelSize={design.labelSize}
        collarAllowed={false}
        printDownload={false}
        styleSources={appStyleSources}
        openPhotoSpots={false}
        preview={
          <LazyBottlePreview
            design={design}
            fullCover={{ layout: cover.layout, cover: cover.offer }}
          />
        }
        beside={parts.beside}
        panelTop={parts.panelTop}
      />
    </section>
  );
}
