import { describe, expect, it } from "vitest";
import { builtInBoard, builtInScenario, createGame, scenarioHasErrors } from "@katan/engine";
import { baseSetup, clampPoints, setupSuffix, warAvailable, withSetup } from "../src/game/setup";

const players = [
  { id: "a", name: "A" },
  { id: "b", name: "B" },
  { id: "c", name: "C" },
];

describe("docs/phase16.md §6 create-game dials", () => {
  it("a plain board plays to 10 and has no war toggle", () => {
    expect(baseSetup(null)).toEqual({ victoryPoints: 10, war: "off", calmSeas: false });
    expect(warAvailable(null)).toBe(false);
  });

  it("a scenario's own values are the defaults", () => {
    expect(baseSetup(builtInScenario("crownStandard"))).toEqual({ victoryPoints: 13, war: "off", calmSeas: true });
    expect(baseSetup(builtInScenario("bannerStandard"))).toEqual({ victoryPoints: 13, war: "cutthroat", calmSeas: true });
    expect(warAvailable(builtInScenario("crownStandard"))).toBe(true);
  });

  it("dials left alone change nothing", () => {
    const crown = builtInScenario("crownStandard");
    expect(withSetup(crown, crown.board, baseSetup(crown))).toBeNull();
    expect(withSetup(null, builtInBoard("beginner"), baseSetup(null))).toBeNull();
  });

  it("the slider runs from 3 to 30", () => {
    expect(clampPoints(1)).toBe(3);
    expect(clampPoints(45)).toBe(30);
    expect(clampPoints(17.4)).toBe(17);
  });

  it("a plain board with moved points becomes a scenario with no modules", () => {
    const board = builtInBoard("beginner");
    const s = withSetup(null, board, { victoryPoints: 30, war: "off", calmSeas: false });
    expect(s).not.toBeNull();
    expect(s!.modules).toEqual({});
    expect(s!.victoryPoints).toBe(30);
    expect(s!.name).toBe(`${board.name} · 30 points`);
    expect(scenarioHasErrors(s!)).toBe(false);
    const state = createGame({ seed: "dials", players, scenario: s! });
    expect(state.scenario?.victoryPoints).toBe(30);
    expect(state.crown ?? null).toBeNull();
    expect(state.banner).toBeUndefined();
  });

  it("the war toggle adds, changes and removes Banner & Blade on a Crown & Castle scenario", () => {
    const crown = builtInScenario("crownStandard");
    const calm = withSetup(crown, crown.board, { victoryPoints: 13, war: "calm", calmSeas: true })!;
    expect(calm.modules).toEqual({ ...crown.modules, banner: "calm" });
    expect(calm.name).toBe(`${crown.name} · Calm war`);
    expect(createGame({ seed: "dials", players, scenario: calm }).scenario?.banner).toBe("calm");

    const banner = builtInScenario("bannerStandard");
    const off = withSetup(banner, banner.board, { victoryPoints: 20, war: "off", calmSeas: true })!;
    expect(off.modules.banner).toBeUndefined();
    expect(off.modules.crown).toBe(true);
    expect(setupSuffix(banner, { victoryPoints: 20, war: "off", calmSeas: true })).toBe("20 points · no war");
    expect(createGame({ seed: "dials", players, scenario: off }).banner).toBeUndefined();
  });

  it("the war toggle is ignored where there is no Crown & Castle", () => {
    const board = builtInBoard("beginner");
    expect(withSetup(null, board, { victoryPoints: 10, war: "cutthroat", calmSeas: false })).toBeNull();
    expect(withSetup(null, board, { victoryPoints: 12, war: "cutthroat", calmSeas: true })!.modules).toEqual({});
  });

  it("docs/rules.md §16.6 calm seas: on by default for the built-in Crown & Castle games; the box turns it off or on", () => {
    const crown = builtInScenario("crownStandard");
    expect(crown.fleetGrace).toBe(3);
    expect(createGame({ seed: "dials", players, scenario: crown }).scenario?.fleetGrace).toBe(3);
    const rough = withSetup(crown, crown.board, { victoryPoints: 13, war: "off", calmSeas: false })!;
    expect(rough.fleetGrace).toBeUndefined();
    expect(rough.name).toBe(`${crown.name} · no calm seas`);
    expect(createGame({ seed: "dials", players, scenario: rough }).scenario?.fleetGrace).toBeUndefined();
    // A Crown & Castle scenario saved without it gets the standard three rounds when the box is ticked.
    const plain = { ...crown, fleetGrace: 0 };
    expect(baseSetup(plain).calmSeas).toBe(false);
    expect(withSetup(plain, plain.board, { victoryPoints: 13, war: "off", calmSeas: true })!.fleetGrace).toBe(3);
  });
});
