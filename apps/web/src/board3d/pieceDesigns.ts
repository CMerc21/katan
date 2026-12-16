/**
 * Which model each kind of piece is drawn as (docs/phase15.md §8). Every
 * kind was built three times over in `tools/models/`, as three different
 * pieces rather than three colourings of one, and the player picks one per
 * kind under Settings → Pieces. Pure: the choice is stored with the other
 * settings and `loadPiece` turns it into a file name.
 */

export const PIECE_KINDS = ["settlement", "city", "knight", "road", "ship", "fleet"] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];

export const PIECE_DESIGN_IDS = ["a", "b", "c"] as const;
export type PieceDesign = (typeof PIECE_DESIGN_IDS)[number];

export type PieceDesigns = Readonly<Record<PieceKind, PieceDesign>>;

export const DEFAULT_PIECE_DESIGNS: PieceDesigns = { settlement: "a", city: "a", knight: "a", road: "b", ship: "a", fleet: "a" };

/** What the Settings panel calls each kind and each of its designs. */
export const PIECE_DESIGN_LABELS: Readonly<Record<PieceKind, { readonly title: string; readonly designs: Readonly<Record<PieceDesign, string>> }>> = {
  settlement: { title: "Settlements", designs: { a: "Cottage", b: "Roundhouse", c: "Longhouse" } },
  city: { title: "Cities", designs: { a: "Keep", b: "Cathedral", c: "Round tower" } },
  knight: { title: "Knights", designs: { a: "Men-at-arms", b: "Footmen", c: "Riders" } },
  road: { title: "Roads", designs: { a: "Cobbles", b: "Logs", c: "Beam" } },
  ship: { title: "Ships", designs: { a: "Cog", b: "Dhow", c: "Galley" } },
  fleet: { title: "Barbarians", designs: { a: "Dragon ship", b: "Ram", c: "Corsair" } },
};

export function isPieceDesign(v: unknown): v is PieceDesign {
  return v === "a" || v === "b" || v === "c";
}

/** A stored choice, with the default for every kind it leaves out or gets wrong. */
export function parsePieceDesigns(raw: unknown): PieceDesigns {
  const obj = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_PIECE_DESIGNS };
  for (const kind of PIECE_KINDS) {
    const v = obj[kind];
    if (isPieceDesign(v)) out[kind] = v;
  }
  return out;
}
