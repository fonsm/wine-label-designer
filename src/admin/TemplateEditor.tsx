// Editing one label template in the admin: the designer at the bottle's label size and with its
// shape (no bottle or size choice, no print download), the template's name, and "Save in the
// shop", which writes it to the shop's "Label template" entry (a new one is created and linked).
import { appStyleSources } from '../styles/appSources';
import { Editor } from '../editor/Editor';
import { resizeLabel } from '../editor/operations';
import { useEditorState } from '../editor/useEditorState';
import { useT } from '../i18n/I18nContext';
import { createEmptyDesign, type Design } from '../model/schema';
import { LABEL_HEIGHT_MM, LABEL_WIDTH_MM } from '../print/geometry';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import type { AdminBottle, AdminTemplate } from './api';
import { storedDesign } from './TemplateList';
import { TemplateSaveBar, useTemplateSaving } from './TemplateSaveBar';

interface TemplateEditorProps {
  bottle: AdminBottle;
  /** The template to edit, or null for a new one. */
  template: AdminTemplate | null;
  onBack: () => void;
  /** A new template was created and linked: the bottle's new list. */
  onTemplateIds: (ids: string[]) => void;
}

/** The design to start with, at the bottle's label size and with its shape. */
function startDesign(bottle: AdminBottle, template: AdminTemplate | null): Design | null {
  const size = bottle.labelSize ?? { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM };
  const stored = template ? storedDesign(template) : createEmptyDesign();
  if (!stored) return null;
  return { ...resizeLabel(stored, size), bottleId: bottle.shape };
}

export function TemplateEditor(props: TemplateEditorProps) {
  const t = useT();
  const start = startDesign(props.bottle, props.template);
  if (!start) {
    return (
      <section className="admin-panel">
        <button type="button" className="admin-back" onClick={props.onBack}>
          ← {props.bottle.name}
        </button>
        <p role="alert" className="admin-error">
          {t('admin:brokenDesign')}
        </p>
      </section>
    );
  }
  return <TemplateDesigner {...props} start={start} />;
}

function TemplateDesigner({
  bottle,
  template,
  onBack,
  onTemplateIds,
  start,
}: TemplateEditorProps & { start: Design }) {
  const t = useT();
  const [state, dispatch] = useEditorState(start);
  const design = state.history.present;
  const saving = useTemplateSaving({
    bottle,
    kind: 'label',
    template,
    defaultName: t('admin:defaultName'),
    watched: [design],
    onTemplateIds,
  });

  return (
    <section className="admin-panel">
      <TemplateSaveBar
        backLabel={bottle.name}
        onBack={onBack}
        saving={saving}
        onSave={() => void saving.save(design)}
      />
      <Editor
        state={state}
        dispatch={dispatch}
        fixedBottle
        fixedLabelSize={design.labelSize}
        collarAllowed={false}
        printDownload={false}
        styleSources={appStyleSources}
        openPhotoSpots={false}
        preview={<LazyBottlePreview design={design} />}
      />
    </section>
  );
}
