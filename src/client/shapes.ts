import { Graphics } from "pixi.js";
import type { Vector } from "../sim/world";
import type { Colour } from "./art";

/** Hand height in metres: magic is drawn this far above the ground it really travels over. */
export const handHeight = 0.65;
export const glow: Record<Colour, number> = { red: 0xff8a2a, blue: 0x5fd8ff, green: 0x8cf26a, pink: 0xff7ad8 };

/** Shapes drawn in centimetres: curves turn blocky when drawn in whole metres. */
export const smooth = () => new Graphics({ scale: 0.01 });

export const between = (from: Vector, to: Vector, blend: number): Vector => ({
  x: from.x + (to.x - from.x) * blend,
  y: from.y + (to.y - from.y) * blend,
});
