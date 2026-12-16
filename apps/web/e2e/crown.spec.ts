import { expect, test, type Page } from "@playwright/test";

/**
 * Crown & Castle (docs/phase11.md §11): a Crown & Castle — Standard hotseat
 * game shows the barbarian track's pills, the event die beside the number
 * dice and the improvement tri-track in the banner; the cost card's knight
 * row explains itself (docs/phase12.md). Driven through the accessible
 * overlay buttons like the other specs.
 */

test.use({ reducedMotion: "reduce" });

async function acknowledgeHandoff(page: Page): Promise<void> {
  const ready = page.getByTestId("handoff-ready");
  if (await ready.isVisible().catch(() => false)) await ready.click();
}

/** The first legal vertex whose overlay button is not under the cost card or the top banners. */
async function clearVertex(page: Page) {
  const vertices = page.locator('[data-testid^="target-vertex-"]');
  const n = await vertices.count();
  for (let k = 0; k < n; k++) {
    const b = await vertices.nth(k).boundingBox();
    if (b && b.x > 340 && b.y > 150 && b.y < 480) return vertices.nth(k);
  }
  return vertices.first();
}

/** Get through a seven: discards (nobody can owe this early, but stay robust). Before the first attack the robber stays home. */
async function resolveSeven(page: Page): Promise<void> {
  const discard = page.getByTestId("discard-confirm");
  while (await discard.isVisible().catch(() => false)) {
    await page.locator('[data-testid^="tray-"][data-clickable="true"]').first().click();
  }
  const hexes = page.locator('[data-testid^="target-hex-"]');
  if ((await hexes.count()) > 0) {
    await hexes.first().click({ force: true });
    const steal = page.locator('[data-testid^="steal-"]');
    if ((await steal.count()) > 0) await steal.first().click();
  }
}

test("Crown & Castle — Standard hotseat: setup, a roll with the event die, the fleet track, the tri-track badge and the knight button", async ({ page }) => {
  test.setTimeout(240_000); // software WebGL: the setup clicks alone take over a minute
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("404")) errors.push(m.text());
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("katan.settings", JSON.stringify({ animation: "off", sound: false, quality: "low", followTurns: false }));
    // The build-cost card is closed by default (the board marks every affordable spot); this spec drives the rows.
    window.localStorage.setItem("katan.hud.costCard", "1");
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("lobby-play").click(); // the hotseat form is behind Play (docs/phase13.md §1)
  const card = page.getByTestId("scenario-crownStandard");
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("data-scenario", "crown");
  await card.click();
  await page.getByTestId("count-3").click();
  await page.getByTestId("name-0").fill("Ada");
  await page.getByTestId("start").click();
  await expect(page).toHaveURL(/\/play$/);
  await page.getByTestId("handoff-ready").click();
  await expect(page.getByTestId("banner")).toHaveText("Ada: place a settlement");

  // The fleet track is on from the start, at step 0 with no attacks; the banner shows three empty tracks.
  const fleet = page.getByTestId("fleet-track");
  await expect(fleet).toBeAttached();
  await expect(fleet).toHaveAttribute("data-position", "0");
  await expect(fleet).toHaveAttribute("data-attacks", "0");
  await expect(page.getByTestId("fleet-ship")).toHaveCount(0);
  const tracks = page.getByTestId("tracks-p1-ada");
  await expect(tracks).toBeVisible();
  await expect(tracks.locator("[data-track]")).toHaveCount(3);
  await expect(tracks.locator('[data-track="trade"]')).toHaveAttribute("data-level", "0");
  // No development cards in this module: the deck prop on the table counts progress cards instead.
  await expect(page.getByTestId("deck-count")).toHaveText("53");

  // Setup: 3 players × 2 placements, a settlement then a road in round 1 and a city then a road in round 2 (docs/rules.md §16.9).
  const order = ["Ada", "Bo", "Cy", "Cy", "Bo", "Ada"];
  for (const [i, name] of order.entries()) {
    await acknowledgeHandoff(page);
    await expect(page.getByTestId("banner")).toHaveText(`${name}: place a ${i < 3 ? "settlement" : "city"}`);
    const vertices = page.locator('[data-testid^="target-vertex-"]');
    await expect(vertices.first()).toBeAttached({ timeout: 15_000 });
    // A vertex clear of the cost card (docs/phase12.md §4), which covers the table's bottom-left corner.
    await (await clearVertex(page)).click({ force: true });
    await expect(page.getByTestId("banner")).toHaveText(`${name}: place a road`);
    const edges = page.locator('[data-testid^="target-edge-"]');
    await expect(edges.first()).toBeAttached();
    await edges.first().click({ force: true });
  }
  await expect(page.locator('[data-testid="board"] [data-piece="settlement"]')).toHaveCount(3);
  await expect(page.locator('[data-testid="board"] [data-piece="city"]')).toHaveCount(3);
  await expect(page.getByTestId("log")).toContainText("setup complete");
  await expect(page.locator('[data-testid="board"] [data-piece="knight"]')).toHaveCount(0);

  // Ada's first turn: the commodity cells sit beside the resources in the tray; the Cards button explains there is nothing to play.
  await acknowledgeHandoff(page);
  await expect(page.getByTestId("banner")).toHaveText("Roll the dice");
  await expect(page.getByTestId("commodities").locator("[data-commodity]")).toHaveCount(3);
  await expect(page.getByTestId("cards")).toBeDisabled();
  await expect(page.getByTestId("cards")).toHaveAttribute("title", "You hold no progress cards");

  // Roll: the tray shows the red die and the event die, and the log names the event.
  await page.getByTestId("roll").click();
  await expect(page.getByTestId("log")).toContainText(/Ada rolled \d \+ \d = \d+ \(event die: (fleet|trade|politics|science)\)/);
  const tray = page.getByTestId("dice-tray");
  await expect(tray).toBeVisible();
  await expect(tray.getByTestId("red-die")).toHaveCount(1);
  const eventDie = tray.getByTestId("event-die");
  await expect(eventDie).toHaveCount(1);
  const face = await eventDie.getAttribute("data-event");
  expect(["fleet", "trade", "politics", "science"]).toContain(face);
  // Calm seas (docs/rules.md §16.6, on in this scenario): in the opening rounds a fleet face moves the fleet only on a red 1-3.
  await expect(page.getByTestId("fleet-calm")).toBeVisible();
  const red = Number(((await tray.getByTestId("red-die").getAttribute("aria-label")) ?? "").split(" ").pop());
  if (face === "fleet" && red <= 3) {
    await expect(fleet).toHaveAttribute("data-position", "1");
    await expect(page.getByTestId("fleet-ship")).toHaveCount(1);
  } else {
    await expect(fleet).toHaveAttribute("data-position", "0");
  }
  await resolveSeven(page);

  // The module's rows are on the cost card. Hiring a knight needs wool + ore: the row says so when Ada lacks them.
  await expect(page.getByTestId("end-turn")).toBeEnabled();
  for (const id of ["knight", "knight-promote", "improve", "wall"]) await expect(page.getByTestId(id)).toBeAttached();
  // Every player starts with a city (docs/rules.md §16.9) and no commodities, so improving waits on commodities and a wall only on clay.
  // (Unless this very roll paid her city a commodity: the framing decides which corners the setup clicks land on, docs/phase17.md §1.)
  const goods = page.getByTestId("commodities").locator("[data-commodity]");
  let held = 0;
  for (let k = 0; k < (await goods.count()); k++) held += Number(((await goods.nth(k).getAttribute("aria-label")) ?? "0").split(" ")[0]);
  if (held === 0) {
    await expect(page.getByTestId("improve")).toBeDisabled();
    await expect(page.getByTestId("improve")).toHaveAttribute("title", "Not enough commodities for the next level");
  } else await expect(page.getByTestId("improve")).toBeEnabled();
  const hand = page.getByTestId("hand");
  const count = async (resource: string) => Number(((await hand.locator(`[data-resource="${resource}"]`).getAttribute("aria-label")) ?? "0").split(" ")[0]);
  if ((await count("clay")) < 2) {
    await expect(page.getByTestId("wall")).toBeDisabled();
    await expect(page.getByTestId("wall")).toHaveAttribute("title", /^Needs /);
  } else await expect(page.getByTestId("wall")).toBeEnabled();
  await expect(page.getByTestId("knight-promote")).toBeDisabled();
  await expect(page.getByTestId("knight-promote")).toHaveAttribute("title", "You have no knights");
  const wool = await count("wool");
  const ore = await count("ore");
  const grain = await count("grain");
  const knight = page.getByTestId("knight");
  if (wool >= 1 && ore >= 1) {
    // Affordable: hiring is a board mode with the free vertices on Ada's roads as targets.
    await expect(knight).toBeEnabled();
    await knight.click();
    await expect(page.getByTestId("mode-hint")).toContainText("Choose a vertex on your roads for the knight");
    const spots = page.locator('[data-target="knight"]');
    await expect(spots.first()).toBeAttached({ timeout: 15_000 });
    await spots.first().click({ force: true });
    await expect(page.getByTestId("log")).toContainText("Ada hired a knight");
    await expect(page.locator('[data-testid="board"] [data-piece="knight"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="board"] [data-piece="knight"]')).toContainText("inactive");
    await expect(page.getByTestId("knights-p1-ada")).toContainText("1");
    await expect(page.getByTestId("defense-p1-ada")).toContainText("0");
    if (grain >= 1) {
      // A grain activates it: click the knight on the board (its menu opens there) and activate.
      const knights = page.locator('[data-target="knightAct"]');
      await expect(knights).toHaveCount(1, { timeout: 15_000 });
      await knights.first().click({ force: true });
      await expect(page.getByTestId("knight-menu")).toBeVisible();
      await expect(page.getByTestId("knight-move")).toBeDisabled();
      await page.getByTestId("knight-activate").click();
      await expect(page.getByTestId("log")).toContainText("Ada activated a knight");
      await expect(page.getByTestId("defense-p1-ada")).toContainText("1");
      // docs/rules.md §16.9: every seat's second setup placement is a city, so the fleet's strength is 3 against Ada's one active knight.
      await expect(page.getByTestId("fleet-odds")).toHaveText("3 vs 1");
    } else {
      // docs/rules.md §16.5: a fresh knight may be promoted at once, so the row is on exactly when wool and ore remain.
      const promotable = (await count("wool")) >= 1 && (await count("ore")) >= 1;
      if (promotable) await expect(page.getByTestId("knight-promote")).toBeEnabled();
      else await expect(page.getByTestId("knight-promote")).toBeDisabled();
    }
  } else {
    await expect(knight).toBeDisabled();
    await expect(knight).toHaveAttribute("title", "Needs wool + ore");
  }
  await page.getByTestId("end-turn").click();
  await acknowledgeHandoff(page);
  await expect(page.getByTestId("banner")).toHaveText("Roll the dice");
  await expect(page.getByTestId("player-row-p2-bo")).toHaveAttribute("aria-current", "true");

  expect(errors).toEqual([]);
});
