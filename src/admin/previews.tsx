// Drawn previews in the admin page: a label template, and a collar template as printed on the
// bottle's collar sheet.
import { useEffect, useMemo, useRef, useState } from 'react';
import { collarSheet } from '../collar/sheet';
import { parseCollarTemplateFile } from '../collar/templateFile';
import { useCollarThumbnail } from '../collar/thumbnail';
import type { Design } from '../model/schema';
import { parseDesignJson } from '../model/serialize';
import { useLiveThumbnail } from '../templates/liveThumbnail';
import type { AdminBottle, AdminTemplate } from './api';
import { collarBottle } from './collar';

/** The stored design, checked; null if it is broken. */
export function storedDesign(template: AdminTemplate): Design | null {
  const loaded = parseDesignJson(JSON.stringify(template.design));
  return loaded.ok ? loaded.design : null;
}

/** A collar template as printed on the bottle's collar sheet (src/collar/thumbnail.ts). */
export function CollarPreview({
  template,
  bottle,
}: {
  template: AdminTemplate;
  bottle: AdminBottle;
}) {
  const shape = useMemo(() => collarBottle(bottle), [bottle]);
  const sheet = useMemo(() => (shape ? collarSheet(shape) : null), [shape]);
  const content = useMemo(
    () => (shape ? parseCollarTemplateFile(template.design, shape) : null),
    [template, shape],
  );
  const stored = useMemo(() => (content ? { ...content, id: 'preview' } : null), [content]);
  const src = useCollarThumbnail(stored, content?.background ?? '#ffffff', sheet);
  return (
    <span
      className="admin-preview"
      style={
        sheet ? { aspectRatio: `${String(sheet.widthMm)} / ${String(sheet.heightMm)}` } : undefined
      }
    >
      {src && <img src={src} alt="" />}
    </span>
  );
}

/** `px`: the longer side it is drawn with; larger pictures need more than a list's. */
export function DrawnPreview({ design, px }: { design: Design; px?: number }) {
  const src = useLiveThumbnail(design, true, px);
  const { widthMm, heightMm } = design.labelSize;
  return (
    <span
      className="admin-preview"
      style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
    >
      {src && <img src={src} alt="" />}
    </span>
  );
}

/** A preview drawn only once it is (nearly) in view: the gallery has about a hundred. */
export function PreviewInView({ design, px }: { design: Design; px?: number }) {
  const place = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !place.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: '300px' },
    );
    observer.observe(place.current);
    return () => {
      observer.disconnect();
    };
  }, [seen]);
  if (seen) return <DrawnPreview design={design} px={px} />;
  const { widthMm, heightMm } = design.labelSize;
  return (
    <span
      ref={place}
      className="admin-preview"
      style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
    />
  );
}
