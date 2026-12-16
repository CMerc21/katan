/**
 * How much larger than its fitted size a piece stands on the board
 * (docs/phase17.md §9). Applied by the board's figures around whichever
 * model is showing (the GLB from `loadPiece` or the procedural fallback), so
 * it carries over to rebuilt models without touching `PIECES`. The piles
 * beside each seat and the editor thumbnails keep the fitted size.
 *
 * Charles asked for the knights, the cities and the two hex figures (robber
 * and merchant) to read larger at play size; settlements and roads are fine.
 */
export const PLAY_SCALE = {
  /** Every city model: plain, walled, metropolis, walled metropolis (their plinths too). */
  city: 1.2,
  knight: 1.25,
  robber: 1.25,
  merchant: 1.25,
} as const;
