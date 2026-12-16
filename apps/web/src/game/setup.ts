/**
 * The dials on the create-game form (docs/phase16.md §6): points to win and,
 * under Crown & Castle, the war mode of Banner & Blade (docs/rules.md §18.1)
 * and calm seas, the barbarians' grace period (docs/rules.md §16.6).
 * Pure: a chosen board or scenario plus the dials gives the scenario the game
 * is made from. Nothing changes for a game that leaves the dials alone.
 */

import { DEFAULT_FLEET_GRACE, DEFAULT_VICTORY_POINTS, MAX_VICTORY_POINTS, MIN_VICTORY_POINTS, type BannerMode, type BoardDefinition, type Scenario } from "@katan/engine";

export type WarChoice = BannerMode | "off";

export interface GameSetup {
  readonly victoryPoints: number;
  readonly war: WarChoice;
  /** Crown & Castle: the fleet sails only on a red 1–3 in the opening rounds (docs/rules.md §16.6). */
  readonly calmSeas: boolean;
}

export const WAR_CHOICES: readonly WarChoice[] = ["off", "calm", "cutthroat"];
export const WAR_LABEL: Readonly<Record<WarChoice, string>> = { off: "No war", calm: "Calm", cutthroat: "Cutthroat" };
export const WAR_BLURB: Readonly<Record<WarChoice, string>> = {
  off: "Crown & Castle as it is. Knights only face the barbarians.",
  calm: "War opens after the first barbarian attack. Settlements can be captured or razed, cities are only sacked, and nobody drops below two buildings.",
  cutthroat: "War opens as soon as setup ends. Cities can be captured too, and you can be cut down to your last building.",
};

/** Banner & Blade rides on Crown & Castle (docs/rules.md §18). */
export function warAvailable(scenario: Scenario | null): boolean {
  return scenario?.modules.crown === true;
}

/** What the chosen board or scenario plays to when the dials are left alone. */
export function baseSetup(scenario: Scenario | null): GameSetup {
  return {
    victoryPoints: scenario?.victoryPoints ?? DEFAULT_VICTORY_POINTS,
    war: warAvailable(scenario) ? (scenario?.modules.banner ?? "off") : "off",
    calmSeas: warAvailable(scenario) && (scenario?.fleetGrace ?? 0) > 0,
  };
}

export function clampPoints(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_VICTORY_POINTS;
  return Math.min(MAX_VICTORY_POINTS, Math.max(MIN_VICTORY_POINTS, Math.round(n)));
}

/** "20 points · Cutthroat war": only the dials that were moved. Empty when none were. */
export function setupSuffix(scenario: Scenario | null, setup: GameSetup): string {
  const base = baseSetup(scenario);
  const parts: string[] = [];
  if (clampPoints(setup.victoryPoints) !== base.victoryPoints) parts.push(`${clampPoints(setup.victoryPoints)} points`);
  const war = warAvailable(scenario) ? setup.war : "off";
  if (war !== base.war) parts.push(war === "off" ? "no war" : `${WAR_LABEL[war]} war`);
  const calm = warAvailable(scenario) && setup.calmSeas;
  if (calm !== base.calmSeas) parts.push(calm ? "calm seas" : "no calm seas");
  return parts.join(" · ");
}

/**
 * The scenario for this game, or null when the dials match the choice (the
 * caller then sends the board or scenario as it always did). A plain board
 * becomes a scenario with no modules, which plays the base rules to the chosen
 * points.
 */
export function withSetup(scenario: Scenario | null, definition: BoardDefinition, setup: GameSetup): Scenario | null {
  const suffix = setupSuffix(scenario, setup);
  if (suffix === "") return null;
  const base: Scenario = scenario ?? { id: definition.id ?? "table", name: definition.name, board: definition, modules: {}, victoryPoints: DEFAULT_VICTORY_POINTS };
  const modules: { tides?: boolean; crown?: boolean; banner?: BannerMode } = { ...base.modules };
  delete modules.banner;
  if (warAvailable(scenario) && setup.war !== "off") modules.banner = setup.war;
  const fleetGrace = warAvailable(scenario) && setup.calmSeas ? (base.fleetGrace || DEFAULT_FLEET_GRACE) : 0;
  const out: Scenario = { ...base, name: `${base.name} · ${suffix}`, victoryPoints: clampPoints(setup.victoryPoints), modules, fleetGrace };
  if (fleetGrace === 0) delete (out as { fleetGrace?: number }).fleetGrace;
  return out;
}
