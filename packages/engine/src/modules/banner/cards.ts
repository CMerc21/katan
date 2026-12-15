/**
 * Banner & Blade §18.9 (docs/rules.md): the war cards. Mercenaries and the
 * wall half of the Sappers ride on `SIEGE { card }` (siege.ts); Ceasefire,
 * Ransom and the palisade half of the Sappers are ordinary `PLAY_PROGRESS`
 * effects registered with the crown module's card table.
 */

import { RuleError } from "../../errors";
import type { EdgeId, VertexId } from "../../geometry";
import { satisfiesDistanceRule } from "../../legal";
import { createRng, rng } from "../../rng";
import { updateLongestRoad } from "../../specialCards";
import { buildingAt, cardCount, emit, getPlayer } from "../../state";
import { stealRandomCard } from "../../turnHelpers";
import type { GameState, Player, ProgressPayload } from "../../types";
import { RANSOM_PRICE, WAR_DECK, type ProgressCard, type RazedSite } from "../types";
import { crownState, warOpen } from "../crown/common";
import { knightAt } from "../crown/knights";
import { registerProgressCard } from "../crown/progressCards";
import { bannerState } from "./common";
import { knightsAtEnds, removePalisade, requireEnemyPalisade } from "./palisades";

/** §18.9: the politics deck with the war cards shuffled in (top at index 0). */
export function addWarCards(state: GameState): void {
  const decks = crownState(state).decks;
  const cards: ProgressCard[] = [...decks.politics];
  for (const [card, n] of WAR_DECK) for (let i = 0; i < n; i++) cards.push(card);
  decks.politics = createRng(state.seed, "banner:deck:politics").shuffle(cards);
}

/** Palisades the Sappers could break for `player`: opposing ones with one of the player's knights at an end. */
export function sapperEdges(state: GameState, player: Player): EdgeId[] {
  if (!warOpen(state)) return [];
  return bannerState(state)
    .palisades.filter((p) => p.owner !== player.id && knightsAtEnds(state, player.id, p.edge).length > 0)
    .map((p) => p.edge)
    .sort();
}

/** Razed settlements `player` could ransom back right now. */
export function ransomSites(state: GameState, player: Player): RazedSite[] {
  if (player.pieces.settlements <= 0 || cardCount(state, player) < RANSOM_PRICE) return [];
  return bannerState(state).razed.filter((r) => r.owner === player.id && buildingAt(state, r.vertex) === null && knightAt(state, r.vertex) === null && satisfiesDistanceRule(state, r.vertex));
}

registerProgressCard("mercenaries", {
  beforeRoll: false,
  payloads: () => [],
  effect: () => {
    throw new RuleError("INVALID_CHOICE", "Mercenaries are played as a siege is declared");
  },
});

registerProgressCard("ceasefire", {
  beforeRoll: true,
  payloads: () => [null],
  effect: (state, player) => {
    const banner = bannerState(state);
    if (!banner.ceasefire.includes(player.id)) banner.ceasefire.push(player.id);
    emit(state, { kind: "ceasefireDeclared", playerId: player.id });
  },
});

registerProgressCard("sappers", {
  beforeRoll: true,
  payloads: (state, player) => sapperEdges(state, player).map((edge): ProgressPayload => ({ edge })),
  effect: (state, player, payload) => {
    if (!warOpen(state)) throw new RuleError("WAR_NOT_OPEN", "war is not open yet");
    const palisade = requireEnemyPalisade(state, player.id, payload.edge);
    if (knightsAtEnds(state, player.id, palisade.edge).length === 0) throw new RuleError("NOT_ADJACENT", "none of your knights stands at that palisade");
    removePalisade(state, palisade.edge);
    emit(state, { kind: "palisadeBroken", playerId: player.id, owner: palisade.owner, edge: palisade.edge, by: "sappers", knights: [] });
  },
});

registerProgressCard("ransom", {
  beforeRoll: true,
  payloads: (state, player) => ransomSites(state, player).map((r): ProgressPayload => ({ vertex: r.vertex })),
  effect: (state, player, payload) => {
    const vertex: unknown = payload.vertex;
    const site = ransomSites(state, player).find((r) => r.vertex === vertex);
    if (!site) throw new RuleError("INVALID_CHOICE", "no razed settlement of yours can be ransomed there");
    const banner = bannerState(state);
    banner.razed = banner.razed.filter((r) => r !== site);
    player.settlements.push(site.vertex as VertexId);
    player.pieces.settlements -= 1;
    emit(state, { kind: "settlementRansomed", playerId: player.id, to: site.by, vertex: site.vertex });
    const razer = getPlayer(state, site.by);
    const draw = rng(state.seed, state.actionIndex);
    for (let i = 0; i < RANSOM_PRICE; i++) stealRandomCard(state, razer, player, draw);
    updateLongestRoad(state);
  },
});
