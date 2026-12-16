# Phase 15 — Feel and atmosphere

The scenery and piece models are covered in `docs/props.md` §7. This file covers the light, the air and the sound: what makes the table feel like a place rather than a still picture.

## §1 Light

This is the table scene's light. The outdoor scenes have their own (§5); every value that differs is in `board3d/scene.ts`.

* **Late-afternoon sun.** The key sits lower (33° elevation, was 42°) and warmer (`KEY_LIGHT` `#FFD299`) at 1.8, so shadows run long across the tiles. The hemisphere sky fill is cooler (`FILL_SKY` `#9FC0E6`), so shadowed faces read blue against warm lit ones. The cool rim is up to 0.45 to outline the figures.
* **A pool of lamplight.** The table darkens with distance from the board's centre (`ambient.ts` `pool`: full light to 0.8 board radii, down to 16 % by 1.7). The backdrop and fog are a near-black brown (`BACKDROP` `#120b07`), so the board sits in light and the table runs off into the dark instead of stopping at an edge. This is lighting, not motion, so it is on at every preset.
* **Grade.** On presets with post-processing: saturation +0.14, contrast +0.08 and a stronger vignette.

## §2 Ambient life

Everything here runs only on presets with idle motion (Medium and High), fades with `AMBIENT.on`, and is seeded from the clock, not `Math.random`.

* **Wind** (`ambient.ts`). One direction, `WIND_DIR`, for everything. A gust field (`gustAt` on the CPU, `ambGust` in GLSL, the same function) travels downwind at `GUST_SPEED`. Trees and reeds lean downwind with it, wheat rows lean with it on the CPU, and upward faces of the land brighten slightly as a gust passes (`sheen`), so you can watch a gust roll across a forest and into the next field.
* **Sea** (`ambient.ts` `sea`). The swell is in the vertex shader, which replaces the old per-frame CPU ripple and `computeVertexNormals`. Flat shading turns the swell into moving facets. Slow lighter and darker patches drift across the water, and fine sun glints twinkle and travel on upward faces, pushed past 1.0 so the bloom catches them on High.
* **Atmosphere** (`Atmosphere.tsx`):
  * chimney smoke from every settlement and city (cities smoke harder), carried downwind by the gusts (`puffAt`)
  * a V of seven birds crossing the board every 26 s, roughly downwind, flapping in bursts and gliding, with shadows that sweep over the land (`flockAt`)
  * butterflies wandering over the meadows and fields (up to eight tiles, two on each)
  * a fish leaping from a sea tile every 7 s, with a ring spreading where it goes back in
  * warm motes drifting downwind in the light over the board (additive points)

## §3 Load-in

When a game opens on a preset with idle motion (and reduced motion is not requested), the camera starts high (74°), swung 0.75 rad round and 2.1× farther back. It glides on an arc into the table view over `INTRO_MS` (3.4 s, ease-out). Meanwhile the exposure rises from dusk (0.15) to full over 2.6 s (`IntroLight`). On a hotseat handoff the swoop waits behind the cover (`introHeld`) and starts over if the cover comes back before it has finished. Dragging the camera cancels it.

On the outdoor scenes (§5) the swoop starts low across the water instead (11° up, 0.9 rad round, 1.25× back), with the horizon and the sky in view, and rises into the playing view. There is no dusk fade outdoors.

## §4 Ambience bed

`game/ambience.ts` plays under a game while sound is on and animations are not off. It is all synthesised:

* the sea: looped brown noise through a low-pass, swelling on two unrelated slow rates
* the wind: a band of noise whose centre and level wander
* birdsong: a short phrase every 3–10 s, panned somewhere round the table

It fades in over 4 s and out over 1.2 s when it stops.

## §5 Scenes

A scene is where the board stands. It changes the surroundings and the light and nothing else: the board, the pieces and the rules are the same in all three. The player picks one under Settings → Scene (`settings.scene`, stored with the other settings); the default is the mountain bay. The board editor always uses the table.

| Scene | What surrounds the board |
| :--- | :--- |
| Table | The walnut table in a pool of lamplight, running off into the dark (§1). |
| Open sea | Water to the horizon, fading into haze under a blue sky with drifting clouds. |
| Mountain bay | The same sea for about three tiles past the board's edge, then a beach, pine-covered foothills and a mountain range. |

How the outdoor scenes are built:

* **One record per scene.** `SCENES` in `board3d/scene.ts` holds everything that differs: backdrop and fog colour, fog planes, the key, rim and fill lights, the image-based light's ramp, exposure, vignette, the playing view's elevation, how far the camera may tilt, where the load-in starts, the sky's colours and the sea's tint. `Board3D` reads the record and only tests the scene's name to choose which surroundings to mount.
* **Daylight.** Outdoors the key is a warm-white sun at 40° with a strong blue sky fill, in place of the table's low amber key.
* **Ocean** (`Scenery.tsx` `Ocean`, `sceneryGeo.ts` `buildOceanGeometry`). A faceted disc round the board, fine near it and coarser far out, 28 board radii wide. It uses the sea tiles' own swell-and-glint shader and lies just under their tops (`OCEAN_LEVEL`), so the board's sea tiles still read as a faint hex grid on the water. It is set just under a sea tile's lowest facet, so there is next to no step at a tile's edge, and the decorative ring of sea round a classic board is not drawn outdoors: the ocean is that water. Sea slabs scatter their facet rings and carry a gentler relief (`SEA_RELIEF`), because under daylight the regular rings showed as a circle in every tile. It takes the table's taps (skip, cancel, double tap to reset the view).
* **Haze and sky.** The fog colour, the canvas backdrop and the sky's horizon are one colour (`HAZE`), so the sea has no far edge. The sky (`Sky`) is a dome that follows the camera: haze at the horizon, blue within a few degrees of it (the playing camera never looks far up), a sun and drifting noise clouds. It is unlit and not tone mapped, as the fog is.
* **Bay** (`Mountains`, `buildBayGeometry`, `bayHeight`). A ring of terrain from the waterline (`BAY_WATER` past the board's radius) back `BAY_DEPTH`: sea bed, beach, foothills, a ridged range up to about `BAY_PEAK`, coloured by height and slope (sand, grass, rock, snow), with seeded pines on the foothills (Medium and High). Whatever stands on the camera's side of the board sinks out of the way (`sink` in `ambient.ts`: gone within 48° of the camera's azimuth, fully up beyond 82°), so the range always frames the far side and never hides the board, however the camera is turned.
* **Rafts** (`Rafts`, `raftRects`, `buildRaftGeometry`). With no table, the bank, each seat's piece pile (and improvement card) and the dice tray stand on plank rafts. `GameScreen` passes those props as `tableProps`, and `Board3D` lifts them and the dice tray to `RAFT_DECK`. Ship piles stand in two lines of eight (`SHIPS_PER_ROW`) so a pile fits its raft, which is deeper under Tides. The barbarian fleet's track (`BarbarianTrack` with `outdoor`) becomes a pale shoal raised a little out of the water, with its pills to the left of the chain.
* **Camera.** Outdoors the playing view is a little lower (49°, the table's is 56°) so more of the surroundings is in frame, and the camera can tilt down to 7° above the horizon to look across the water.

## §6 Draw calls (December 2026 speed pass)

A playtest found the game slow, and the diorama's cost was in draw calls rather than in the engine (an action costs 1 to 2 ms, a bot decision included). Measured on the beginner board after 260 bot actions, in the mountain bay:

| | before | after |
|---|---|---|
| Draw calls a frame, Low | 1,362 | 405 |
| Draw calls a frame, Medium | 2,389 | 741 |
| Draw calls a frame, High | 4,421 | 1,528 |

- `loadPiece.preparePartsGeometry` merges a Blender piece's parts by kind (`PART_SLOTS`: player, neutral, baked, glow) and carries the baked and lit colours as vertex colours, so a piece is at most four draws (a settlement was 21, a city 16). `partMaterials` builds one material per slot; `dim` and the caller's `neutral` work as before.
- `PiecePiles` draws each pile row as one `InstancedMesh` of the loaded model instead of a clone per piece (the four piles were 856 draws on their own).
- `Harbor` merges the pier, gallows and sign board into one shared geometry (`pierGeometry`) and each port's plank dashes into one, painted in vertex colours (225 draws for nine harbours → 81).

The picture is unchanged: screenshots before and after differ in a dozen pixels, and the visual baselines pass. Triangles are unchanged (about 0.7 M on Low, most of them the piles' cities); a lower-detail pile model is the next lever if frame rate is still short on weak GPUs.
