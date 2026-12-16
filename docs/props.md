# Katan — Tile and Prop Brief

Companion to `docs/phase7-5.md` §1; implemented in `apps/web/src/board3d` (`slab.ts`, `props.ts`, `Props.tsx`, `Pieces.tsx`, `Crown3d.tsx`, `Effects3d.tsx`, `Harbor.tsx`, `palette.ts`). The reference images in `docs/art/reference/` are the target; this document translates them into geometry. Hex radius R = 1 world unit. All props are built from primitives with `flatShading: true`; no textures except the table.

## 1. Slab (all tiles)

- Extruded hexagon, crisp edges (no bevel), corner radius 0.03 R.
- **Land:** total height 0.22 R in two layers: top layer 0.12 R in the terrain color, lower layer 0.10 R in earth brown `#8A5A3C` (mountains may use a mid band `#C9976A` between grey and brown).
- **Sea:** total height 0.15 R, single color `#2A6E80` sides, top face a lighter faceted surface (§3).
- Per-tile jitter: rotation ±0.4°, height ±1.5%, applied by seed.
- **Center recess (land only):** circular depression radius 0.32 R, depth 0.03 R, floor color earth tan `#B8865A`. The number token sits in it; the robber stands in it on the desert.
- Top face has a gentle low-poly relief: displace vertices ±0.02 R by seeded noise, flat-shaded, so the surface shows facets like the references.

**Cell edge.** A land tile's top face is lightened over the outer 0.10 R of
the distance to its outline, lerping up to 22% toward a warm tint. The band is
measured in from the **outline**, not from the centre: a hexagon's outline sits
at 0.853 R along the flat edges and 0.985 R at the corners, so banding on the
raw radius puts the rim on the six corners only and leaves the edges bare. Tiles are drawn a hair inside their cell
(`SLAB_RADIUS` 0.985) so neighbours never touch, which left a dark gap reading
as a seam; with a lit bevel either side of it the same gap reads as a border
and the grid looks deliberate. It is a build-time change to the colour
attribute, like the facet shading, so it costs nothing to draw. Land only —
the sea should read as continuous water, and a rim on every sea tile would
draw a grid across it. `test/slab.test.ts` pins both halves.

**Facet shading.** Each triangle of a slab is shaded separately: a coherent
value-noise patch (frequency 4.5) plus a per-face step, ±14% of the face's
colour. The slab buffer is non-indexed and `tri` already wrote one colour per
triangle, so this costs nothing at run time — it is a build-time change to the
colour attribute. Relief went from ±0.02 R to ±0.05 R at the same time: at
0.02 across facets spaced ~0.13 apart the faces tilt about 9°, which flat
shading renders as almost no value change, so the polygons were there but
invisible. Without both, every tile reads as one flat colour whatever the
lighting does. `test/slab.test.ts` pins the separation.

**Foam.** Where land meets open sea the two slabs simply butt together, which
reads as a hard colour change. `Foam.tsx` lays an instanced strip along every
shoreline edge — `shorelineEdges(land, sea)` in `layout3d.ts`, which returns
each land/sea edge once even though both hexes see it — in three seeded
variants so a long coast does not repeat. The strip is symmetric across the
edge line and nudged seaward by `FOAM_OFFSET`: the half that falls behind the
edge sits inside the land slab, which is taller than the sea, so it is hidden.
That symmetry is deliberate — it makes the strip look the same whichever way
the edge is wound, so no per-edge orientation test is needed. The band sits at
`SEA_HEIGHT + 0.006`, which clears the water because the sea's relief tapers to
zero at the tile rim, exactly where the shoreline is.

**Lit openings.** The cabin, the shepherd's hut and the mine each
already carry a dark quad for a door or a mouth; a small unlit-material panel
now hangs just in front of it — warm `#FFC96B` for a window, `#FFD79A` for a
lantern on the mine frame. (The kiln and its fire were removed in December 2026.) They are a separate
instanced mesh per kind driven off the same placement list, so the props' own
merged geometry is untouched, and the offsets ride the instance transform so
they follow each prop's rotation and scale.

The colours are multiplied past 1.0 in linear space (`GLOW_GAIN`). An ordinary
colour cannot be told from the board by a luminance threshold — `#FFC96B` sits
near 0.63, *below* sunlit desert or snow — so any bloom threshold that caught
the windows would have bloomed half the board. The composer renders to a
half-float target, so values over 1 survive to the bloom pass.

**Terrain lift.** A tile's interior rises or dips by its terrain's
`TERRAIN_LIFT` — mountains +0.10 R, gold +0.07, hills +0.055, forest +0.025,
pasture and fields flat, desert −0.02, lake −0.03 — as a dome anchored at the
slab rim, easing from the lift at the recess to zero at the edge.

It is deliberately *not* a change of slab height. Pieces sit on a single flat
plane: settlements and cities at the hex vertices (radius 1, just outside
`SLAB_RADIUS`), roads at the edge midpoints, and every one is placed at the
constant `SLAB_HEIGHT`. Raising whole slabs would make all of that per-tile,
and a road spanning two tiles of different heights has no correct answer. The
rim therefore stays put and only the interior moves, which reads as elevation
from above without giving the board cliffs. Anything standing at a hex centre
has to rise with it — the number token, the robber, the merchant, the gold
glitter and the hex target rings all take the lift (`liftOf` in `Board3D`);
props get it through `reliefField`. The relief also fades out at the rim now,
so roads and settlements sit flush instead of proud of the tile.

## 2. Terrain colors

The tops are a **luminance ladder**, not just a set of hues: every terrain sits
at least 0.07 of relative luminance from its neighbours, over a 0.56 range. The
point is that the board stays readable in greyscale — the palette used to hold
forest, hills and mountains inside 0.02 of each other, and to give `gold` the
same hex as `mountain` and `lake` the same hex as `wasteland`, so two terrains
of the sea and variant modules were invisible. `test/palette.test.ts` pins the
rules; the hexes themselves are free to be retuned.

| Terrain | Top | Luminance | Notes |
|---|---|---|---|
| Forest | `#467A40` | 0.16 | the darkest land, so the pines and the cabin read against it |
| Hills | `#C4713F` base with a lighter `#E0A470` apron around the recess | 0.24 | |
| Mountains | `#8E98A6` | 0.31 | mid band `#C9976A` |
| Lake bank | `#93B170` | 0.39 | the tile top; the water is the recess floor `#57B0BE` (lighter than the sea, so a lake never reads as ocean) |
| Fields | `#DDB053` | 0.47 | |
| Pasture | `#9AD35F` | 0.54 | |
| Gold | `#F3CE4B` | 0.64 | the most saturated tile on the board |
| Desert | `#EDDAAF` | 0.71 | the lightest land, and the least saturated |
| Sea | `#2A6E80` sides, `#3A8CA0` top | 0.13 / 0.22 | below every terrain but forest, so the background never outshines the board. Crests are foam `#9CC3CE`, not the `#F4EFE6` shared with snow and wool |

## 3. Per-terrain prop layouts

Props avoid the center recess and a 0.06 R margin at the slab edge. Layout positions are seeded; the counts below are the defaults at High quality (Medium ×0.7, Low ×0.4).

**Every prop is drawn at `PROP_SCALE` (0.9) of the sizes below.** It was 0.72, which kept every prop under a settlement (0.36) but left the tiles reading as flat colour with a few stickers on them; Phase 15 raised it and the counts (forest 11–14 pines and 3–4 oaks, pasture 7–9 sheep, six wheat rows, 4–5 mounds and two brick stacks on hills, 4–5 peaks at up to 1.25× on mountains) so the woods read as woods and the mountains as mountains. The pieces still stand out by their player colour. Each terrain's landmark (the cabin, the hut, the windmill, the kiln, the mine, the sluice) stands on a seeded share of its tiles, not every one — `hasLandmark(hex, terrain)` rolls once per tile on its own stream, so which tiles carry one never changes with the quality density: cabin 15 % (a house on a forest hex is what a settlement looks like), hut, windmill, kiln and mine 40 %, sluice 50 %, the cactus always. A board where every forest had a cabin and every field a windmill read as a village on every hex.

**Every prop is at least 0.10 of relative luminance from the tile it stands on** (interior detail, at least 0.08 from its parent prop). `#6FA35C` used to serve the forest tile, the oak, the cabin roof, the cactus and the reeds at once, so those props were painted the colour of the ground under them; `test/palette.test.ts` now pins the separation.

**Forest** — 6–8 pines (3 stacked 6-segment cones, radii 0.14/0.11/0.08 R, tier overlap 25%, alternating `#7FB84E` / `#2C5230`, trunk `#5E3F27`), 2–3 oaks (icosphere canopy detail 1, radius 0.16 R, `#6BA84A`, plus 3 smaller spheres, tapered trunk), 1 log cabin (box `#CC8552` with 4 horizontal groove stripes, gabled prism roof `#8E3A28`, chimney box), 2 log piles (3 cylinders), 1–2 stumps (cylinder, lighter top disc), 1 fallen log. Hero prop: cabin.

**Pasture** — 5–6 sheep (icosphere body detail 1 radius 0.09 R white `#F4EFE6`, head small dark sphere `#2B2118`, 4 stub legs), 1 stone shepherd's hut (box with stone-ish darker face color `#9A9A94`, thatch roof as squashed faceted dome `#D9B25C`, door quad), 2 fence runs (thin posts + 2 rails, 4–6 segments, `#A67C4F`), a coiled rope disc and a crook as optional details. Hero: hut. Sheep bob 0.01 R at random phase; one rotates 15° every few seconds.

**Fields** — 4 wheat rows arranged around the recess, each row a thin box base with 6–8 heads (elongated spheres `#B8822C` on short stems `#A67C4F`), 1 windmill (cylinder stone base `#9A9A94`, tapered wood body `#A67C4F`, hub with 4 lattice blades made from thin boxes, rotates 0.15 rad/s). Hero: windmill. Rows sway ±2°. *As built since December 2026 (§7): no windmill; 3–4 wheat rows, 2–5 stooks, up to 3 round bales, and a haystack on a pole as the hero on half the fields.*

**Hills** — 3 terraced mounds (stacked low-poly discs, 2–3 tiers, `#E09A5E` → `#E9B27E`), 1 kiln (low-poly dome `#9E3F2E` with a few lighter brick quads, arched door quad, tall chimney box), 1 brick stack (box with brick-pattern face `#C8553D`/`#A9432E`), 1 cart (box body, 2 disc wheels, 2 shaft cylinders). Hero: kiln. Chimney emits small sphere puffs every 4 s. *As built since December 2026 (§7): no kiln and no smoke; the hills have no hero.*

**Mountains** — 3 peaks (irregular cones, 6 radial segments, vertices jittered ±10%, `#5E6874`, white snow cone `#F4EFE6` covering the top 30%), 1 rounded rock mound with a mine entrance (box frame `#C9976A` and a dark quad), 4–5 ore nuggets (octahedra 0.05–0.08 R, two gold `#E8B84A` emissive 0.2, rest silver `#C9CFD6`). Hero: mine.

**Desert** — 1 saguaro cactus (cylinder trunk, 2 bent arm cylinders, `#3F7A45`), 4–6 rocks (small dodecahedra `#A8906E`), 1 bone pile (3 short white cylinders with knobs), 2 coins optional. Sparse. Hero: cactus. No idle motion.

**Sea** — top face displaced ±0.03 R, 2 foam crests (elongated squashed icosphere `#9CC3CE`, 0.15 R long) placed off-center, gentle vertex ripple (0.01 R amplitude, 0.6 Hz). No recess. Optional gull sprite at Medium+. *As built since December 2026 (§7): 1–2 crests and no gull.*

**Gold (Phase 9)** — mountains layout with 2 peaks, a sluice (angled box trough on legs) and 6 gold nuggets. **Lake (Phase 10)** — desert-height slab with a recessed water disc (radius 0.6 R) and reeds (thin cylinders `#4A8A55`).

## 4. Pieces (from the pieces reference)

- **Base ring:** all settlements, cities, and knights sit on a cylinder radius 0.11 R, height 0.02 R, in the player color; this is the recolorable part.
- **Settlement:** box body 0.14 × 0.10 × 0.10 R `#F4EFE6` with dark quad door and 2 window quads; thatch roof as a squashed faceted dome `#D9B25C` overhanging 15%.
- **City:** cylinder tower radius 0.08 R height 0.16 R `#7A8798`, crenellations as 8 small boxes, a second half-height tower offset, box gatehouse with arch quad, flag pole with triangular flag in player color.
- **Road:** flat box length = hex edge (1 R), width 0.10 R, thickness 0.04 R, top `#C9976A`, sides in player color; 4 tiny nail dots optional.
- **Robber:** cone body `#2B2118` height 0.22 R, second cone hood, off-white face plate quad with two dark eye dots, ochre sphere sack `#E8B84A` at the side, round base disc dark grey. In play this procedural figure is the fallback: `RobberFigure` first loads `public/models/robber.glb` through `loadPiece` (flat-shaded near-black `#1a1a1a`, roughness 0.8, scaled to the same 0.32 R height with its foot at the origin) and shows the cones only until the GLB arrives or if it fails.
- **GLB pieces (settlement, city, road, and the Phase 9/11 pieces below):** the same rule. `settlement.glb` (cottage) and `city.glb` (keep with a flag) are split by raw-model Y into base / middle / top zones (`PIECES` in `loadPiece.ts`): base and top in the player colour, the middle in plaster `#F4EFE6` (settlement) or stone `#7A8798` (city); scaled to the procedural heights 0.18 R and 0.34 R. `road.glb` (a bridge, 1.0 long on its Z, 0.46 wide, 0.10 thick) is wholly in the player colour, scaled per axis to explicit world dimensions of 0.80 × 0.18 × 0.08 of the hex edge (length on Z, width on X, thickness on Y; the edge is 1 R, the distance between two adjacent vertices), lifted by half its thickness and turned to lie along the edge, so it stops short of the settlements at either vertex. `loadPiece` logs each piece's fitted world size once per session. Each figure keeps its procedural version as the fallback.
- **GLB pieces, world units (hex edge = 1, x width × y height × z length; `PIECES` in `loadPiece.ts`, every model lifted by its own min Y):** one whole-city model replaces the city at an upgraded vertex, and each stands taller than the plain city's 0.62 — `city_walled.glb` 0.72 × 0.68 × 0.72 when the vertex has a wall (zones −0.32 / 0.20: base disc and flag player-coloured, ring and tower grey), `metropolis.glb` 0.62 × 0.78 × 0.62 at a metropolis (zones −0.42 / 0.38: base and crown in the player colour, body grey `#8a8f99`), and `metropolis_walled.glb` 0.72 × 0.84 × 0.72 when it is both (zones −0.42 / 0.40, read off the model: its base disc is radius 0.45 against the wall's 0.39, and nothing at all sits between 0.34 and 0.42). The two walled models share the 0.72 footprint so the wall ring reads the same size on a city and a metropolis. `ship.glb` 0.26 × 0.32 × 0.76 on sea edges (length on its local X, turned to Z, then the road orientation; only the sail above raw Y 0.20 is player-coloured, the rest wood `#8b6a45`, hull bottom at raw Y −0.455 on the water); `barbarian_ship.glb` 0.30 × 0.28 × 0.65 on the table track (sail above 0.24 dark red `#7a2a2a`, hull near-black `#1a1a1a`); `pirate.glb` 0.42 × 0.38 × 0.38 at the sea hex (sail above 0.18 dark red, rest near-black, laid along the hex's flat sides); `merchant.glb` 0.36 × 0.36 × 0.36 at the hex like the robber, one warm neutral `#c9b58a`; `knight_1/2/3.glb` 0.28 × 0.40 × 0.28, 0.31 × 0.44 × 0.31, 0.35 × 0.48 × 0.35 (a knight stands with a settlement; at 0.26 it was the smallest thing on the land) (zones −0.42 / 0.10, −0.33 / 0.22, −0.38 / 0.19: base and top player-coloured, body grey; the level is which model loads, there are no rank pips; inactive knights have every zone colour × 0.55 and roughness 1); `port_sign.glb` 0.30 × 0.36 × 0.28 at the pier's seaward end facing the land hex, wood. The settlement is 0.40 tall, the city 0.62 and the robber 0.56. The original Meshy exports are archived under their generated names in `docs/art/models/`, with a table mapping each to the piece it serves; nothing loads them, the served copies are `apps/web/public/models/`.
- **Ship (Phase 9):** small rounded hull `#8B4A2B` length 0.6 R with a raised stern, mast cylinder, one gently curved sail plane in player color; sits on a base ring like other pieces.
- **Knight (Phase 11, procedural fallback):** three levels, all on a base ring in player color, all in player color (inactive: desaturated grey `#9A9A94`, base ring dimmed). No rank pips: the level is the figure (and, in play, which GLB loads).
  - Level 1 (basic): single squat sphere body radius 0.08 R, small sphere head, plain round helm cap, a small round shield held low. Total height ≈ 0.20 R.
  - Level 2 (strong): two stacked spheres (body 0.09 R, head 0.06 R), pointed helm cone, round shield at the side. Height ≈ 0.26 R.
  - Level 3 (mighty): body scaled 1.3×, great helm as a cylinder with a visor slit quad, a plume (thin bent cylinder) on top, kite shield (tapered quad) held forward, a sword (thin box blade, small box guard) raised in the other hand, short cape as a curved plane behind. Height ≈ 0.34 R.
- All pieces are 2× their "true" scale (`FIGURE_SCALE`, `PIECE_SCALE`) and the props 0.72× theirs (`PROP_SCALE`), so the pieces read first from the default camera: a settlement is the biggest house on its corner and a level-1 knight is never lost among the sheep.
- **Port disc** (`Harbor.tsx`): the identifier the table reads is a number-token-sized disc (radius 0.24) on the sea 0.62 R beyond the coast edge's midpoint, its face the resource's colour as a broad ring (ink for 3:1) round a bone face with the ratio large and the resource's short name under it (`portTokenTexture`), turned to face the camera like the number tokens, a gold ring on it once the viewer settles the port, and three plank dashes from the disc toward each of the port's two vertices so the corners it serves are drawn on the water. The pier and its hanging sign stay as dressing.

## 5. Token, harbor, dice

- **Token:** cylinder radius 0.26 R height 0.05 R (up from the 0.20 / 0.04 first drawn: at the default camera the smaller token was ~22 px across on a 1080p frame and its numeral unreadable), clay `#C9976A` sides and rim (wax red `#C0392B` for 6/8), with a raised rim 0.01 R high and a recessed face in pale bone `#F4EBD6`; the numeral as a canvas-baked sprite on the face in ink (wax red on 6 and 8), pips as small dots below it. Bone under ink is about 12:1 against the 3:1 of the earlier clay-under-ink face.
- **Harbor:** two post cylinders and a plank box extending 0.35 R from the coast edge over the water; a tall post with a gallows-style crossbar at the landward end, and a small sign quad hanging from the crossbar showing the resource sprite or "3:1".
- **Dice:** rounded boxes 0.18 R bone `#F4EFE6` with indented pip spheres, in a soft leather tray (beveled box `#6B3E2E` with slightly flared sides, no hard corners) at the board's near edge.
- **Metropolis (Phase 11):** the city keep with a central spire (tall tapered box tower, pointed roof) rising to ~0.40 R, topped by a small gold crown (short cylinder with 4–5 cone points, `#E8B84A`); optional side turrets with mini spires.
- **City walls (Phase 11):** a low ring wall around the city, radius 0.13 R, height 0.05 R, crenellated top (16 small boxes), `#7A8798`; each wall level adds nothing visual beyond the first ring — show a small stacked-stone marker per extra wall instead of more rings.
- **Merchant (Phase 11):** rotund figure — sphere body in green `#4E8A4A`, sphere head, round flat hat, small ledger box in one hand — beside a two-wheel cart carrying two crates; on a green base ring. Not player-colored. The GLB is zoned the same way: green base disc and hat over a warm tan coat.
- **Pirate ship (Phase 9):** dark hull `#3A3532`, single black square sail, small black pennant at the masthead, no base ring.
- **Barbarian longship (Phase 11 fleet):** long low dark hull 0.9 R, dragon-head prow (stacked cones), a row of 6 round shields along each side, one square tattered grey sail (`#8A857D`, notched edges), no base ring. Sails along the fleet's lane: its own strip of dark water on a walnut-edged slab along the board's bottom-left edge, seven markers from the open sea to a stone landing (a squat tower on a red disc) at the coast end.
- **Improvement books (Phase 11):** each seat's three city-improvement tracks as flat books beside its piece pile, covers in the track colours (`TRACK_COLOR`), the level as raised bone studs down the cover (a dark recess for each level still to build), a gold seal on a track whose metropolis the seat holds. The viewer's own books open the improvement sheet.
- **Piece piles:** each seat's unplaced roads, settlements, cities and ships or level-1 knights are the same GLB figurines as on the board at 0.7 of their size, clustered by the seat's table edge (`src/board/props/PiecePiles.tsx`): roads side by side like stacked planks, then a row per kind.
- **Event die (Phase 11):** rounded box like the number dice with solid-colored faces instead of pips: 3 faces black (fleet, with a small ship glyph sprite), 1 blue (politics), 1 green (trade), 1 yellow (science); the red number die uses white pips.
- **Flag:** short pole cylinder with a small triangular flag plane in player color; used on cities and as the island-bonus pennant in Phase 9.

## 6. Lighting and post

- Key: directional, warm `#FFE7C2`, intensity 1.55, from azimuth −40°, elevation 42°, casting soft shadows (PCF, map 2048 on High, 1024 on Medium). Its shadow camera is fitted to the **land** bounds plus 1.5 R, not the whole board, and it aims at the land centre.
- Rim: directional, cool `#A8C8E4`, intensity 0.3, from the key's azimuth + 180° at elevation 26°, no shadows. It draws a lit edge on the figurines; it is not a fill.
- Fill: hemisphere sky `#CFE3F0` ground `#4A5060`, intensity 0.08 — small, because most of the ambient comes from the environment. The ground colour is a cool slate rather than the table's warm brown: the key is warm, so a warm ambient put warm light on both sides of every form and the shadows went brown-on-brown.
- **Contrast ratio.** A lit top face lands near 1.34 against 0.30 in shadow, about 4.5:1. At the earlier 2.7:1 (key 1.35, ambient 0.52) every form sat in the same mid band, which is what read as "washed" however saturated the palette was. The ratio, not the palette, is the dial for that.
- Environment (`environment.ts`): a procedural equirectangular sky pre-filtered with `PMREMGenerator` and hung on `scene.environment` — zenith `#6E96B8`, horizon `#EFDCBC`, ground bounce `#6B4A33`, nadir `#2B2A2E`, with a warm blob at the key's direction and a dimmer cool one opposite. `scene.environmentIntensity` is 0.22 on High and Medium. **Low has no environment at all** (intensity 0 skips building it): sampling it costs a lookup per fragment on every standard material, and Low is the preset auto-detection picks for software renderers and weak mobile — on SwiftShader it measured 330 ms a frame against 139 ms without. `Lights` raises the hemisphere fill from 0.12 to 0.55 there to make up the ambient. Drawn on a canvas at runtime; nothing is fetched.
- Tone mapping: `NeutralToneMapping` (Khronos PBR Neutral) at exposure 1.28. Not ACES — it is built for filmed footage and desaturates exactly the saturated mid-tones §2 is made of.
- Table: plane with a subtle procedural wood-grain shader or a single tiling texture, walnut `#5B3A24`, receives shadows.
- Post (High and Medium): vignette offset 0.55 darkness 0.18. No tilt-shift: the blur it laid across the top and bottom of the frame softened the far side of the board and the near piles, and on a full-bleed canvas it read as the scene being out of focus rather than as a miniature.
- Fog: linear, the backdrop colour `#2a1c13`, from 4.0x to 6.0x the board's radius. The distances bracket a narrow range on purpose: the camera frames the board by its radius, which puts the whole visible scene inside roughly 3.3x to 5.5x, so a far plane at 7x or 9x spreads the gradient over depth the camera never shows and fogs nothing but the top corners. Tuned by rendering the fog in magenta and reading off what it actually covered. The board centre stays clear, its far edge takes about a third, and the table dissolves into the backdrop rather than running to a hard edge.
- Bloom (High only): intensity 0.8 over a 0.9 luminance threshold with mipmap blur. Only the lit openings clear the threshold, so it reads as lamplight rather than a haze; the board's own highlights, including snow and desert, stay under it.
- Contact shadows (High only): a grounding pass under the pieces and props, on a plane 0.03 R above the land tops so the slabs' own relief never darkens it.

## 7. Implementation notes and deviations

- **Slab geometry** is one face-coloured, non-indexed geometry per tile (`slab.ts`): a ring-walk triangulation from the centre recess out to the rounded outline, top-face relief from seeded value noise, and the side walls split into the terrain, band and earth layers. Land tiles are built per hex id; the sea uses three seeded facet variants turned by multiples of 60° so neighbours differ; the frame (the table edge on boards without a sea module) is a flat walnut slab of sea height.
- **Props stand on the relief.** `reliefField` gives the same noise the slab was built from, so every prop samples its footing instead of floating over a facet. Hero props are placed first so they always find room; the other counts drop with the quality density (Medium ×0.7, Low ×0.4) and a recipe can fail to find a clear spot on a crowded tile, so a forest may show one log pile rather than two.
- **Roads are 0.8 R long**, not the full hex edge: the ends would otherwise run under the base rings of the settlements at both vertices. The cross-section is at the pieces' 1.5× scale.
- **Colours on the DOM stay as they were.** `src/game/theme.ts` (cards, thumbnails, the improvement tracks) is untouched; the diorama's palette lives in `board3d/palette.ts`. The event die follows §5 (blue politics, green trade, yellow science), so its faces do not share the tracks' cloth/coin/paper colours used on the progress sheet; the metropolis spire's roof takes the track colour under the gold crown so the two still read together.
- **Walls** have no levels in the engine (one wall per city), so the stacked-stone marker of §5 is not drawn.
- **The island-bonus pennant** of §5 is not on the board yet: the client view exposes which islands earned a chip but not the hexes of each island, so the flag is used on cities only.
- **The robber** stands in the recess only on the desert (no token there); elsewhere it stands beside the token as before.
- **Post-processing** is the vignette alone (0.18 at offset 0.55), which shades the corners without reaching the board. The tilt-shift blur was removed (§6).
- **GLB city colouring.** The city models are one mesh each, so the colour zones are cut from the geometry (`loadPiece.ts`): base disc and flag in the player colour by height as before, and the middle band split again by which way each triangle faces — level faces (|ny| > 0.85: wall tops, battlements, terraces) in a light stone `#DAD3C3`, sloped faces (0.3 < |ny| ≤ 0.85: the roofs) in the player colour darkened to 0.72, the rest (the walls) in a warm sandstone `#B3A88E`. Before this the plain, walled and metropolis cities were a single blue-grey mass under a coloured base.
- Lighting azimuth is measured like the camera's (−35° is the default view), so the key comes from just left of the default camera and shadows fall away from the viewer.

## 7. Ambient life (Phase 15)

- **Open water round every coast.** Land that touches neither sea nor frame is ringed with decorative sea tiles (`ringAround` in `layout3d.ts`, used by `Board3D`), so the classic boards sit in an ocean instead of ending at the table top. The engine never sees these cells; they carry foam and crests like any sea tile, and harbours stand on them.
- **Cloud shadows and wind** (`ambient.ts`). `withAmbient(material, { sway })` injects a drifting two-octave noise field that darkens what it passes over by up to 20% (about four hexes per cloud, drifting 0.17 units/s), and on trees and reeds a height-weighted sway with slow gusts. One shared clock uniform drives every material; it runs on presets with idle motion, so Low and the visual baselines render the still board.
- **Roads** are 0.15 wide and 0.075 thick (were 0.22 × 0.1, which read as brick walls).
- **Blender-built pieces** (`tools/models/`). The settlement (timber-framed cottage), city (keep, turret, hall and banner) and road (plank causeway) are built by scripts using Blender's Python module and exported to `apps/web/public/models/` by `tools/models/build.sh`. Each part keeps a named material, and `PIECES[name].parts` tells the loader to read them: `player*` parts take the owner's colour, `glow*` parts are lit windows drawn unlit past 1.0 for the bloom, and everything else keeps its baked colour. No more height thresholds. The settlement stands 0.40 tall, and peaks scale up to 1.25× so the mountains don't dwarf it.
- **Everything else Blender-built.** Ship (a cog; hull part `neutral_hull` takes the caller's `neutral`, so a pirate-black hull still works), harbour sign (post, hanging board, lantern), walled city, metropolis and walled metropolis (`tools/models/castle.py` holds the shared keep, turret, banner and wall ring), knights 1–3 (steel armour; tabard, shield and plinth in the player's colour; plume and cape at 2, crown and pennant at 3; an inactive knight passes `dim` so the baked parts darken too), robber (cloak, hood, glowing pale eyes, sack), merchant, pirate ship and the barbarian longship. Ships are modelled long on Z, so no piece turns its axis any more. Knights, merchant and sign fit to a height (0.42–0.50, 0.40, 0.40); the ships fit per axis at heights that keep their masts in proportion.
- **Scenery models.** `tools/models/props.py` builds 25 prop kinds at prop scale (base at y = 0) into `public/models/props/`. `board3d/propModels.ts` bakes each part's colour into a vertex `color` attribute, so the instanced pipeline, wind sway and density rules in `Props.tsx` are unchanged. `glow*` parts become a second instanced mesh drawn unlit at `GLOW_GAIN`, which replaces the hand-placed glow panels for those kinds. The sea crest and sluice stay procedural. `test/propModels.test.ts` checks that each model stands on y = 0 inside its tile.
- **Smooth shading and rounder forms (second pass).** The first Blender set was flat-shaded with eight-sided rounds and read as too low-poly. `kit.py` now builds at two detail levels (`set_detail`): round primitives get twice the segments, bevels two segments, and `export` shades every face smooth, marks edges sharper than 42° as hard, and applies weighted normals so big flat faces stay flat while the bevels carry the rounding. Small props drawn in large numbers (wheat, fences, brick stacks, coins, reeds) build at the lower level. New helpers: `lathe` (revolve a profile), `limb` (a tapered capsule between two points), `torus`, `arch`, `sheet`, `flag`, `sail`, `cut` (boolean) and `pose`. `loadPiece.ts` and `propModels.ts` keep the exported normals instead of recomputing flat ones, and the part materials and model props turn `flatShading` off (the procedural fallbacks stay faceted).
- **Figurines** (`figure.py`): chunky toy proportions with a big head, posed limbs, hands and a turf-topped round plinth. Knight 1 is a footman in a kettle hat with a spear and a round shield; 2 a closed helm with a plume, a sword and a heater shield; 3 adds a gilt crown, a cape and a cross on the shield; **4 is the Champion** of Banner & Blade, gilded and winged, with a long cape and a banner on his back. The models' heights include the spear and the banner, so the fits (0.49, 0.45, 0.49, 0.71) are the model heights at one scale and the bodies grow slightly with the level. The robber is hooded with a carved-out hood opening, glowing eyes, a dagger and a sack (0.50); the merchant is a stout bearded trader with a feathered hat, a pack and a lantern on a staff (0.46).
- **The city is a castle.** It shared the settlement's plaster walls and gable roof and was hard to tell apart. It is now stone throughout (`castle_core` in `castle.py`): a square keep under a steep pyramid roof, a tall and a short round tower with pointed roofs, a gatehouse and a banner, on a wider plinth than the settlement (0.56 across, 0.76 tall with the banner). The walled city is the same castle on a low mound inside the wall ring (0.72 × 0.81); the metropolis (`metropolis_core`) keeps its twin gate towers and crowned great tower (0.66 × 0.82), and the walled metropolis raises that tower again (0.72 × 0.89, the tallest piece). The settlement gained shingle courses, framed windows, an arched door, a barrel and a bush.
- **The palisade** (Banner & Blade, `palisade.py`): a bank of earth with nine sharpened stakes, two lashed rails, braces and a pennant; the stake tips and pennant take the owner's colour. It stands across the road, so its width is the model's X and the road runs through along Z (lay it with the road's own rotation at the edge midpoint). It fits to 0.36 tall, about 0.37 wide. `knight_4` and `palisade` are in `PIECES`; nothing draws them until the Banner & Blade module lands.
- **Scenery** got rounder with the kit: pines are four drooping lathe tiers, peaks are ridged cones (`crag`) with a snow cap that follows the same ridges, sheep have a body, tufts, ears and eyes, and oak crowns are smooth blobs. Ships have a round-bilged hull and bellied sails.
- **Baked textures and sculpted detail (third pass).** Flat colours on smooth shapes still read as bare next to a textured sculpt, so every model now carries a surface. `tools/models/surface.py` unwraps the joined piece into one atlas and bakes, in Cycles, each texel's position, true normal, part (material, a per-part random number, and the direction of its longest side for wood grain) and ambient occlusion; numpy then paints a procedural surface per material from those (`SURFACES`: masonry courses, brick, roof tiles, planks and bark, plaster, cloth weave, mail, brushed metal, gold, leather, skin, foliage, turf, thatch, wool, rock strata, snow, earth, paint). A material's surface comes from its name (`KEYWORDS`) or from `mat(..., surface_kind=)`. The result is two JPEG maps embedded in the GLB: a **detail map** around white (pattern x occlusion, stored at 1/1.15 so it can brighten as well as darken) and a tangent-space **normal map** of the same pattern. Each material's flat colour is written to the GLB as its base colour factor, so the loaders still read one colour per part and the player colour still works: the game multiplies the map over whichever colour a part takes (`DETAIL_GAIN` undoes the 1/1.15). Pieces bake at 1024 px, scenery at 512 px (128 px for the small kinds drawn in large numbers) with a finer pattern scale. `loadPiece.ts` keeps the UVs and hands the two maps to every lit part; `propModels.ts` and `Props.tsx` do the same for the instanced scenery. `glow*` parts stay untextured.
- **Sculpted detail.** Knights are built in layers (`figure.py`): a pleated surcoat (`lathe(..., ripple=)`) over a longer coat of mail, mail sleeves and thighs under plate with knee and elbow cops, three-lame pauldrons with gilt rivets, a belt with a buckle, a hanging tail and a pouch, a sewn cross on the breast, a scabbard, riveted shield rims and bosses, a fullered sword with a ball-ended guard, a great helm with a brow band, rivets, a comb and breathing holes, and a plinth strewn with stones and tufts. The footman has a mail coif, brows and a moustache; the Champion a fur collar. The robber gained a ragged hem, a scarf, a chest strap, a scowl, a patched sack and spilled coins; the merchant a fur-trimmed coat over a waistcoat, a laden pack (pot, scroll, cask) and a framed lantern. Castles (`castle.py`) have tiled roofs in the owner's colour (`player_roof`) on rafter ends, corner buttresses and quoins, string courses, corbels, windows in stone surrounds with glazing bars, a dormer, banded gates with a step and torches, arrow loops and ivy; the city has a well, barrels and a crate in its yard. The cottage has a tiled roof, shutters, a flower box, a lantern, a woodpile and chopping block, a wattle fence and stepping stones. Ships share `shipkit.py`: stays, shrouds with ratlines, shields along the rails, wales, barrels, crates, oars and a stern lantern. Scenery: six-tier ragged pines with rooted trunks, fuller oaks, a cabin with log ends, shingles, a framed door and shutters, a hut with layered thatch, a mine with sleepers, props and rubble. Tiny trim (rivets, studs, tufts; `SMALL`) keeps low segment counts and a single chamfer so the triangle counts stay near 25 to 40 thousand for the largest pieces.
- **Tests.** Node has no image decoder, so `test/glbImages.ts` gives GLTFLoader a 1 x 1 `createImageBitmap`; `loadPiece.test.ts` and `propModels.test.ts` check that every model has UVs in range and both maps on its lit parts.
- **Faceted, flat colours, modelled detail (fourth pass; the look in the game).** The painted patterns read as an early-2000s game texture, and the brief was always For the King: flat colour on crisp facets. The kit now builds in one of three looks, chosen by `KATAN_STYLE` (`kit.py`, `surface.py`): **`facet`**, the default and the one committed under `public/models/`, builds at the lower detail level (ten-sided rounds, single chamfers), shades every face flat, exports no normals (the loaders give each triangle its own) and bakes only a 512 px detail map of softened ambient occlusion and a slight shift of shade from part to part (`PART_JITTER`), so a wall of separate stones or a roof of separate shingles varies stone to stone; `clean` is the same colours shaded smooth at the higher detail level; `painted` is the third pass (procedural surfaces and a normal map). What the textures faked is modelled instead: `kit.shingles` lays a pitched roof shingle by shingle in staggered, lapped courses; `castle.py` builds spires and pyramid roofs course by course (`_courses`), stands dressed stones proud of every wall face and round every tower (`blocks`, `ring_blocks`) and paves the yard (`flagstones`). Scenery: rock clusters with a tuft, woollier sheep with a tail, five-stalk wheat sheaves, a third crag and boulders round each peak, stones and tufts on the hill terraces. The whole piece set is about 5 MB instead of 16.
- **Less on the tiles, more variety in the hay (December 2026).** The windmill, the kiln (with its fire and smoke) and the gull were removed to cut what moves on Medium and High (docs/phase15.md §7). Fields gained three hay kinds built by `props.py`: `stook`, `haystack` and `hayBale`, so no two fields stack their hay the same way. The scenery set is now 27 kinds.
- **Every piece in three designs (December 2026).** The paragraphs above describe the first Blender set. The settlement, city forms, knights, road, ship and barbarian ship were since rebuilt from scratch as miniatures on round bases, three designs each, chosen under Settings → Pieces; the knights' first design is the original Meshy figures coloured by shell. `castle.py` and the single-design scripts for the city forms are gone; `figure.py` remains for the robber and the merchant and `shipkit.py` for the pirate. See docs/phase15.md §8.
