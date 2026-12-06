// A failure as text for the shop owner: Shopify's message, or whatever was thrown.

export function errorText(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}
