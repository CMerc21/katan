# Phase 15 — Feel and atmosphere

The scenery and piece models are covered in `docs/props.md` §7. This file covers the light, the air and the sound: what makes the table feel like a place rather than a still picture.

## §1 Light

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

## §4 Ambience bed

`game/ambience.ts` plays under a game while sound is on and animations are not off. It is all synthesised:

* the sea: looped brown noise through a low-pass, swelling on two unrelated slow rates
* the wind: a band of noise whose centre and level wander
* birdsong: a short phrase every 3–10 s, panned somewhere round the table

It fades in over 4 s and out over 1.2 s when it stops.
