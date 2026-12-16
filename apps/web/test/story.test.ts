import { describe, expect, it } from "vitest";
import { GEOMETRY, builtInScenario, createGame, hexVerticesOf, parseHexId, redact, type GameEvent, type Hand } from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import { narrate, playableCards, robberMarks, stageMoment, type Story } from "@/hud/story";

const PLAYERS = [
  { id: "a", name: "Ada" },
  { id: "b", name: "Bo" },
  { id: "c", name: "Cy" },
];
const hand = (h: Partial<Hand>): Hand => ({ wood: 0, clay: 0, wool: 0, grain: 0, ore: 0, ...h });
const ev = <E extends Omit<GameEvent, "seq">>(e: E, seq = 1): GameEvent => ({ ...e, seq }) as unknown as GameEvent;
const base = (): RedactedState => redact(createGame({ seed: "story", players: PLAYERS, board: "beginner" }), "a");
const crown = (): RedactedState => redact(createGame({ seed: "story", players: PLAYERS, scenario: builtInScenario("crownStandard") }), "a");
const tell = (events: GameEvent[], view = base()): Story | null => events.reduce<Story | null>((s, e) => narrate(s, e, view, "a"), null);
const hex = () => Object.keys(base().board.hexes)[0]!;

describe("docs/phase17.md §4 the narration line", () => {
  it("a roll and what it produced read as one sentence, the viewer first and as 'you'", () => {
    const story = tell([
      ev({ kind: "diceRolled", playerId: "b", dice: [4, 6] }),
      ev({ kind: "produced", gains: [{ playerId: "c", hex: hex(), resource: "ore", count: 2 }, { playerId: "a", hex: hex(), resource: "grain", count: 1 }] }, 2),
    ]);
    expect(story?.text).toBe("Bo rolled 10: you get 1 grain, Cy gets 2 ore");
    expect(story?.tone).toBe("good");
  });

  it("commodities join the same sentence, and a roll that pays the viewer nothing says so only through the others", () => {
    const story = tell(
      [
        ev({ kind: "diceRolled", playerId: "a", dice: [2, 3] }),
        ev({ kind: "produced", gains: [{ playerId: "b", hex: hex(), resource: "wool", count: 1 }] }, 2),
        ev({ kind: "commoditiesProduced", gains: [{ playerId: "b", hex: hex(), commodity: "cloth", count: 1 }] }, 3),
      ],
      crown(),
    );
    expect(story?.text).toBe("You rolled 5: Bo gets 1 wool and 1 cloth");
    expect(story?.tone).toBe("plain");
  });

  it("the fleet's step rides on the roll that moved it, whichever of the two the production follows", () => {
    const roll = ev({ kind: "diceRolled", playerId: "a", dice: [1, 2], red: 1, event: "fleet" });
    const fleet = ev({ kind: "fleetAdvanced", position: 2 }, 2);
    const gain = ev({ kind: "produced", gains: [{ playerId: "a", hex: hex(), resource: "ore", count: 1 }] }, 3);
    expect(tell([roll, fleet], crown())?.text).toBe("You rolled 3 · barbarians 2 of 7");
    expect(tell([roll, fleet, gain], crown())?.text).toBe("You rolled 3: you get 1 ore · barbarians 2 of 7");
    expect(tell([roll, gain, fleet], crown())?.text).toBe("You rolled 3: you get 1 ore · barbarians 2 of 7");
    expect(tell([fleet], crown())?.text).toBe("The barbarian fleet sails closer (2 of 7)");
  });

  it("a bot's build, trade and steal are told, with the card named only to the two involved", () => {
    expect(tell([ev({ kind: "built", playerId: "b", piece: "road", at: "x" })])?.text).toBe("Bo built a road");
    expect(tell([ev({ kind: "built", playerId: "a", piece: "city", at: "x" })])?.text).toBe("You upgraded to a city");
    expect(tell([ev({ kind: "tradeAccepted", from: "b", to: "c", give: hand({ wool: 1 }), receive: hand({ ore: 2 }) })])?.text).toBe("Bo gave Cy 1 wool for 2 ore");
    expect(tell([ev({ kind: "tradeAccepted", from: "b", to: "a", give: hand({ wool: 1 }), receive: hand({ ore: 1 }) })])?.text).toBe("Bo gave you 1 wool for 1 ore");
    const stolen = tell([ev({ kind: "stole", from: "a", to: "b", resource: "grain" })]);
    expect(stolen?.text).toBe("Bo stole 1 grain from you");
    expect(stolen?.tone).toBe("bad");
    expect(tell([ev({ kind: "stole", from: "c", to: "b", resource: null })])?.text).toBe("Bo stole a card from Cy");
    expect(tell([ev({ kind: "maritimeTrade", playerId: "c", give: "wool", count: 4, receive: "ore" })])?.text).toBe("Cy traded 4 wool to the bank for 1 ore");
  });

  it("an event with nothing to say leaves the line as it was", () => {
    const first = tell([ev({ kind: "built", playerId: "b", piece: "road", at: "x" })]);
    expect(narrate(first, ev({ kind: "turnEnded", playerId: "b" }, 2), base(), "a")).toBe(first);
  });

  it("the barbarians' attack names the numbers and the outcome", () => {
    const held = tell([ev({ kind: "fleetAttacked", strength: 3, defense: 4, idle: 0, result: "defended", defenders: ["a"], losers: [] })], crown());
    expect(held?.text).toBe("The barbarians attack with 3 against 4 knights: the realm holds");
    const lost = tell([ev({ kind: "fleetAttacked", strength: 3, defense: 1, idle: 0, result: "raided", defenders: [], losers: ["a"] })], crown());
    expect(lost?.text).toBe("The barbarians attack with 3 against 1 knight: the realm falls");
    expect(lost?.tone).toBe("bad");
  });
});

describe("docs/phase17.md §2 stage moments", () => {
  it("a roll, the fleet's attack, the defender and an accepted trade each take the middle of the screen", () => {
    const view = crown();
    expect(stageMoment(ev({ kind: "diceRolled", playerId: "b", dice: [3, 4], red: 2, event: "fleet" }), view)).toMatchObject({ kind: "roll", total: 7, playerId: "b", event: "fleet" });
    const attack = stageMoment(ev({ kind: "fleetAttacked", strength: 3, defense: 2, idle: 1, result: "raided", defenders: [], losers: ["c"] }), view);
    expect(attack).toMatchObject({ kind: "attack", strength: 3, defense: 2, result: "raided", losers: ["c"] });
    expect(stageMoment(ev({ kind: "defenderAwarded", playerId: "a", chip: true }), view)).toMatchObject({ kind: "defender", playerId: "a", chip: true });
    expect(stageMoment(ev({ kind: "tradeAccepted", from: "b", to: "a", give: hand({ wool: 1 }), receive: hand({ ore: 1 }) }), view)).toMatchObject({ kind: "trade", from: "b", to: "a" });
    expect(stageMoment(ev({ kind: "built", playerId: "b", piece: "road", at: "x" }), view)).toBeNull();
  });

  it("the attack lists each player's active knights, strongest first", () => {
    const state = createGame({ seed: "story", players: PLAYERS, scenario: builtInScenario("crownStandard") });
    const v = [...GEOMETRY.vertices][0]!;
    state.crown!.knights.push({ owner: "b", at: v, level: 2, active: true, actedThisTurn: false, builtOnTurn: 0 }, { owner: "a", at: v, level: 1, active: true, actedThisTurn: false, builtOnTurn: 0 }, { owner: "c", at: v, level: 3, active: false, actedThisTurn: false, builtOnTurn: 0 });
    const m = stageMoment(ev({ kind: "fleetAttacked", strength: 3, defense: 3, idle: 3, result: "defended", defenders: ["b"], losers: [] }), redact(state, "a"));
    expect(m?.kind === "attack" && m.sides).toEqual([{ playerId: "b", strength: 2 }, { playerId: "a", strength: 1 }]);
  });
});

describe("docs/phase17.md §5 the Cards badge", () => {
  it("counts only the cards a legal action can play right now", () => {
    expect(playableCards([])).toBe(0);
    expect(playableCards([{ type: "END_TURN", playerId: "a" }])).toBe(0);
    expect(playableCards([{ type: "PLAY_KNIGHT", playerId: "a" }, { type: "PLAY_MONOPOLY", playerId: "a", resource: "ore" }, { type: "PLAY_MONOPOLY", playerId: "a", resource: "wool" }])).toBe(2);
  });
});

describe("docs/phase17.md §3 robber marks", () => {
  it("lists who a tile would rob, with their hand size, never the viewer", () => {
    const state = createGame({ seed: "story", players: PLAYERS, board: "beginner" });
    const hexId = Object.keys(state.board.hexes)[0]!;
    const corners = parseHexId(hexId);
    const vs = hexVerticesOf(corners);
    state.players[1]!.settlements.push(vs[0]!);
    state.players[1]!.hand.wood = 3;
    state.players[2]!.cities.push(vs[2]!);
    state.players[0]!.settlements.push(vs[4]!);
    const marks = robberMarks(redact(state, "a"), hexId, "a");
    expect(marks).toEqual([
      { playerId: "b", color: state.players[1]!.color, cards: 3 },
      { playerId: "c", color: state.players[2]!.color, cards: 0 },
    ]);
    const empty = Object.keys(state.board.hexes).find((h) => robberMarks(redact(state, "a"), h, "a").length === 0);
    expect(empty).toBeDefined();
  });
});
