# Phase 17 — Readability and turn flow

A two-minute recording of a Crown & Castle game showed why a turn felt like a chore: the land was an eighth of the screen, the moments a turn hangs on happened at the edges (or not at all), the hand was a display while forms did the work, and the story of the turn was spread over eight places. This phase fixes those six things. No rule changed and the engine is untouched: everything here is how the client frames, tells and asks.

## 1. The board is the stage

* **Framing.** `cameraBounds` (`board3d/layout3d.ts`) frames the land alone: `landBounds.radius + CAMERA_LAND_MARGIN` (0.3, room for the harbours), the framed centre pushed `CAMERA_HUD_SHIFT` (0.35) toward the camera so the board sits between the banners and the hand. The land now fills about two thirds of the screen's height at the default view. It used to frame a ring of sea and the whole table as well. The bank, the piece piles and the fleet's track have not moved: they stand round the board at the edges of the frame or just past them, and the camera pulls back `CAMERA_PULL_BACK` (3.2) default distances to take in all of them. Card flights to the bank and the deck simply leave by that edge.
* **Clearings.** `board3d/clearings.ts` (pure): every settlement, city, knight and road clears the scenery that stands on its spot (`TOWN_CLEARING` 0.4 round a corner, three `ROAD_CLEARING` 0.2 spots along an edge). The seeded layout is unchanged; props inside a clearing are not drawn (`Props` takes `clear`). The sea's crests and gulls are never cleared.
* **Coloured ground.** `Plinth` (`Pieces.tsx`): a low disc in the owner's colour with a pale rim under every settlement and city (`SETTLEMENT_PLINTH` 0.3, `CITY_PLINTH` 0.37, `WALLED_PLINTH` 0.45), a little self-lit so it does not go dark in a mountain's shadow. Ownership reads from across the board whatever the model's own colours.
* **No seat is brown.** Tenné was the colour of every jetty, log pile and fence, so the sixth seat's pieces could not be told from the scenery. The seat id is still `brown` (the engine's, and the database's check constraint); what each seat is drawn as is in §7.

## 2. Big moments play in the middle

`hud/StageMoments.tsx` draws one moment at a time over the board, for exactly as long as its step in the animation queue (`--stage-ms`); `stageMoment` (`hud/story.ts`, pure) picks them. Nothing on the stage takes input.

| Event | What plays | Step (Normal) |
| --- | --- | --- |
| `diceRolled` | the dice at 84 px with the total and the roller's name (the event die too) | 900 ms |
| `fleetAttacked` | "The barbarians land": the fleet's strength slides in, the knights' strength with each player's share, then the verdict stamps and says who loses a city | 3200 ms |
| `defenderAwarded` | the victory emblem with the name and "+1 point", then the medal flies to its owner's banner | 1600 ms |
| `tradeAccepted` | "Trade made": both names with each side's cards crossing between them | 1400 ms |

Production is on the board: `Tiles` lights every tile of the rolled number (`RollGlow`, from the dice landing until the last card has left) and each card rises off its tile at hand size (`RISE_SIZE` 54 px), holds for a beat and flies to its owner (`flight-rise`; `produced` 800 ms, `commoditiesProduced` 650 ms). Commodities fly now too.

With animations off no step plays, so none of this shows; the narration line still does (§4).

## 3. The hand does hand actions

* **Discard.** `DiscardBar` (`components/dialogs.tsx`) replaces the stepper modal: the tray lights up (`data-picking="discard"`), a tap on a pile (`tray-<card>`) puts one of that card in the bar, a tap on a card in the bar puts it back, and `discard-confirm` enables at the exact count. Commodities are picked the same way.
* **Trade.** Both sides of an offer are rows of the five cards (`PickRow`, `trade-give-<r>` / `trade-get-<r>`): tap to add, the − on a chosen card to take one back. Tapping a pile in the tray still adds to the giving side. The counter-offer form uses the same rows.
* **Steal.** With one player to rob, `GameScreen` dispatches `STEAL` itself; the menu only appears when there is a choice. (The engine still has its `steal` phase; this is the client answering it.)
* **Robber marks.** While the robber is being moved every target tile carries a pill (`robber-mark-<hex>`, `robberMarks` in `hud/story.ts`): one pip per player with a building on it, in their colour, showing how many cards they hold, or "nobody".

`TrayPicking` (`hud/ResourceTray.tsx`) is now `{ purpose, chosen, onPick, commodities?, full? }` for both uses.

## 4. One narration line

`narrate` (`hud/story.ts`, pure) folds the event stream into one sentence beside the dice (`Narration`, `data-testid="narration"`), to the viewer as "you": "Bo rolled 10: you get 1 grain, Cy gets 2 ore", the fleet's step riding on the roll that moved it ("· barbarians 3 of 7"), and every build, trade, steal, card and attack, the bots' included. Events it has no sentence for fall back to the log's (`describeEvent`). A green or red edge marks a line that is good or bad news for the viewer.

It replaces the corner toasts for the roll, the robber, the pirate, islands, raids, the boot, the fleet's attack, the Defender, metropolises, progress cards and the war outcomes. One toast is left: an event card's effect, which the line only names. With animations off the line is told from the events each view arrives with.

## 5. Attention only when there is something to do

* The Cards badge counts `playableCards(legal)`: the cards a legal action can play right now, not the cards held.
* End turn pulses, and the status line reads "Nothing to build: end your turn", when `nothingToBuild(legal)`: the turn can end and nothing can be built, bought, played or moved. A trade is always on offer, so it does not count (the old rule, `onlyEndTurnLeft`, almost never fired for that reason).

## 6. The camera moves smoothly

The camera used to bump a state on `Board3D` every frame it moved, to keep the DOM overlay in step, so each frame of a drag, a zoom or the load-in swoop reconciled the whole scene. The moves now go through a small store (`createCameraStore`) that only `BoardOverlay` subscribes to (the accessible target buttons, the robber marks, the port chip and the caller's popover). `Projector` compares the camera numerically instead of building a string every frame. Zooming goes toward the cursor (`zoomToCursor`).

## 7. Second pass, from a clip of the result

A second recording of the new build brought this list.

* **Seat colours.** No seat is the colour of a hex any more: a yellow town vanished on the fields, a white one on the mountains. The ids are still the engine's; what is drawn is red, blue, a true orange (`#f27a12`, which stands off both the brick and the wheat), purple, then black and rose for the fifth and sixth seats (`PLAYER_FILL`, `PLAYER_COLOR_NAME`). The banners use the same values as the pieces.
* **The Roll button** is half again as large as the others, solid gold, with two dice on it (one red under Crown & Castle): `Round` with `size="hero"` in `ActionButtons`.
* **The improvement flip book** (`hud/ImprovementDock.tsx`, `improvementPages` in `hud/model.ts`) stands above the action buttons under Crown & Castle: one page per track with its level as pips and the commodity the next level costs against what is held. A page lights up when the engine lists the improvement as legal and one click builds it; any other click opens the full sheet. The on-table chart stays, but it lay at the frame's edge and took two steps.
* **Banner tracks.** With four seats or fewer the three improvement tracks leave the ribbon and stand as a block of their own down the banner's right side at three times the size (`data-tracks="wide"`); with five or six they stay in the ribbon.
* **The barbarians' track** is a lane of dark, deep water (it was a pale shoal that read as pool tiles), and its five pills are one threat card: the fleet's seven steps as pips, strength against active knights, and whether the realm would hold. The card stands on the open water left of the landing.
* **Graphics settings.**
  * Going from Medium to High in Settings threw a blown-up quarter of the shadows across the sea: three never resizes a light's shadow map once it exists, so the 2048 viewport was drawn into the 1024 map. The key light is keyed on the map size.
  * High's contact-shadow pass drew the whole scene a second time every frame. It now runs for `CONTACT_FRAMES` after anything on the board changes and then holds its picture (`GroundShadows`). Things in the air are on `AIRBORNE_LAYER`, which that pass does not see, so a gull leaves no blob behind.
  * Low capped the pixel ratio at 1, so on any display with scaling the canvas was upscaled and the board looked out of focus. The cap is 1.5.
* **Help tips** close when anything is pressed and when their element leaves the page (Roll becoming End turn, Skip going when the queue drains), and a click's focus no longer brings one back.
* **Pieces at play size** (`tools/models/`). On the board a piece is some 50 px tall and seen from about 50 degrees up, and the models were built to be looked at close: the cottage showed as a flat tile of roof, the castle went near black, the road was a ladder of nine nailed planks. The settlement is now a taller house under a steeper roof with short eaves, so its pale walls show (and it stands 0.48 tall, not 0.40); stone and plaster are pale and warm; the road is five broad boards; and the baked occlusion is softer (0.5, not 0.75).

## 8. Tests

* `test/story.test.ts`: the narration sentences, the stage moments, the playable-card count, the robber marks.
* `test/board3d.test.ts`: the framing (`docs/phase17.md §1`), the clearings.
* `test/hud.test.ts`: `nothingToBuild`, the flip book's pages (`improvementPages`).
* The Playwright specs discard through the tray; the visual baselines were regenerated for the new framing.

## 9. Third pass: less on screen, fairer barbarians

From Charles's notes after playing the second pass.

* **Gone:** the narration line above the hand (`Narration.tsx` is gone; `narrate` in `story.ts` stays, unused, with its tests) and the status line's "Nothing to build: end your turn" and "Build, trade, or end your turn". On your own turn with nothing pending the status line is hidden (`data-empty`); it still says who the game waits on, setup steps, prompts and the turn timer.
* **End turn** takes the Roll button's large gold slot once rolled and blinks instead of pulsing. `endTurnUrgency` (`hud/model.ts`) picks the blink: with a turn timer it starts when half the clock is gone and quickens at three quarters and nine tenths; without one it starts 20 s into the turn and quickens at 45 s and 90 s (`END_TURN_NUDGE_S`). When nothing is left to build it blinks slowly from the start.
* **Interface size** (Settings): 80 to 125 % for the HUD (`settings.uiScale`, applied as CSS `zoom` on `.hud-layer`; help tips render outside the layer so they still land under the pointer). The board is not scaled.
* **The flip book folds** to a slim tab with the three levels in their track colours (`▾` on the book, the tab to reopen; remembered on the device as `katan.hud.book`). The folded tab still glows when a level can be bought.
* **War** shows only when a siege can be declared or a palisade built or broken, or while one of those modes is in use.
* **The bank plank** under Crown & Castle stands in two columns of six (`bankLayout(bounds, 8, true)`): the resources on the inside, the commodities then the trade, politics and science decks on the outside, so the cards are larger and the three decks no longer overlap. The base game's single file is unchanged.
* **Progress colours.** Each track has one hue everywhere (`TRACK_FRAME` in `game/theme.ts`, matching `TRACK_COLOR`): trade purple, politics gold, science teal. The card frames, the deck backs on the table (`ProgressBack`, named), the flip book and the tie-break picker all use it, and the Cards panel groups the hand by track.
* **Larger pieces** (`board3d/pieceScale.ts`, `PLAY_SCALE`): cities (every kind, with their plinths) 1.2×, knights, the robber and the merchant 1.25×. The scale wraps whichever model is showing, so it carries over to rebuilt models; piles and thumbnails keep the fitted size. `TOWN_CLEARING` grew to 0.45 to clear scenery round the larger cities.
* **Barbarian ties** (docs/rules.md §16.6): when several players tie for the strongest defence, each in seat order picks the deck to draw from on a card picker (`DefenderDrawDialog`, prompt `defenderDraw`, action `CHOOSE_PROGRESS_TRACK`). It used to draw from their strongest track without asking. Bots pick their strongest track.
* **The barbarians' readout** is two small lines beside the open-sea end of their track, as on a printed board: active knights and barbarian strength, each a number in a dark disc (green rim when the realm would hold). The step pips, the verdict and the event-die line are gone (the steps are the dots on the track, the event die is in the dice widget); the details are in its tooltip.
* **Calm seas** (docs/rules.md §16.6): a grace period for the barbarians. In the first three rounds a fleet face moves the fleet only on a red 1–3 (`fleetFace`, event `fleetBecalmed`). On by default in the built-in Crown & Castle scenarios (`fleetGrace: 3`), a checkbox on the create-game forms, and the threat card says until which round. Games already in progress are unaffected (their rules have no `fleetGrace`).

The built-in Banner & Blade game now opens with calm seas, so `banner-property.test.ts`'s check that a redacted view lists the same legal actions as the server walks its old game (`fleetGrace: 0`). On the new path the same seed reaches a Master Merchant and a Spy aimed at another player's hidden hand: `viewToState` rebuilds hidden hands as empty and cannot know hidden progress cards, so those lists differ client-side. That was already so; the online client uses the server's legal list when it has one (`SupabaseDriver`), and the local list only as a fallback.

`bots.test.ts`'s "hard beats medium over 40 games of crownStandard" is pinned the same way. It passed on those 40 seeds only by luck: over 120 games hard loses to medium under Crown & Castle both without calm seas and with them (about 52 to 68 either way), so the hard bot's Crown play needs its own look. The bots now count calm seas in their fleet risk (`fleetRisk`).
