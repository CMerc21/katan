"use client";

/**
 * The bank on the table (docs/phase12.md §7, docs/card-art.md §8): one pile
 * per resource (and per commodity under Crown & Castle) whose height follows
 * the count, its top card showing the same illustrated face as the HUD, plus
 * the development deck or the three progress decks face down. Hover a stack for
 * its count; the deck shows its count as a small label so the bank is
 * readable at a glance. Replaces the "bank 53" chip.
 */

import { Html } from "@react-three/drei";
import { useState } from "react";
import type { Texture } from "three";
import { COMMODITIES, RESOURCES, type Commodity, type Resource } from "@katan/engine";
import type { RedactedState } from "@/driver/types";
import { INTERACTION_LAYER } from "@/board3d/Interaction";
import type { Bounds } from "@/board3d/layout3d";
import { cardLabel } from "@/game/labels";
import { cardBackTexture, cardFaceTexture } from "./cardTexture";
import { bankLayout } from "./layout";

/** Card size follows the pile spacing, at the faces' 1 : 1.4. */
function cardSize(step: number): { w: number; d: number } {
  const d = step * 0.92;
  return { w: d / 1.4, d };
}
const CARD_H = 0.012;
/** At most this many card edges are drawn; the pile's height still follows the count up to 25. */
const MAX_LAYERS = 9;
const EDGE = "#5b3b24";

/** A small fixed wobble per layer so a pile looks stacked by hand, not extruded. */
function wobble(i: number): { dx: number; dz: number; rot: number } {
  const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  const r = s - Math.floor(s);
  const t = Math.sin(i * 78.233 + 1.7) * 12543.13;
  const q = t - Math.floor(t);
  return { dx: (r - 0.5) * 0.03, dz: (q - 0.5) * 0.03, rot: (r - 0.5) * 0.09 };
}

function Stack({ x, z, count, texture, label, testId, size }: { x: number; z: number; count: number; texture: Texture; label: string; testId?: string; size: { w: number; d: number } }) {
  const CARD_W = size.w;
  const CARD_D = size.d;
  const [hover, setHover] = useState(false);
  const h = Math.max(CARD_H, Math.min(count, 25) * CARD_H);
  const layers = Math.min(count, MAX_LAYERS);
  const layerH = layers > 0 ? h / layers : CARD_H;
  const top = wobble(layers);
  return (
    <group position={[x, 0, z]}>
      {/* The hover target: an invisible box the size of the pile. */}
      <mesh position={[0, h / 2 + 0.005, 0]} layers={INTERACTION_LAYER} onPointerOver={(e) => (e.stopPropagation(), setHover(true))} onPointerOut={() => setHover(false)} name={`bank:${label}`}>
        <boxGeometry args={[CARD_W, h, CARD_D]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {Array.from({ length: layers }, (_, i) => {
        const w = wobble(i);
        return (
          <mesh key={i} position={[w.dx, layerH * (i + 0.5) + 0.004, w.dz]} rotation={[0, w.rot, 0]} castShadow={i === layers - 1} receiveShadow>
            <boxGeometry args={[CARD_W, layerH * 0.9, CARD_D]} />
            <meshStandardMaterial color={i % 2 ? EDGE : "#e9dcc0"} roughness={0.85} />
          </mesh>
        );
      })}
      <mesh position={[top.dx * 0.5, h + 0.007, top.dz * 0.5]} rotation={[-Math.PI / 2, 0, top.rot * 0.5]}>
        <planeGeometry args={[CARD_W, CARD_D]} />
        <meshStandardMaterial map={texture} roughness={0.7} transparent opacity={count === 0 ? 0.28 : 1} />
      </mesh>
      {hover && (
        <Html position={[0, h + 0.3, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <span className="hud-scene-pill" data-testid={testId ? `${testId}-tip` : undefined}>
            {label} <b>{count}</b>
          </span>
        </Html>
      )}
    </group>
  );
}

export function BankDecks({ view, bounds }: { view: RedactedState; bounds: Bounds }) {
  const crown = view.scenario?.crown === true;
  const cards: (Resource | Commodity)[] = crown ? [...RESOURCES, ...COMMODITIES] : [...RESOURCES];
  const layout = bankLayout(bounds, cards.length);
  const size = cardSize(layout.step);
  const CARD_W = size.w;
  const CARD_D = size.d;
  const stock = (k: Resource | Commodity): number => (k === "cloth" || k === "coin" || k === "paper" ? (view.crown?.bank[k] ?? 0) : view.bank[k]);
  const deckCount = crown && view.crown ? view.crown.decks.trade + view.crown.decks.politics + view.crown.decks.science : view.devDeck.count;
  const deckTitle = crown && view.crown ? `Progress decks: ${view.crown.decks.trade} trade, ${view.crown.decks.politics} politics, ${view.crown.decks.science} science` : `Development deck: ${deckCount} cards`;
  const matLength = (cards.length - 1) * layout.step + CARD_D + 1.0;
  const matZ = layout.origin.z + ((cards.length - 1) * layout.step) / 2 + 0.25;
  return (
    <group name="bank">
      {/* The mat: a dark leather slab a little wider than the cards, running from the first stack past the deck. */}
      <mesh position={[layout.origin.x, 0.008, matZ]} receiveShadow name="bank-mat">
        <boxGeometry args={[CARD_W + 0.5, 0.016, matLength + 0.4]} />
        <meshStandardMaterial color="#4a2f1c" roughness={0.95} flatShading />
      </mesh>
      <Html position={[layout.origin.x, 0.3, layout.origin.z - CARD_D / 2 - 0.35]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <span className="hud-scene-pill" data-testid="bank-label">
          Bank
        </span>
      </Html>
      {cards.map((k, i) => (
        <Stack key={k} x={layout.origin.x} z={layout.origin.z + i * layout.step} count={stock(k)} texture={cardFaceTexture(k)} label={cardLabel(k)} testId={`bank-${k}`} size={size} />
      ))}
      {crown && view.crown ? (
        (["trade", "politics", "science"] as const).map((t, i) => (
          <Stack key={t} x={layout.deck.x + (i - 1) * 0.5} z={layout.deck.z} count={view.crown!.decks[t]} texture={cardBackTexture()} label={`${t[0]!.toUpperCase()}${t.slice(1)} deck`} size={{ w: size.w * 0.85, d: size.d * 0.85 }} />
        ))
      ) : (
        <Stack x={layout.deck.x} z={layout.deck.z} count={view.devDeck.count} texture={cardBackTexture()} label="Development deck" size={size} />
      )}
      <Html position={[layout.deck.x, 0.5, layout.deck.z + 0.45]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <span className="hud-scene-pill" title={deckTitle} aria-label={deckTitle}>
          <b data-testid="deck-count">{deckCount}</b>
        </span>
      </Html>
    </group>
  );
}
