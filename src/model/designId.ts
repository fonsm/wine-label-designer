// The design ID (schema version 9): one ID per design, decided by the project owner on
// 2026-12-08. A design gets it when it is started in the popup (a template or the empty label)
// and keeps it while it is edited, saved again or opened again for a reorder; starting over gives
// a new ID. It goes with the order as the line item property "_Design ID" (AGENTS.md, "Order
// upload"), so the shop can find the design of an order again.
import type { Design } from './schema';

/**
 * A random UUID (version 4). Built from getRandomValues, which also works without HTTPS (unlike
 * crypto.randomUUID), like the element ids (src/editor/ids.ts).
 */
export function newDesignId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40; // version 4
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** The design with an ID: its own if it has one (a saved design keeps it), otherwise a new one. */
export function withDesignId(design: Design): DesignWithId {
  return hasDesignId(design) ? design : { ...design, designId: newDesignId() };
}

function hasDesignId(design: Design): design is DesignWithId {
  return design.designId !== undefined;
}

/** A design that has its ID. */
export type DesignWithId = Design & { designId: string };
