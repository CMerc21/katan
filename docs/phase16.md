# Phase 16 — Banner & Blade (war module)

Companion to `CLAUDE.md`, `docs/rules.md` §18 (the rules), `docs/phase11.md` (Crown & Castle, which this builds on unchanged) and `docs/modules.md` (hooks). A player-versus-player layer for Crown & Castle: knights march on other players' roads, besiege their settlements and cities in dice battles, and palisades hold them off. Land only; combat on the water is a later phase.

## 1. What was decided (with the user, 2026-12-15)

- Capture **and** raze both exist. Two modes, chosen when the game is created: **calm** and **cutthroat**.
- A fourth knight level, the Champion (two pieces; politics level 4).
- Battles are dice against dice, attacker up to three and defender up to two, highest against highest, ties to the defender.
- Only knights next to the target count, on either side. Knights may walk other players' roads that join theirs.
- Palisades on roads stop other players' knights; attackers spend a knight action to tear one down.
- Nobody can be wiped out (a floor), a metropolis is immune.
- Winning a siege, or holding one off, is a victory point at once (battle honour). Inactive knights do not defend.
- War cards in the politics deck: Mercenaries ×2, Ceasefire, Sappers, Ransom.
- Points to win is a slider on the create-game form (3 to 30), next to the war mode.

Settled while building (flagged to the user; each can be changed):

| Point | Built as | Why |
|---|---|---|
| Who takes the losses | Automatic: Mercenaries first, then the attacker's strongest named knight; the defender's strongest adjacent knight, then the wall, then the building | No prompt per lost die, so a siege is a handful of clicks and plays the same against bots |
| Ransom's price | The razer takes 2 **random** cards | The same mechanism as a robber steal; no hidden-information picker |
| City capture in cutthroat | Automatic: city piece, else settlement piece, else sacked | Only a fallen settlement asks capture or raze |
| The built-in scenario | `bannerStandard` plays **cutthroat** | The form's toggle makes any Crown & Castle scenario calm, cutthroat or peaceful |
| The defender's honour | Only if the attack lost at least 1 strength | Stops a free point from a declare-and-retreat between friends |

## 2. Data

- `Scenario.modules.banner?: "calm" | "cutthroat"`; `validateScenario` refuses it without `crown` (`SCENARIO_MODULES`). `ScenarioRules.banner` is present only when it is on.
- `GameState.banner?: { honours, palisades, ceasefire, razed, sieges }`, absent (not null) when the module is off, so every other game's state is byte for byte what it was.
- `KnightLevel` is `1 | 2 | 3 | 4`; level 4 is only reachable with the module on (`maxKnightLevel`, `politicsNeeded`).
- Constants in `modules/types.ts`: `MAX_PALISADES` 3, `PALISADE_BREAK_STRENGTH` 2, `MERCENARY_STRENGTH` 2, `WALL_DEFENCE` 2, `SIEGE_SPOILS` 2, `RANSOM_PRICE` 2, `BANNER_FLOOR` { calm 2, cutthroat 1 }, `WAR_DECK`.
- Actions: `BUILD_PALISADE { edge }`, `BREAK_PALISADE { edge, knights }`, `SIEGE { target, knights, card? }`, `SIEGE_PRESS`, `SIEGE_RETREAT`, `SIEGE_SPOILS { choice }`. Prompts: `siege` (the attacker, after each round) and `siegeSpoils` (a fallen settlement).
- Errors: `WAR_NOT_OPEN`, `PALISADE_LIMIT`, `NO_PALISADE`, `EDGE_HAS_PALISADE`, `NOT_YOUR_ROAD`, `TOO_WEAK`, `SIEGE_IMMUNE`.
- Events: `palisadeBuilt`, `palisadeBroken`, `siegeDeclared`, `siegeRound` (dice, losses and what is left), `knightDemoted`, `wallDestroyed`, `siegeEnded`, `buildingCaptured`, `buildingRazed`, `citySacked`, `honourAwarded`, `ceasefireDeclared`, `settlementRansomed`. `knightRemoved.reason` gains `"siege"`; `knightPromoted` gains `free` (the Smith paid), which also fixed the client charging nothing for a paid promotion right after a Smith.

## 3. Engine (`packages/engine/src/modules/banner/`)

Registered after `crown` in the hook list; the core tests no flag.

- `common.ts` — `bannerState`, `requireMode`, `honoursOf`, the palisade cost.
- `palisades.ts` — build, break (every set of ready knights at the ends reaching strength 2 is a legal action), `prunePalisades` (an `afterAction` sweep: a palisade whose road is gone returns to supply).
- `siege.ts` — `siegeBar` (why a building cannot be besieged), `siegeKnights`, `defendingKnights`, `defenceStrength`, `siegeTargets`, `siegeStrengths`, the round (`fightRound`), losses, `resolveFall` / `resolveStand`, honours.
- `cards.ts` — the war cards, added to the politics deck with its own named shuffle; Mercenaries and the wall half of the Sappers ride on `SIEGE { card }`, the rest are ordinary `PLAY_PROGRESS` effects.
- Crown & Castle changes are additions behind the mode: `marchEdges` / `marchVertices` in `crown/knights.ts` widen a knight's reach to every player's roads and ships while war is open (minus other players' palisades), and `registerProgressCard` in `crown/progressCards.ts` lets a module add cards to the table.
- `victoryPoints` hook: one point per honour. `onTurnStart` ends the current player's ceasefire; `onTurnEnd` forgets their razed sites.

Tests (`packages/engine/test/banner-*.test.ts`, every `it` names its §18 clause): war opening in both modes, Champions and the Smith, marching and its limits, palisades (build, break, pruning, limits), sieges (strengths, each loss rule, walls, floors, immunity, every way a building falls, honours and the guard), each war card, and `banner-property.test.ts`: 50 calm and 50 cutthroat random games with the Crown invariants extended (`crown-invariants.ts`: war cards, level 4, honours in the VP recount, palisade counts, nobody below the floor), every listed action accepted, and the redacted view's legal list equal to the authoritative one.

## 4. Bots (`packages/bots/src/banner.ts`)

`siegeOdds(attack, defence)` is the exact chance of wearing the defence down when fighting to the end. Medium and hard bots besiege when the odds and the prize justify the knights, press on or retreat by the same number, march towards weakly held buildings, raise palisades on the roads that lead to their own, tear down ones in their way and play the war cards; easy bots do some of it at random. Over 30 mixed games per mode the bots average a little over one siege a game, which is on the quiet side; aggression is one constant to tune after playtests.

## 5. Client view

`apps/web/src/game/eventQueue.ts` applies all thirteen events to the rendered view (everything in the module is public), with a duration each. `test/eventQueue.test.ts` walks calm and cutthroat games and checks the view against `redact(state)` after every event.

## 6. Create-game dials

`apps/web/src/game/setup.ts` (pure, `test/setup.test.ts`) and `components/GameSetupFields.tsx`, on the hotseat form and the create-lobby form:

- **Points to win**: a slider from 3 to 30 that starts on the chosen board's or scenario's own target, with a "back to N" link once moved.
- **War between players**: No war / Calm / Cutthroat, shown when the chosen scenario plays Crown & Castle.

Dials left alone send exactly what was sent before. Moved, the game is made from an inline scenario (a plain board becomes a scenario with no modules), named with what changed, for example "Crown & Castle — Standard · 20 points · Cutthroat war", so the lobby and the Rules panel show it. No schema or Edge Function change: `create-lobby` already validates inline scenarios. The board editor's Scenario section gained the same war choice under Crown & Castle.

## 7. HUD and diorama

- **War** button in the module strip (your turn, action phase) opens the war sheet (`components/banner/WarSheet.tsx`), a panel on the right edge that leaves the board usable: **Lay siege** (pick the building on the board or in the list, choose which ready knights commit and whether Mercenaries or Sappers ride along, see attack against defence with its parts and the chance of winning, confirm), **Raise a palisade** and **Knock one down** (edge target modes). The cost card has a Palisade row too.
- **Siege panel** (`components/banner/SiegePanel.tsx`), shown to every seat while a siege is on screen: both strengths as bars, the last round's dice paired highest against highest with the losers struck out, the result line; the attacker gets Press on / Lift the siege with the odds. It is fed by `game/battle.ts`, a small record folded from the event stream (`test/battle.test.ts`), so it follows the animation, and falls back to the prompt after a reload. A fallen settlement asks Capture it / Raze it.
- **Board** (`board3d/Banner3d.tsx`): palisades across roads with the owner's colour on the tips and pennant, the rubble of a razed settlement while a Ransom could still bring it back, a ring round the building under siege in the attacker's colour. A Champion is the mighty knight gilded, a little taller, with a banner on its back.
- Targeting modes `siege`, `palisade`, `breakPalisade`, and `progress:sappers` / `progress:ransom` (`board3d/Interaction.tsx`), each with overlay buttons and labels like the rest.
- Knight menu and cost card know level 4; the progress sheet explains when each war card can be played; player banner tooltips list battle honours and a ceasefire; toasts for captures, razings, sacks, honours, ceasefires, ransoms and broken palisades; the Rules panel has a War section for the mode in play; sounds reuse the existing cues.

## 8. Not done, on purpose

- **The phase 15 models.** `knight_4.glb` and `palisade.glb` exist on the phase 15 branch. This branch draws both procedurally. `Crown3d.tsx` checks `"knight_4" in PIECES`, so once that branch is merged the Champion's own model takes over by itself (after `knightModel` maps level 4 to it, which that branch does); the palisade needs `PalisadeFigure` pointed at the GLB (it stands across the road: width on the model's X, the road along Z).
- **Water combat.** Tides and Crown & Castle already combine; ships fighting ships, and knights carried by ship, are the follow-up.
- **A browser test of a whole siege.** Reaching one through the UI takes most of a game. `e2e/banner.spec.ts` covers the dials reaching the game; the siege flow was driven by hand in the browser (war sheet, odds, dice, capture, repelled) from a constructed position.
- **Balance.** To watch in playtests: whether defenders win too often with ties and a wall, whether Champions arrive too late to matter, the price of a palisade, and how often bots go to war.

## Playtest changes (2026-12-15)

From Charles's first test game:

- **Rolled by hand.** `SIEGE` only declares; every round, the first included, is a `SIEGE_PRESS` the attacker clicks ("Roll the dice", then "Roll again"). The dice tumble in `SiegePanel` for `TUMBLE_MS` before they land, and the queue holds a `siegeRound` for 2.4 s so the result can be read. The defender's dice fall with the attacker's click; the defender does not click.
- **Duels (rules §18.11).** While war is open `KNIGHT_DISPLACE` may target a knight of the same level: one die each, a tie to the defender (`knightDuel` event). The client asks first (`DuelPanel`, "Roll the dice") and shows the two dice the same way.
- **Board-first knights and walls.** At rest in the action phase a legal `BUILD_KNIGHT` spot and a city that can take a wall are board targets (`computeTargets`). A corner that could take a settlement or a knight opens `BuildMenu` to ask which. Palisades stay on the cost card and the war sheet (every own road would light up otherwise).
- **Barbarians.** The rule was already right (a defence equal to the strength holds; test added). What misleads is that inactive knights count for nothing, so the fleet pills now say how much is inactive and whether the realm would hold, and `fleetAttacked` carries `idle` for the toast and the log.
