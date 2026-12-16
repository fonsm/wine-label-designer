import type { ReactNode } from 'react';

// The editor's own pictures for its icon buttons (drawn here, no icon library): their names are
// the buttons' accessible names and tooltips (decided by the project owner, 2026-12-16).

/** A "T", for adding a text. */
export function TextIcon() {
  return (
    <ToolIcon>
      <path d="M4 4.5h12M10 4.5V16M7.5 16h5" />
    </ToolIcon>
  );
}

/** A circle, a square and a triangle, for the graphics. */
export function GraphicsIcon() {
  return (
    <ToolIcon>
      <circle cx="6.5" cy="6.5" r="3.5" />
      <rect x="11" y="3" width="6" height="6" rx="1" />
      <path d="M10 11l4 6H6z" />
    </ToolIcon>
  );
}

/** A picture with a mountain and a sun, for a photo. */
export function PhotoIcon() {
  return (
    <ToolIcon>
      <rect x="2.5" y="4" width="15" height="12" rx="1.5" />
      <path d="M2.5 14l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5" />
      <circle cx="13" cy="7.5" r="1.3" />
    </ToolIcon>
  );
}

/** An arrow turning back to the left. */
export function UndoIcon() {
  return (
    <ToolIcon>
      <path d="M7.5 5L4 8.5 7.5 12" />
      <path d="M4 8.5h8a4 4 0 0 1 0 8H9" />
    </ToolIcon>
  );
}

/** An arrow turning back to the right. */
export function RedoIcon() {
  return (
    <ToolIcon>
      <path d="M12.5 5L16 8.5 12.5 12" />
      <path d="M16 8.5H8a4 4 0 0 0 0 8h3" />
    </ToolIcon>
  );
}

/** A bin, for deleting the selected element. */
export function DeleteIcon() {
  return (
    <ToolIcon>
      <path d="M3.5 5.5h13M8 5.5V3.5h4v2M5.5 5.5l.8 11h7.4l.8-11M8.5 8.5v5.5M11.5 8.5v5.5" />
    </ToolIcon>
  );
}

/** A 20 px line icon, drawn in code (no icon set). */
export function ToolIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="floating-toolbar-icon"
      viewBox="0 0 20 20"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Templates: a label's layout (a band, a picture and lines). */
export function TemplatesIcon() {
  return (
    <ToolIcon>
      <rect x="4" y="2.5" width="12" height="15" rx="1.5" />
      <path d="M7 6h6M7.5 13h5M8.5 15.5h3" />
      <circle cx="10" cy="9.5" r="1.6" />
    </ToolIcon>
  );
}
