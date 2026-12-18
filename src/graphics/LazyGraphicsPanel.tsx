// The graphics gallery, loaded as its own file when the editor shows it: the first load of the
// editor stays small (see BUNDLE_BUDGETS in scripts/policy.mjs).
import { lazy, Suspense, type ComponentProps } from 'react';

const load = () => import('./GraphicsPanel');
const GraphicsPanel = lazy(load);

/** Loads the gallery's code ahead (as when it was always shown), so it opens without a wait. */
export function preloadGraphicsPanel(): void {
  void load();
  void import('./files');
}

export function LazyGraphicsPanel(props: ComponentProps<typeof GraphicsPanel>) {
  return (
    <Suspense fallback={null}>
      <GraphicsPanel {...props} />
    </Suspense>
  );
}
