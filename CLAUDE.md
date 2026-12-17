# CLAUDE.md — Katan

Online multiplayer hex settlement-building game for 3–4 friends. Read `docs/rules.md` before touching anything in `packages/engine`. It is the source of truth for game rules.

## Naming and IP

The name is chosen. Do not use the artwork, card text, or trademarks of any commercial board game anywhere in code, assets, copy, or comments. Terrain, resources, and pieces use the names in `docs/rules.md`. All art is original SVG generated in this repo.

## Stack

* Monorepo: pnpm workspaces + TypeScript strict mode everywhere.
* `packages/engine` — pure rules engine. No React, DOM, Supabase, network, Date, Math.random, or filesystem imports. Seeded RNG only.
* `apps/web` — Next.js (App Router), React, Tailwind. Board rendered as SVG. Deployed to Vercel.
* `supabase/` — Postgres schema + migrations, Edge Functions (Deno), Realtime channels. Auth via Supabase magic links.
* Tests: Vitest. Engine must stay at high coverage; every rule in `docs/rules.md` §5–§11 has at least one test that references its section number in the test name.

## Architecture rules

1. Server is authoritative. Clients send `Action`s to an Edge Function. The function loads state, calls `engine.applyAction`, persists the new state and appends to the action log, and Realtime broadcasts the redacted state to each player. Clients may run the engine locally for instant validation/UI hints only — never as the source of truth.
2. State is a JSON blob in `games.state` (jsonb). Do not normalize board state into relational tables; the action log (`game_actions`) is the audit trail and replay source.
3. Hidden info stays hidden. Anything sent to a client goes through `engine.redact(state, playerId)`. Row Level Security must prevent a player from selecting another player's hand.
4. Randomness is seeded. `games.seed` + action log = full replay. Dice, deck order, and steal targets are derived from the seed and action index, never `Math.random`.
5. Optimistic UI is fine; reconciliation is mandatory. On any Realtime update, the client replaces local state with the server's.

## Build phases

Work one phase per session. Do not start the next phase's files early. Stop when the phase's "done" criteria are met and summarize what changed.

### Phase 1 — Engine foundation (done)

* Hex/vertex/edge geometry with canonical IDs and adjacency helpers (§3).
* Fixed beginner board + seeded random board generator honoring the 6/8 rule.
* `createGame`, setup phase (§4), `legalActions`, `applyAction` scaffold with `RuleError`s.
* Done when: a full setup round for 4 players can be simulated in a test and starting resources are correct.

### Phase 2 — Full rules (done)

* Production incl. bank shortage (§6.2), building and all placement rules (§5), rolling 7 / discard / robber (§7), dev cards (§8), trading (§9), Longest Road and Largest Army (§2.7, §10), win check (§11), `redact`.
* Data shapes and the action catalog are pinned in `docs/phase2.md`.
* Done when: a scripted full game reaches a win in tests, and a property-based test plays 200 random legal-action games to completion with no invariant violations (piece counts, bank totals, VP math).

### Phase 3 — Board UI, hotseat (done)

* SVG board component, click targets for vertices/edges/hexes, hand/resource panel, turn controls, trade dialog, discard dialog.
* Hotseat mode: all players on one screen, driven directly by the engine. No network.
* UI shapes, driver interface, and screens are pinned in `docs/phase3.md`.
* Done when: a full hotseat game is playable in the browser.

### Phase 4 — Supabase multiplayer (built; verified against local Postgres, not yet against a Supabase stack)

* Schema + RLS + migrations, `apply-action` Edge Function, Realtime subscription in the client, replace hotseat driver with the network driver behind the same interface.
* Details and deviations in `docs/phase4.md`. Server logic lives in `packages/server` and is bundled into the Edge Functions by `pnpm build:functions`.
* Done when: two browser sessions in different accounts can play a full game. (Blocked in the dev container: no Docker, so no `supabase start`; the Playwright online spec is written and skips without a stack.)

### Phase 5 — Lobby, resilience, bots (built; same verification caveat as Phase 4)

* Create game, 6-character join code, ready-up, seat order, reconnect/resume, "waiting on X to discard" states, basic error toasts, AI bots (`packages/bots`), hand-a-seat-to-a-bot and host escape hatches. Details in `docs/phase5.md`.

### Phase 6 — Deploy

* Vercel + Supabase project, env vars documented in `.env.example`, `README.md` with the "how to play with friends" instructions.

### Phase 7 — Feel and pacing (done)

* Engine event stream (`applyActionWithEvents`, `describeEvent`, `redactEvents`; `state.log` is derived), events in `game_views` and `game_events`, client animation queue with skip and speed settings, bot thinking pauses, `packages/avatars`, generated bot names, medieval re-skin, optional synthesised sound. Details in `docs/phase7.md`, palette in `docs/art-direction.md`.

### Phase 7.5 — 3D diorama board (done)

* react-three-fiber board in `apps/web/src/board3d` (tiles, seeded props, figurines, camera rig, raycast interaction layer with accessible overlay buttons, in-scene dice and robber animations, quality presets with a frame watchdog); the SVG board moved to `board2d` for thumbnails. Details in `docs/phase7-5.md`.

### Phase 8 — Generalized boards and the editor (done)

* `BoardDefinition` + `isBoardDefinition`, `geometryFor`/`boardGeometry` for any hex set, scaled pools, `validateBoard`, built-in frames (Beginner, Random, Large, Long strip, Ring), 3–6 players with the special build phase (`docs/rules.md` §13), `boards` table + `save-board`/`delete-board`/`fork-board`, `/boards`, the editor at `/boards/editor/[id?]`, the shared `BoardPicker` in the hotseat and create-lobby forms. Details in `docs/phase8.md`.

### Phase 9 — Tides (sea module) (done)

* `Scenario` + `validateScenario`, built-in scenarios (Across the Strait, Archipelago, Gold Coast), ships (`BUILD_SHIP`/`MOVE_SHIP`), the pirate (`MOVE_ROBBER { target }`), gold fields (`chooseGold` phase, `CHOOSE_GOLD`), islands and the island bonus, longest route, setup restriction (`docs/rules.md` §14), `scenarios` table + `save-scenario`/`delete-scenario`/`fork-scenario`, scenario picker, editor Scenario section, 3D ships/pirate/gold. Details in `docs/phase9.md`.

### Phase 10 — Wayfarers (variants module) (done)

* Seven independent variants under `scenario.variants` (`docs/rules.md` §15): event deck, fishing (lake, fishing grounds, fish, the old boot), rivers (bridges, Bridge Builder, Poor Settler), harbormaster, raiders (castles, guards, raids), caravans (oases, spice, tracks), wagons (goods, deliveries). Engine modules in `packages/engine/src/modules/wayfarers/`, plugged in through the hook list (`docs/modules.md`). Board definitions gained `edges` (rivers, fishing grounds), the `lake` terrain and `extras.oasis`; the editor has tools for each and a variant toggle list. Built-ins: The Great Lake, River Country, Coastal Watch, Salt Road. Details in `docs/phase10.md`.

### Phase 11 — Crown & Castle (cities module) (done)

* `scenario.modules.crown` (`docs/rules.md` §16): commodities, the event die, improvement tracks, progress cards, knights as board pieces, the barbarian fleet, walls and metropolises, 13 VP, the second setup placement is a city (§16.9). Engine in `packages/engine/src/modules/crown/`; no development cards in this module. Built-in: Crown & Castle — Standard. Details in `docs/phase11.md`.

### Phase 12 — HUD rework (done)

* Presentation, plus three small rules that the HUD exposes: counter-offers (`COUNTER_TRADE` / `ACCEPT_COUNTER`, `docs/rules.md` §9.1), taking the last paid build back (`UNDO_BUILD`, §5.6) and razing a sacked city with no settlement piece left (§16.6). One full-bleed diorama with a single `HudLayer` over it (`apps/web/src/hud/`): player banners across the top, an icon-only resource tray, a left rail of square icon buttons with slide-in side panels (chat, emote, log, stats, rules, settings, leave), the parchment build-cost card, round Trade / End turn / Cards buttons, dark event toasts and help tips fed by `hudCopy.ts`. On-table props in `apps/web/src/board/props/` (bank decks, piece piles, the barbarian track). The old sidebar and bottom bar are gone (tag `hud-legacy`). Details in `docs/phase12.md`.

### Phase 13 — Home lobby, wardrobe, friends and invites (built; Realtime delivery not yet verified against a Supabase stack)

* `/` is a lobby scene (`apps/web/src/lobby/`): your full-body character (`renderFigure` in `packages/avatars`) on a painted SVG road, party slots either side, profile badge, rails, Solo / Online and Play (the hotseat and create/join forms moved into the Play sheet). A wardrobe that equips instantly and follows you into seats; `profiles` (with a unique `username`), `friendships`, `game_invites` with RLS and nine Edge Functions; a Friends sidebar (find players by `@username`, Online, Offline, Pending requests, Invite to your party); corner invite toasts with Accept / Decline mounted app-wide by `SocialProvider`. No engine change. Details in `docs/phase13.md`.

### Phase 14 — Discovery and the editor overhaul (done)

* Face-down tiles (`docs/rules.md` §17): `HexExtras.discover` ("tile" or "pool"), `BoardDefinition.discovery` (the pool), `Board.hidden`, `GameState.discovery` (absent on other boards), `modules/discovery.ts` (reveal on any settlement, road or ship touching a corner; the builder takes the resource, gold their choice), the new `afterAction` hook and `buildsUndoable` flag, redaction of what is under a face-down tile, `tileDiscovered` events, face-down backs and the flip on the diorama, the Face-down tool and pool in the editor. Placed number tokens now stay put under Shuffle and Balanced. Later: several starting islands, harbour count and islands, face-down bags with must-draw terrains and numbers per island, a Main menu button in the editor, and a turn timer for hotseat and online games (`docs/rules.md` §13.3, §14.6, §17.4, §19; `docs/phase14.md` §3). Editor fixes and quality of life from an audit (half-hex grid, lost selection, drags from cell centres, save remounting the editor, unsaved-work guards, typed numbers, public flag and table ids on save, collapsible sidebar with a Game setup section, empty-board hint). Details in `docs/phase14.md`.

### Phase 15 — Feel and atmosphere (in progress)

* Make the board feel alive: open water ringed round every coast, denser and larger scenery, slimmer roads, warmer key light, cloud shadows and tree sway (`apps/web/src/board3d/ambient.ts`). Every model is built in Blender from scripts in `tools/models/` (`kit.py` helpers, `build.sh [pieces|props|all]` writes `apps/web/public/models/`; run with `pip install bpy` on Python 3.13 and `BPY_PYTHON=<that python>`). They export named materials that `loadPiece` reads as parts (`player*` takes the owner's colour, `player_dark*` the same at half shade, `glow*` is unlit, `neutral*` takes the caller's `neutral`). The look is For the King's: flat colours on crisp facets with the detail modelled, not painted. `KATAN_STYLE` picks the build (`facet`, the default and the committed set: flat-shaded, no exported normals, a 512 px detail map of soft ambient occlusion and a part-to-part shift of shade; `clean`: the same shaded smooth; `painted`: procedural surface patterns and a normal map from `surface.py`). Each material's flat colour stays as its base colour factor and the game multiplies the detail map over whichever colour a part takes (`DETAIL_GAIN` in `loadPiece.ts`).
* Three designs of every player piece (`docs/phase15.md` §8): the settlement, the city (plain, walled, metropolis, walled metropolis), knights 1 to 4, the road, the ship and the barbarian ship are miniatures on round bases in the owner's colour, each in designs `a`, `b` and `c` that differ in shape (`<name>_<design>.glb`). `mini.py` is the miniature kit; one script per kind takes the design as its last argument (`settlement.py`, `city.py`, `knights.py`, `road.py`, `ship.py`, `barbarian_ship.py`). The knights' design `a` is the original Meshy figures from `docs/art/models/`, coloured shell by shell by `meshy.py` (those three exports are build inputs). The player picks a design per kind under Settings → Pieces (`settings.pieces`; `board3d/pieceDesigns.ts` holds the kinds, labels and defaults; `pieceConfig(name, design)` scales each design from the kind's size in `PIECES`). The robber and merchant (`figure.py`), the pirate (`shipkit.py`), the harbour sign and the palisade have one design. `track.py` builds the barbarian track: three sea tiles with rocks, a wreck and a totem, a buoy and a beacon tower.
* Scenery: `tools/models/props.py` writes `public/models/props/<kind>.glb` (27 kinds, among them the `stook`, `haystack` and `hayBale` that vary the fields), and `board3d/propModels.ts` bakes each one into the instanced prop pipeline, with the procedural geometry as a fallback. The crest and sluice stay procedural. There are no windmills, kilns or gulls any more (`docs/phase15.md` §7). Details in `docs/props.md` §7.
* Light and atmosphere (`docs/phase15.md`): a low warm sun with cool shadows and the table in a pool of lamplight; travelling wind gusts, a GPU sea with a few glints, and `board3d/Atmosphere.tsx` (smoke from about a third of the towns, the V of birds, three butterflies, a leaping fish, motes; thinned out in §7 because Medium and High ran slowly); a load-in camera swoop with the light coming up; and a synthesised sea, wind and birdsong bed in `game/ambience.ts`.
* Scenes (`docs/phase15.md` §5): the player chooses where the board stands under Settings → Scene (`settings.scene`): the lamplit table, the open sea, or the mountain bay (the default). `board3d/scene.ts` holds one record per scene (light, fog, sky, camera limits); `board3d/Scenery.tsx` draws the sky dome, the ocean, the bay's shore and range (which sinks on the camera's side) and the rafts the table's props stand on; `board3d/sceneryGeo.ts` is the pure geometry behind them. `GameScreen` passes the on-table props to `Board3D` as `tableProps` so they can be lifted onto the rafts.

### Phase 16 — Banner & Blade (war module) (done; land only)

* `scenario.modules.banner` (`"calm"` or `"cutthroat"`, only with `crown`; `docs/rules.md` §18): Champions (knight level 4), marching on other players' roads once war is open, palisades, sieges fought in dice rounds the attacker rolls by hand, the first included (`SIEGE`, `SIEGE_PRESS`, `SIEGE_RETREAT`, `SIEGE_SPOILS`), duels between knights of the same level (§18.11, through `KNIGHT_DISPLACE`), capture / raze / sack, battle honours (1 VP), five war cards in the politics deck. Engine in `packages/engine/src/modules/banner/`; `GameState.banner` is absent when off. Built-in: Crown & Castle — Banner & Blade. The create-game forms have a points-to-win slider (3–30) and the war mode. Details in `docs/phase16.md`. Water combat is a later phase.

### Phase 17 — Readability and turn flow (done)

* Presentation only, from a recorded game that showed why turns felt like a chore; no engine change. The default camera frames the land alone (the bank, piles and fleet track stand at the frame's edges; pull back to see them), pieces clear the scenery under them (`board3d/clearings.ts`) and stand on a disc of their owner's colour (`Plinth`), and no seat is drawn in a colour the scenery uses (the ids are unchanged; see the second pass below). The roll, the barbarians' attack, the Defender and an accepted trade play in the middle of the screen (`hud/StageMoments.tsx`); a roll lights its tiles and the cards rise off them at hand size. Discards and offers are built by tapping cards in the tray (`DiscardBar`, `PickRow`), a steal with one target needs no menu, robber targets show whose buildings they hit. One narration line beside the dice tells every event, the bots' included (`hud/story.ts`, which also holds `stageMoment`, `robberMarks`, `playableCards` and `nothingToBuild`), in place of the corner toasts. The Cards badge counts playable cards only and End turn pulses when nothing can be built. Camera moves no longer re-render `Board3D` (only `BoardOverlay` subscribes to them). A second pass (§7) changed what the seats are drawn as (red, blue, orange, purple, black, rose; the ids are unchanged), made the Roll button a large gold one with dice, added the improvement flip book above the action buttons (`hud/ImprovementDock.tsx`) and larger tracks on the banners, folded the barbarians' pills into one threat card, fixed the High and Low graphics presets, and rebuilt the pieces to read at play size (taller house, pale stone, broad-board roads, softer baked shading). A third pass (§9) took the narration line and the "nothing to build" text away, made End turn large and blinking faster as the turn wears on (`endTurnUrgency`), added an interface-size setting (`settings.uiScale`), a fold for the flip book, War only when war is possible, a two-column bank plank with the progress decks in their track colours (`TRACK_FRAME`, `ProgressBack`), larger cities, knights, robber and merchant (`board3d/pieceScale.ts`), and two rules: tied defenders choose their progress deck (`CHOOSE_PROGRESS_TRACK`) and calm seas, the barbarians' opening grace period (`Scenario.fleetGrace`, docs/rules.md §16.6). Details in `docs/phase17.md`.

## Conventions

* Commit per meaningful step with a message in the form `phaseN: <what>`.
* Before writing a new engine feature, write the failing test first.
* Prefer small pure functions over classes. No `any`. Exhaustive `switch` on action types with a `never` default.
* Do not add dependencies to `packages/engine` without asking.
* When a rule is ambiguous, ask rather than guess — then update `docs/rules.md` with the decision.
* Keep this file current: if you change the stack or phase plan, edit it here.
* Migrations use timestamp prefixes: create them with `supabase migration new <name>`, never a hand-written sequential number. The remote migration history is timestamped, so a new file must sort after the last applied entry or `supabase db push` fails.

## Packages

* `packages/engine` — rules (pure). `packages/bots` — AI policies over redacted views (pure) and seeded bot names. `packages/avatars` — seeded SVG portraits (pure). `packages/server` — game, lobby and social (profiles, friends, invites) transactions over a `postgres` client, shared by the Edge Functions and the Node tests. `apps/web` — Next.js client. `supabase/` — migrations, config, Edge Functions (thin Deno handlers importing `_shared/katan.bundle.js`).

## Engine layout (packages/engine/src)

* `rng.ts` — seeded RNG (`rng(seed, index)`); the only source of randomness.
* `geometry.ts` — axial hex coords, canonical vertex/edge IDs, precomputed adjacency (`GEOMETRY`), pixel helpers for SVG.
* `board.ts` — terrain/resource tables, beginner board, seeded random board, ports.
* `types.ts` — `GameState`, `Phase`, `Action` catalog, player/bank shapes.
* `errors.ts` — `RuleError` with a stable `code`.
* `events.ts` — `GameEvent` union, `describeEvent` (public log sentences), `redactEvents`.
* `state.ts` — pure helpers: hands, costs, occupancy lookups, ports, victory points, `cloneJson`.
* `specialCards.ts` — Longest Road and Largest Army.
* `legal.ts` — placement queries and `legalActions`.
* `actions.ts` — `applyActionWithEvents` / `applyAction` (the authoritative transition) and `replay`.
* `game.ts` — `createGame`.
* `redact.ts` — `redact(state, playerId)`, the only thing a client should ever receive.
* `definition.ts` — `BoardDefinition` and its guard. `pools.ts` — terrain/token/harbour pools scaled to any land count. `validation.ts` — `validateBoard` (error/warning codes). `generation.ts` — `resolveBoard` (definition + seed → `Board`). `frames.ts` — built-in boards.
* `scenario.ts` — `Scenario`, `ScenarioRules`, `isScenario`, `validateScenario`, `scenarioSummary`. `scenarios.ts` — the built-in scenarios (Tides, Wayfarers, Crown & Castle).
* `guards.ts` — phase/turn/payment guards shared by the core and the modules. `turnHelpers.ts` — gold, discards, random steals, city upgrades, Road Building, shared the same way.
* `modules/` — the hook list (`hooks.ts`: `ModuleHooks`, `registerModule`, `activeModules`), prompts (`prompt.ts`), module state shapes and card lists (`types.ts`), `wayfarers/<variant>.ts` (one file per Phase 10 variant), `crown/` (Phase 11), `banner/` (Phase 16: `palisades.ts`, `siege.ts`, `cards.ts`; it registers its war cards with `crown/progressCards.ts`) and `discovery.ts` (Phase 14, face-down tiles; switched on by the board, not the scenario). The core never tests a scenario flag; see `docs/modules.md`.

`pnpm lint` enforces engine purity (no host/framework imports, no `Date`, no `Math.random`) via `eslint.config.js`.

## Web layout (apps/web)

* `app/` — `/` (the home lobby, `src/lobby/HomeLobby`), `/boards/editor/[[...id]]` is rendered by `app/boards/editor/layout.tsx` (so a save that moves the URL to the new id does not remount the editor), `/hotseat`, `/play` (hotseat game), `/login`, `/join/[code]`, `/lobby/[code]`, `/play/[gameId]` (online game), `/boards` (board list), `/boards/editor/[[...id]]` (board editor). All client components.
* `src/lobby/` — the home lobby (docs/phase13.md): `HomeLobby` (layout, panels), `LobbyScene` (seeded SVG backdrop), `Figure`, `WardrobePanel` + `wardrobe.ts` (pure, unit tested) + `useWardrobe` (localStorage and the profile), `FriendsPanel` + `PlayerSearch` (username search and editor), `PlaySheet` (hotseat / online forms), `useParty` (your open lobby and games), `icons`. Styles in `src/styles/lobby.css` (`lb-*`).
* `src/social/` — friends and invites: `model.ts` (pure: rows, online window, grouping, invitable states, the toast reducer; unit tested), `SocialProvider` (in the root layout: heartbeat, Realtime, actions, `useSocial()`), `InviteToasts`.
* `src/driver/` — `GameDriver` interface (`types.ts`), `HotseatDriver` (in-memory, device handoff, optional bot seats) and `SupabaseDriver` (server views over Realtime, actions via Edge Functions, chat over `game_chat` + `send-chat`). Components never import `applyAction`; they only talk to a driver and its optional capabilities.
* `src/lib/supabase.ts` — browser client, magic-link helpers, Edge Function envelope.
* `src/game/store.ts` — in-memory holder for the live driver; a reload loses it and `/play` redirects to `/`.
* `src/hooks/useGame.ts` — the one hook: `{ view, legal, dispatch, me }`. `src/hooks/useEventQueue.ts` — the animation queue between the driver and the components (`src/game/eventQueue.ts` is its pure core).
* `src/game/settings.ts` — animation speed, sound, graphics quality, scene, the piece designs and the interface size (localStorage, mirrored to the profile). `src/game/sound.ts` — WebAudio cues.
* `src/board/layout.ts` — hex/vertex/edge screen geometry and viewBox (unit tested).
* `src/game/setup.ts` — the create-game dials (points to win, war mode): a chosen board or scenario plus the dials gives the scenario the game is made from (pure, unit tested); `src/components/GameSetupFields.tsx` is the slider and toggle on the hotseat and create-lobby forms (docs/phase16.md §6).
* Banner & Blade (docs/phase16.md §7): `src/board3d/Banner3d.tsx` (palisades, rubble, the siege ring), `src/components/banner/` (`WarSheet`, `SiegePanel`, `SpoilsDialog`), `src/game/battle.ts` (the siege on screen, folded from the event stream; pure, unit tested).
* `src/board3d/Discovery3d.tsx` — face-down tile backs and the flip when one turns over (docs/phase14.md §1.4).
* `src/board3d/` — the diorama used in play, built to the tile and prop brief in `docs/props.md`: `Board3D` (Canvas, lights), `layout3d` (world coords = engine geometry, y → z), `slab.ts` (slab geometry: layers, recess, relief, jitter), `palette.ts` (the diorama's colours), `Tiles` (slabs, tokens, sea ripple), `Props` + `props.ts` (prop geometry and seeded layouts, landmarks on a seeded share of tiles, drawn at `PROP_SCALE`), `Pieces`, `pieceDesigns.ts` (pure: the six piece kinds, designs a to c, labels, defaults, parsing), `loadPiece` (GLB figurines from `public/models/` via GLTFLoader for every piece: robber, settlement, city, road, metropolis, metropolis_walled, city_walled, ship, barbarian_ship, pirate, merchant, knight_1..4, palisade, port_sign, track_tile_1..3, track_marker, track_tower; a piece with designs loads `<name>_<design>.glb` for the viewer's choice; geometry cached by file, flat normals for the faceted build (a smooth build's exported ones are kept), UVs and the baked detail map on every lit part, `PIECES` config in world units with named colour parts and a uniform or per-axis fit, materials coloured by the caller, foot lifted by the model's own min Y; `usePiece` returns `null` so callers keep the procedural figure as a fallback), `Crown3d` (knights, `CrownCityFigure` for walled cities and metropolises — one model per combination, all larger than the plain city, the walled pair sharing a footprint — merchant, longship), `Wayfarers3d`, `Harbor` (pier plus the camera-facing port disc and dashes), `Camera` (one fixed table view for every seat, `LABEL_TURN` for camera-facing labels), `clearings.ts` (pure: the scenery a piece clears from its spot), `Interaction` (layer-1 raycast targets), `Effects3d` (dice, robber, projector), `environment` (the procedural PMREM image-based light on `scene.environment`), `quality` (presets, detection, watchdog), `textures` (canvas sprites).
* `src/board2d/` — the SVG board (`Board`, `parts`, `Thumbnail`), thumbnails only.
* `src/editor/` — board editor: `model.ts` (pure reducer + undo/redo + scenario settings + face-down brush and pool, unit tested), `storage.ts` (localStorage drafts, `boards` and `scenarios` tables), `EditorCanvas` (diorama with a cell grid and an accessible overlay whose buttons drive the brush too), `Editor` (collapsible tool sections incl. Game setup and Face-down tiles, inspector, validation, Scenario section, save with unsaved-work guards, test play with a recovery copy). `src/components/BoardPicker.tsx` is the shared board and scenario chooser.
* `src/hud/` — the Phase 12 HUD (board-first: every affordable build is a target at rest, the cost card is a closed-by-default reference behind a Build toggle): `HudLayer` (grid, keys, toasts, panels, the interface-size zoom), `story.ts` (pure, unit tested: the narration line (no longer drawn), stage moments, robber marks, when the Cards badge and End turn ask for attention; docs/phase17.md), `StageMoments`, `PlayerBanner`, `ResourceTray`, `LeftRail` + `SidePanel` + `panels` (chat, emote, log, stats, rules, leave) + `SettingsMenu` (the settings body), `BuildCostCard`, `ActionButtons` (the Roll button is its `hero` size), `ImprovementDock` (Crown: the flip book, one click to improve a track), `CardsPanel`, `ModuleStrip` + `WayfarersActions`, `DiceWidget`, `TurnBanner`, `EventToast`, `HelpTip`, `primitives` (`Numeral`, `hud:*` events), `hudCopy.ts` (all HUD text), `model.ts` (pure: banner stats, cost rows, status line, dice history; unit tested), `icons/` (monochrome set; `icons/stat.tsx` painted banner glyphs). Tokens in `src/styles/hud.css`.
* `src/board/props/` — on-table props rendered inside the diorama: `layout.ts` (pure positions from the board bounds; seats counted from the viewer), `BankDecks` (card piles with the illustrated faces via `cardTexture`), `PiecePiles` (the GLB figurines at 0.7 scale, the viewer's on the near edge), `BarbarianTrack` (the fleet's course off the board's top-left corner: modelled sea tiles, a buoy beside each step, the beacon tower at the end), `ImprovementCard` (Crown: each player's improvement chart as a card in front of their pile, the viewer's clickable).
* `src/components/` — `GameScreen` (board + HUD + dialogs), `dialogs` (handoff, the discard bar, trade panel, steal, resource picker, ended), `ui` primitives (dark under `.hud-dark`), `cards` (illustrated resource, commodity, development, progress, war and award card faces, the victory emblem and the improvement book; scenes, frame and drawing kit in `cardArt/`, docs/card-art.md), `Avatar` / `AvatarPicker`, `anim/` (anchors, flying cards, dev card reveal, confetti), `crown/` and `wayfarers/` sheets and prompts.
* `test/slab.test.ts` and the props block of `test/board3d.test.ts` pin `docs/props.md` (slab heights, recess, relief, jitter, prop margins, counts, heroes).
* `e2e/` — Playwright (Chromium on SwiftShader for WebGL): `smoke.spec.ts` (setup by clicking, roll, end turn), `pacing.spec.ts` (bot turns take 2–8 s on Normal, instant on Off), `board3d.spec.ts` (diorama renders, raycast and overlay clicks dispatch), `visual.spec.ts` (screenshot baselines in `e2e/__screenshots__`), `editor.spec.ts` (paint, auto-fill, save a draft, play it), `tides.spec.ts` (Gold Coast: pirate on the sea, a setup ship), `crown.spec.ts` (the cost-card rows, the banner cells, the barbarian pills), `banner.spec.ts` (the points slider and war toggle reach the game) and `fullgame.spec.ts` (a whole greedy game through the UI; slow).
* Chromium is preinstalled in the dev container; `playwright.config.ts` points at it and never downloads a browser.

## Commands

```
pnpm install
pnpm test            # all workspaces
pnpm lint            # eslint, including engine purity rules
pnpm typecheck
pnpm --filter @katan/engine test -- --watch
pnpm --filter web dev
pnpm --filter web build
pnpm --filter web test:e2e          # Playwright (starts next dev on :3100)
pnpm --filter web test:e2e -- fullgame   # slow whole-game run
pnpm --filter @katan/server test   # needs a local Postgres (KATAN_TEST_DB_URL); runs the real migrations
pnpm build:functions # bundle engine+bots+server for the Edge Functions (before serve/deploy)
supabase start       # local stack (Docker)
supabase db reset    # apply migrations locally
supabase functions serve --env-file .env.local
pnpm seed:local      # two test users + a game (needs SUPABASE_SERVICE_ROLE_KEY)
supabase db reset    # apply migrations locally
```
