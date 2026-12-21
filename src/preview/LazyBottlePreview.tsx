// Loads the 3D preview (Three.js) as a separate file after the editor is shown, so it does not
// slow down the first page load. This file is in the main bundle; BottlePreview is not.
import { Component, Suspense, lazy, type ReactNode } from 'react';
import { useT } from '../i18n/context';
import type { Design } from '../model/schema';
import { PreviewSection } from './PreviewSection';
import type { PaperFinish } from './scene';
import type { BottleShape } from '../templates/bottles';
import type { PreviewFullCover } from './BottlePreview';

const BottlePreview = lazy(() => import('./BottlePreview'));

/**
 * `small`: the small preview of the saved label on a shop's product page. `paper`: matt or
 * glossy (the shop popup's last step).
 */
export function LazyBottlePreview({
  design,
  small = false,
  paper = 'matt',
  bottle,
  fullCover = null,
}: {
  design: Design;
  /** A full cover's panel, drawn left of the design (the whole label goes around the bottle). */
  fullCover?: PreviewFullCover | null;
  small?: boolean;
  paper?: PaperFinish;
  /** The bottle, if not the design's own (the admin: with the shop's collar height). */
  bottle?: BottleShape;
}) {
  const t = useT();
  return (
    <PreviewErrorBoundary
      fallback={
        <PreviewSection mode="error" small={small}>
          <p role="alert">{t('preview:loadFailed')}</p>
        </PreviewSection>
      }
    >
      <Suspense
        fallback={
          <PreviewSection mode="loading" small={small} bottleId={bottle?.id ?? design.bottleId}>
            <p className="editor-hint">{t('preview:loading')}</p>
          </PreviewSection>
        }
      >
        <BottlePreview
          design={design}
          small={small}
          paper={paper}
          bottle={bottle}
          fullCover={fullCover}
        />
      </Suspense>
    </PreviewErrorBoundary>
  );
}

/** Keeps the editor usable if the preview code cannot be loaded or crashes. */
class PreviewErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
