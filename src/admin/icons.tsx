// The admin page's pictures for its buttons, in the style of the editor's (src/editor/icons.tsx).
// A picture alone only for the small buttons repeated at each template, with the action as
// accessible name and tooltip; everywhere else next to the text (docs/specs/admin.md, "Symbols").
import type { ReactNode } from 'react';
import { ToolIcon } from '../editor/icons';

export { DeleteIcon } from '../editor/icons';

/** A button's text with its picture before it. */
export function WithIcon({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="admin-with-icon">
      {icon}
      <span>{children}</span>
    </span>
  );
}

const icon = (path: string) =>
  function Icon() {
    return (
      <ToolIcon>
        <path d={path} />
      </ToolIcon>
    );
  };

/** A pencil, for editing. */
export const EditIcon = icon(
  'M4 16l.8-3.4L13.2 4.2a1.7 1.7 0 0 1 2.6 2.6L7.4 15.2zM11.8 5.6l2.6 2.6',
);
/** A cross, for taking away or closing; never for deleting (that is the bin). */
export const CrossIcon = icon('M5.5 5.5l9 9M14.5 5.5l-9 9');
export const PlusIcon = icon('M10 4v12M4 10h12');
export const LeftIcon = icon('M16 10H4.5M9 5.5L4.5 10 9 14.5');
export const RightIcon = icon('M4 10h11.5M11 5.5l4.5 4.5-4.5 4.5');
/** An arrow to a bar on the left, for "to the front". */
export const FrontIcon = icon('M4 4.5v11M16.5 10H7.5M11.5 6L7.5 10l4 4');
/** Two sheets, for a copy. */
export const CopyIcon = icon('M7 7h9.5v9.5H7zM13 7V3.5H3.5V13H7');
export const SearchIcon = icon('M8.8 3.5a5.3 5.3 0 1 0 0 10.6 5.3 5.3 0 0 0 0-10.6M12.7 12.7l4 4');
export const UploadIcon = icon('M10 13V4M6 7.5L10 3.5l4 4M3.5 13v3.5h13V13');
export const DownloadIcon = icon('M10 3.5V12.5M6 9l4 4 4-4M3.5 13v3.5h13V13');
/** A light bulb, for ideas. */
export const IdeaIcon = icon('M7.5 13.2a5 5 0 1 1 5 0v1.3h-5zM8.2 17h3.6');
