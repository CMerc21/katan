import { describe, expect, it } from "vitest";
import { POLITICS_CARDS, SCIENCE_CARDS, TRADE_CARDS } from "@katan/engine";
import { PROGRESS_GLYPHS, WAR_CARDS, isWarCard } from "@/components/cardArt/progress";
import { cos, safeId, sin } from "@/components/cardArt/kit";
import { HUD_COPY } from "@/hud/hudCopy";
import { AWARD_LABEL } from "@/components/cardArt/awards";

describe("docs/card-art.md card art", () => {
  it("§5 every progress card and every war card has its own emblem", () => {
    for (const card of [...TRADE_CARDS, ...POLITICS_CARDS, ...SCIENCE_CARDS, ...WAR_CARDS]) {
      expect(typeof (PROGRESS_GLYPHS as Record<string, unknown>)[card], card).toBe("function");
    }
  });

  it("§5 war cards are recognised by id", () => {
    expect(WAR_CARDS.every(isWarCard)).toBe(true);
    expect(isWarCard("bishop")).toBe(false);
  });

  it("§1 ids are safe inside url(#…) and trigonometry is rounded for hydration", () => {
    expect(safeId(":r1a:")).toBe("kr1a");
    expect(cos(Math.PI / 3)).toBe(0.5);
    expect(sin(Math.PI / 6)).toBe(0.5);
  });

  it("§10 every award has a name and a hover description", () => {
    for (const award of Object.keys(AWARD_LABEL)) expect((HUD_COPY.awards as Record<string, string>)[award]).toBeTruthy();
  });
});
