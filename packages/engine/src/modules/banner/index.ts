/**
 * Banner & Blade (docs/rules.md §18, docs/phase16.md): the war module. It
 * only runs on top of Crown & Castle and registers after it, so its `init`
 * finds the crown state. The knight rules it changes (level 4, marching on
 * other players' roads) live with the knights in `crown/`, keyed on
 * `bannerMode` / `warOpen`; this folder holds what is new: palisades,
 * sieges, battle honours and the war cards.
 */

import { registerModule } from "../hooks";
import { bannerOn, getPlayer } from "../../state";
import type { Action, GameState, Player, PlayerId } from "../../types";
import type { ModulePrompt } from "../types";
import { addWarCards } from "./cards";
import { bannerState, honoursOf } from "./common";
import { applyBreakPalisade, applyBuildPalisade, palisadeActions, prunePalisades } from "./palisades";
import { applySiege, applySiegePress, applySiegeRetreat, applySiegeSpoils, siegeActions, siegePromptActions } from "./siege";

function init(state: GameState): void {
  const honours: Record<PlayerId, number> = {};
  for (const p of state.players) honours[p.id] = 0;
  state.banner = { honours, palisades: [], ceasefire: [], razed: [], sieges: 0 };
  addWarCards(state);
}

function extraActions(state: GameState, playerId: PlayerId, out: Action[]): void {
  const player = getPlayer(state, playerId);
  palisadeActions(state, player, out);
  siegeActions(state, player, out);
}

function promptActions(state: GameState, prompt: ModulePrompt, playerId: PlayerId, out: Action[]): void {
  siegePromptActions(state, prompt, playerId, out);
}

function apply(state: GameState, action: Action): boolean {
  switch (action.type) {
    case "BUILD_PALISADE":
      applyBuildPalisade(state, action);
      return true;
    case "BREAK_PALISADE":
      applyBreakPalisade(state, action);
      return true;
    case "SIEGE":
      applySiege(state, action);
      return true;
    case "SIEGE_PRESS":
      applySiegePress(state, action);
      return true;
    case "SIEGE_RETREAT":
      applySiegeRetreat(state, action);
      return true;
    case "SIEGE_SPOILS":
      applySiegeSpoils(state, action);
      return true;
    default:
      return false;
  }
}

registerModule({
  id: "banner",
  enabled: (state: GameState) => bannerOn(state),
  init,
  extraActions,
  promptActions,
  apply,
  // §18.10: one point per battle honour, all public.
  victoryPoints: (state: GameState, player: Player) => ({ publicVP: honoursOf(state, player.id), hiddenVP: 0 }),
  // §18.9: a Ceasefire lasts until its player's next turn begins.
  onTurnStart: (state) => {
    const banner = bannerState(state);
    const current = state.players[state.currentPlayer]?.id;
    banner.ceasefire = banner.ceasefire.filter((id) => id !== current);
  },
  // §18.9: a razed settlement can be ransomed until its owner's next turn has ended.
  onTurnEnd: (state, player) => {
    const banner = bannerState(state);
    banner.razed = banner.razed.filter((r) => r.owner !== player.id);
  },
  // §18.4: a palisade leaves the board with its road.
  afterAction: (state) => prunePalisades(state),
});
