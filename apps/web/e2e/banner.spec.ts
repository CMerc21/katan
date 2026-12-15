import { expect, test } from "@playwright/test";

/**
 * Banner & Blade (docs/phase16.md §6): the create-game dials. A Crown &
 * Castle hotseat game is set to 20 points and Cutthroat war on the start
 * form, and the Rules panel in the game says so. Sieges themselves are
 * covered by the engine, bot and event-queue suites; playing to one through
 * the UI would take a whole game.
 */

test.use({ reducedMotion: "reduce" });

test("the points slider and the war toggle on the hotseat form reach the game", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    window.localStorage.setItem("katan.settings", JSON.stringify({ animation: "off", sound: false, quality: "low", followTurns: false }));
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("lobby-play").click();

  // A plain board: the slider is there, the war toggle is not.
  await expect(page.getByTestId("setup-points")).toBeVisible();
  await expect(page.getByTestId("setup-points-value")).toHaveText("10");
  await expect(page.getByTestId("setup-war-cutthroat")).toHaveCount(0);

  // Crown & Castle: its own 13 points, war off until chosen.
  await page.getByTestId("scenario-crownStandard").click();
  await expect(page.getByTestId("setup-points-value")).toHaveText("13");
  await expect(page.getByTestId("setup-war-off")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("setup-points").fill("20");
  await expect(page.getByTestId("setup-points-value")).toHaveText("20");
  await page.getByTestId("setup-war-cutthroat").click();
  await expect(page.getByTestId("setup-war-blurb")).toContainText("Cities can be captured");

  await page.getByTestId("count-3").click();
  await page.getByTestId("start").click();
  await expect(page).toHaveURL(/\/play$/);
  await page.getByTestId("handoff-ready").click();

  await page.getByTestId("rail-info").click();
  const panel = page.getByTestId("panel-info");
  await expect(panel).toContainText("Banner & Blade (cutthroat)");
  await expect(panel).toContainText("20 points to win");
  await expect(page.getByTestId("info-war")).toContainText("Cutthroat war");
  expect(errors).toEqual([]);
});
