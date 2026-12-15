# Card art and the HUD pass (Phase 15, HUD thread)

The cards, the hand tray, the player banners and the bank piles beside the
board. Everything is original SVG drawn in code; nothing is loaded and no
commercial card art is referenced.

## 1. The frame (`apps/web/src/components/cardArt/frame.tsx`)

* A card is 100 × 140 user units (1 : 1.4). Border gradient, a gilt inner
  rule, an illustrated window, two gilt studs and a ribbon title plate.
* Scenes draw in a 100 × 124 box. The full card places it at
  `translate(7 7) scale(0.86)`; under `MINI_BELOW` (60 px wide) the title
  plate goes and the scene fills the face (`translate(-2.42 5) scale(1.0484)`).
* Frame colours: resources walnut; commodities and progress cards a dark
  shade of the commodity / track colour (cloth purple, coin bronze, paper
  teal); development cards crimson.
* Gradient ids are `useId()` passed through `safeId`, so any number of cards
  can share a page.
* Trigonometry goes through `cos`/`sin` in `kit.ts` (rounded to four places):
  `Math.cos` can differ in the last bit between Node and the browser, which
  broke hydration of the ray and wreath paths.

## 2. Resources (`cardArt/resources.tsx`)

| Card | Backdrop | Subject |
| --- | --- | --- |
| Wood | three depths of pines, light shafts, mossy ground | a pyramid of six cut logs, end grain with rings |
| Clay | terraced clay hills, a kiln with smoke | a stack of six fired bricks |
| Wool | fenced pasture, clouds, distant flock | one big sheep, flowers and tufts |
| Grain | harvest field at sunset, windmill | a tied sheaf of seven wheat stalks |
| Ore | snow-capped peaks | a faceted ore chunk with gold veins and crystals |

## 3. Commodities

| Card | Backdrop | Subject |
| --- | --- | --- |
| Paper | scriptorium with a window and shelves | an unrolled scroll with an illuminated capital, seal, quill and inkwell |
| Cloth | weaver's loom with cloth on it | a folded length of fine undyed cloth, one end draped with a fringed hem |
| Coin | lamplit treasury arch | coin stacks and a struck crown coin |

## 4. Development cards (`cardArt/dev.tsx`)

Knight (great helm over a shield and crossed swords before a castle at dusk),
Victory point (the victory emblem of §9, radiant), Road
building (signpost, shovel and milestone on a cobbled road), Invention (a
brass armillary sphere and gear), Monopoly (a market balance weighed down
with coins, a money bag, two stalls).

## 5. Progress cards (`cardArt/progress.tsx`)

A backdrop per track (trade: a harbour; politics: a throne hall; science: a
workshop) and a gilt medallion with the card's own emblem (25 glyphs). Point
cards (Constitution, Printer) carry the victory emblem (§9) in the corner.

**War cards** (Banner & Blade: Mercenaries, Ceasefire, Sappers, Ransom) sit in
the politics deck but wear an iron frame and a camp-at-dusk backdrop.
`ProgressCardFace` recognises them by id (`isWarCard`) before the engine's
track lookup, and `PROGRESS_GLYPHS` is looked up by string, so they draw as
soon as the engine deals them; no change is needed here when the module lands. **A new track** (the planned
war track of the PvP expansion) needs one entry in `TRACK_BACKDROP`, one in
`TRACK_FRAME` (`components/cards.tsx`) and a glyph per card in `G`.

## 6. The tray and the Cards panel

* The tray (`hud/ResourceTray.tsx`) shows your hand as 46 px cards on a walnut
  rail with a gilt lip, one pile per kind: a gilt count badge, card edges
  behind a pile of two or more, empty piles greyed out, commodities after a
  thin divider. Clickable piles (composing a trade) lift on hover.
* The Cards panel (`hud/CardsPanel.tsx`) shows development or progress cards
  as 84 px faces with their title; the face is the button. Playable cards say
  "Play" and lift; the rest dim and say why. Point cards stay bright.

## 7. Player banners

`hud/PlayerBanner.tsx` + `.hud-banner` in `styles/hud.css`: a walnut plaque
with a player-colour cap, a round portrait medallion in a player-colour and
gilt ring, victory points on a gilt shield at the portrait's shoulder (no
longer over the face), a glossy name ribbon in the display face, and stat
chips (glyph then numeral). The acting player's plaque and portrait glow.
Stat glyphs are painted (`hud/icons/stat.tsx`: road in the player colour,
crossed swords, helm, shield, card back, fanned hand); the rail keeps the
monochrome set.

## 8. Bank piles on the table

`board/props/BankDecks.tsx` draws each pile as up to nine hand-stacked card
layers with the illustrated face on top, rendered once per card to a canvas
texture (`board/props/cardTexture.tsx`); the decks show the card back. Card
size follows the pile spacing (`bankLayout`: 0.8 for the base game's five
piles, the old spacing under Crown & Castle's eight). An empty pile keeps a
faint face so the layout holds.

## 9. The victory emblem

`cardArt/emblems.tsx` `crownWreath`: a gold crown in a laurel wreath. It is
the one mark for points: the Victory point card, the corner of Constitution
and Printer, and the banner's point badge (`VictoryEmblem crown="top"`: the
wreath round the number with a small crown on its rim).

## 10. Award cards (`cardArt/awards.tsx`, `AwardCardFace`)

Green-framed title cards: Longest Road (a road winding to a far castle),
Largest Army (helmed knights under spears and a banner), Harbormaster (a
ship's wheel before a lighthouse) and Battle Honour (a medal with crossed
swords, for Banner & Blade). A held title hangs from its holder's banner as a
26 px card (`.hud-awards`); hover or focus shows the full card and what it is
worth (`HUD_COPY.awards`). The Harbormaster card replaces the old text chip
and keeps its test id.

## 11. The improvement book (`cardArt/book.tsx`, `ImprovementBook`)

Each player's city improvement chart is a ring-bound flip book: a leather
cover in the player's colour, the name band, and a column of five flip pages
per track. A reached page is turned to its coloured side with a turned
corner; page 3 (the ability) has a gilt edge and star; a crown medallion sits
over a track whose metropolis the player holds. The same SVG is the texture
of the card on the table (`improvementBookTexture`) and heads the improvement
sheet. `improvementCardTexture` in `board3d/textures.ts` is no longer used.

## 12. Hover descriptions

Hovering or focusing a pile in the tray shows the card's name, how many you
hold, where it comes from and what it pays for (`HUD_COPY.cards`). A card in
the Cards panel shows its effect and, when it cannot be played, why. Tray
piles use `aria-disabled` instead of `disabled` so they still take hover and
focus; disabled card tiles pass hover to a wrapper.
