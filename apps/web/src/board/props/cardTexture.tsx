/**
 * Card faces as textures for the cards on the table (docs/card-art.md §8).
 * The same SVG the HUD draws is rendered to markup once per card, drawn onto
 * a canvas and cached, so a bank pile shows the very card you hold.
 */

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import type { Commodity, Resource } from "@katan/engine";
import { CardBack, CardFace } from "@/components/cards";

const cache = new Map<string, Texture>();

/** Raster size: the SVG is drawn at mini size (the picture fills the face) and scaled up crisp. */
const W = 256;
const H = 358;

function textureFrom(key: string, element: ReactElement): Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  const svg = renderToStaticMarkup(element).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ style="[^"]*"/, "");
  const img = new Image();
  img.onload = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, W, H);
    texture.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return texture;
}

export function cardFaceTexture(card: Resource | Commodity): Texture {
  return textureFrom(`face:${card}`, <CardFace card={card} size={50} />);
}

export function cardBackTexture(): Texture {
  return textureFrom("back", <CardBack size={50} />);
}
