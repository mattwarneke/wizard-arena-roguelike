/** Simulation steps per second. Rendering runs independently of this. */
export const TICK_RATE = 60;

/** Distances are metres, times are seconds. All values are first guesses to tune by feel. */
export const balance = {
  arena: { radius: 6.5 },
  wizard: { speed: 4.2, acceleration: 38, castingSpeed: 0.45 },
  fireball: { windUp: 0.2, recovery: 0.2, cooldown: 0.55, speed: 8.5, range: 8, startDistance: 0.55 },
};
