// A small flat picture of a bottle in its colours. Decorative: the name is always next to it.
import { useId } from 'react';
import type { BottleShape } from './bottles';
import { silhouette } from './silhouette';

/** Where a label is, in mm: from the bottle's axis and its top. */
export interface LabelArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function BottleSilhouette({
  bottle,
  label = null,
}: {
  bottle: BottleShape;
  /** A blank label on it. */
  label?: LabelArea | null;
}) {
  const clipId = useId();
  const { viewBox, outline, capsuleHeight } = silhouette(bottle);
  return (
    <svg
      viewBox={`${String(viewBox.x)} ${String(viewBox.y)} ${String(viewBox.width)} ${String(viewBox.height)}`}
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={clipId}>
        <path d={outline} />
      </clipPath>
      <path d={outline} fill={bottle.glassColor} />
      <rect
        x={viewBox.x}
        y={0}
        width={viewBox.width}
        height={capsuleHeight}
        fill={bottle.capsuleColor}
        clipPath={`url(#${clipId})`}
      />
      {label && <rect {...label} fill="#fdfbf5" />}
    </svg>
  );
}
