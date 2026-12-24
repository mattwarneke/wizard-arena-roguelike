/** Simulation steps per second. Rendering runs independently of this. */
export const TICK_RATE = 60;

/** Distances are metres, times are seconds. All values are first guesses to tune by feel. */
export const balance = {
  /** Past `safeRadius` the ground burns, taking `burn` health a second. `radius` is a solid edge. */
  arena: {
    safeRadius: 8,
    radius: 10.5,
    burn: 15,
    /** One in each quadrant, with clear lanes across the middle. */
    pillars: [
      { x: 3.5, y: 3.5, radius: 0.65 },
      { x: -3.5, y: 3.5, radius: 0.65 },
      { x: -3.5, y: -3.5, radius: 0.65 },
      { x: 3.5, y: -3.5, radius: 0.65 },
    ],
    /** Hitting a pillar faster than this, in metres a second, counts as a slam. */
    slamSpeed: 3,
  },
  /** `size` is how easy a wizard is to hit; `body` is the slimmer part that bumps into pillars. */
  wizard: { health: 100, size: 0.45, body: 0.35, speed: 4.2, acceleration: 38, castingSpeed: 0.45, returnAfter: 1.8 },
  fireball: {
    windUp: 0.2,
    recovery: 0.2,
    cooldown: 0.55,
    speed: 7,
    range: 11,
    startDistance: 0.8,
    size: 0.5,
    /** Smaller than `size`, so shots do not snag on pillars they seem to miss. */
    core: 0.3,
    damage: 16,
  },
  /**
   * A hit launches at `least` metres a second on a fresh wizard, rising to `most` as health
   * runs out. With no steering, the slide covers about launch speed / friction metres.
   */
  knockback: { least: 11, most: 28, friction: 2.6, steering: 0.4 },
};
