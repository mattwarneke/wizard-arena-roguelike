import { balance } from "./config";
import type { Pillar, Vector } from "./world";

/** How much clear space to leave when walking round a pillar. */
const margin = 0.15;

/** True when something `width` metres either side of centre can travel straight there. */
export function isClear(from: Vector, to: Vector, pillars: readonly Pillar[], width: number): boolean {
  const line = { x: to.x - from.x, y: to.y - from.y };
  const length = Math.hypot(line.x, line.y);
  return pillars.every((pillar) => {
    const offset = { x: pillar.x - from.x, y: pillar.y - from.y };
    const share = length === 0 ? 0 : (offset.x * line.x + offset.y * line.y) / length ** 2;
    const nearest = Math.max(0, Math.min(1, share));
    return Math.hypot(offset.x - line.x * nearest, offset.y - line.y * nearest) >= pillar.radius + width;
  });
}

/** The next point to walk toward to reach `to`, stepping round any pillar in the way. */
export function wayAround(from: Vector, to: Vector, pillars: readonly Pillar[]): Vector {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  if (distance < 0.01) return to;
  const ahead = { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance };
  let way = to;
  let nearest = distance;
  for (const pillar of pillars) {
    const offset = { x: pillar.x - from.x, y: pillar.y - from.y };
    const along = offset.x * ahead.x + offset.y * ahead.y;
    const aside = offset.x * -ahead.y + offset.y * ahead.x;
    const clear = pillar.radius + balance.wizard.body + margin;
    if (along <= 0 || along >= nearest || Math.abs(aside) >= clear) continue;
    nearest = along;
    // Pass on whichever side is already closer.
    const side = aside > 0 ? -1 : 1;
    way = {
      x: pillar.x - ahead.y * side * (clear + margin),
      y: pillar.y + ahead.x * side * (clear + margin),
    };
  }
  return way;
}
