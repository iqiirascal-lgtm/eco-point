/**
 * Generates a deterministic, human-readable pickup code from a redemption UUID.
 */
export function formatClaimCode(redemptionId: string): string {
  const compact = redemptionId.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `ECO-${compact}`;
}
