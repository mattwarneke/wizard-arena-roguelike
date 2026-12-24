/** Simulation steps per second. Rendering runs independently of this. */
export const TICK_RATE = 60;

/** Distances are metres, times are seconds. All values are first guesses to tune by feel. */
export const balance = {
  /** Past `safeRadius` the ground burns, taking `burn` health a second. `radius` is a solid edge. */
  arena: {
    safeRadius: 9,
    radius: 11.5,
    burn: 15,
    /** One in each quadrant, with clear lanes across the middle. */
    pillars: [
      { x: 4, y: 4, radius: 0.65 },
      { x: -4, y: 4, radius: 0.65 },
      { x: -4, y: -4, radius: 0.65 },
      { x: 4, y: -4, radius: 0.65 },
    ],
    /** Hitting a pillar faster than this, in metres a second, counts as a slam. */
    slamSpeed: 3,
  },
  /**
   * Shots hit within `size` of a line running `tall` metres up the screen from the feet, so
   * hits match the drawn body. `body` is the slimmer part that bumps into pillars.
   */
  wizard: { health: 100, size: 0.4, tall: 0.6, body: 0.35, speed: 4.2, acceleration: 38, castingSpeed: 0.45, returnAfter: 1.8 },
  /** A quick dash. Nothing hits you during it, but a wasted one leaves you open until it is back. */
  dodge: { distance: 2.6, seconds: 0.16, cooldown: 2.5 },
  fireball: {
    windUp: 0.2,
    recovery: 0.2,
    cooldown: 1.1,
    /** Slow enough to see and sidestep from most of the arena away. A test holds us to that. */
    speed: 7.5,
    range: 11,
    startDistance: 1,
    size: 0.6,
    /** Smaller than `size`, so shots do not snag on pillars they seem to miss. */
    core: 0.45,
    damage: 16,
  },
  /** Flies over pillars and bursts where it lands, throwing everyone nearby outward. */
  lob: {
    windUp: 0.25,
    recovery: 0.2,
    cooldown: 4,
    /** Seconds in the air, however far it goes. The mark shows for all of it. */
    flight: 1,
    range: 9,
    radius: 1.6,
    damage: 14,
    /** Share of the usual knockback. */
    force: 0.85,
    /** The ground it leaves alight, and the health a second that takes from anyone, thrower included. */
    fire: { seconds: 2.5, burn: 12 },
  },
  /**
   * A hit launches at `least` metres a second on a fresh wizard, rising to `most` as health
   * runs out. With no steering, the slide covers about launch speed / friction metres.
   */
  knockback: { least: 8, most: 19, friction: 2.6, steering: 0.4 },
};
