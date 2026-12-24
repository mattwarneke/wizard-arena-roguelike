/** Simulation steps per second. Rendering runs independently of this. */
export const TICK_RATE = 60;

/** Distances are metres, times are seconds. All values are first guesses to tune by feel. */
export const balance = {
  /** Past `safeRadius` the ground burns, taking `burn` health a second. `radius` is a solid edge. */
  arena: { safeRadius: 5.5, radius: 7.5, burn: 15 },
  wizard: { health: 100, size: 0.45, speed: 4.2, acceleration: 38, castingSpeed: 0.45, returnAfter: 1.8 },
  fireball: {
    windUp: 0.2,
    recovery: 0.2,
    cooldown: 0.55,
    speed: 8.5,
    range: 8,
    startDistance: 0.55,
    size: 0.25,
    damage: 10,
  },
  /**
   * A hit launches at `least` metres a second on a fresh wizard, rising to `most` as health
   * runs out. With no steering, the slide covers about launch speed / friction metres.
   */
  knockback: { least: 6.5, most: 16, friction: 2.6, steering: 0.4 },
};
