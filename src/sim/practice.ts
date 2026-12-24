import type { Command, World } from "./world";

/** Walks back to its starting spot and never attacks. It uses the same commands as a player. */
export function practiceTarget(world: World, id: number): Command {
  const self = world.wizards.find((wizard) => wizard.id === id)!;
  const rival = world.wizards.find((wizard) => wizard.id !== id);
  return {
    // Shorter steps near the spot, so it settles instead of jittering.
    move: { x: (self.home.x - self.position.x) * 2, y: (self.home.y - self.position.y) * 2 },
    aim: { ...(rival ?? self).position },
    cast: false,
  };
}
