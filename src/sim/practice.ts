import { wayAround } from "./steer";
import type { Command, World } from "./world";

/** Takes each hit in full, then walks back to its starting spot. Never attacks. It uses the same commands as a player. */
export function practiceTarget(world: World, id: number): Command {
  const self = world.wizards.find((wizard) => wizard.id === id)!;
  const rival = world.wizards.find((wizard) => wizard.id !== id);
  const sliding = Math.hypot(self.push.x, self.push.y) > 0.5;
  const next = wayAround(self.position, self.home, world.pillars);
  return {
    // Shorter steps near the spot, so it settles instead of jittering.
    move: sliding
      ? { x: 0, y: 0 }
      : { x: (next.x - self.position.x) * 2, y: (next.y - self.position.y) * 2 },
    aim: { ...(rival ?? self).position },
    cast: null,
    dodge: false,
  };
}
