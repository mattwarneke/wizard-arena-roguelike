import { Container, Graphics } from "pixi.js";
import type { Pillar } from "../sim/world";
import { smooth } from "./shapes";

/** Light falls from the upper left, so each strip of stone is darker than the one before. */
const stone = [0x8d9490, 0xa3aaa3, 0x969d97, 0x7f8783, 0x69716f, 0x535b5b, 0x414848];
const outline = 0x1d2423;
const height = 118;
/** Circles on the ground look flattened from this camera. */
const squash = 0.5;

/** An old stone pillar, drawn entirely in code. Its base matches what players bump into. */
export function drawPillar(pillar: Pillar): Container {
  const base = pillar.radius * 100;
  const shaft = base * 0.78;
  const cap = base * 0.98;
  const shape = smooth();
  shape.ellipse(base * 0.25, base * 0.12, base * 1.25, base * 0.66).fill({ color: 0x000000, alpha: 0.3 });
  drum(shape, base, 0, 20);
  drum(shape, shaft, -14, height - 26);
  for (const [x, top, drop] of [[-0.35, 0.72, 16], [0.3, 0.45, 20], [-0.1, 0.25, 12]] as const)
    shape
      .moveTo(shaft * x, -height * top)
      .lineTo(shaft * (x + 0.12), -height * top + drop * 0.5)
      .lineTo(shaft * (x + 0.02), -height * top + drop)
      .stroke({ color: outline, width: 2.5, alpha: 0.55 });
  drum(shape, cap, -(height - 14), 18);
  const container = new Container({ children: [shape] });
  container.position.set(pillar.x, pillar.y);
  container.zIndex = pillar.y;
  return container;
}

/** One round block of stone, standing on `bottom`. */
function drum(shape: Graphics, radius: number, bottom: number, tall: number): void {
  const top = bottom - tall;
  const depth = radius * squash;
  shape.ellipse(0, bottom, radius + 3, depth + 3).rect(-radius - 3, top, radius * 2 + 6, tall).fill(outline);
  shape.ellipse(0, top, radius + 3, depth + 3).fill(outline);
  const width = (radius * 2) / stone.length;
  stone.forEach((colour, index) => {
    const left = -radius + index * width;
    const curve = (x: number) => depth * Math.sqrt(Math.max(1 - (x / radius) ** 2, 0));
    const right = left + width;
    shape.poly([left, top, right, top, right, bottom + curve(right), left, bottom + curve(left)]).fill(colour);
  });
  shape.ellipse(0, top, radius, depth).fill(0xb4bbb2);
  shape.ellipse(radius * 0.08, top + 1, radius * 0.72, depth * 0.7).fill(0xa4aba3);
}
