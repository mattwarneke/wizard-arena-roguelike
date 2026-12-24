import { TICK_RATE } from "../sim/config";

/** How close a spell is to being usable again, `tick` being the game's time in ticks. */
export function readiness(tick: number, readyAt: number, cooldown: number): { ready: boolean; seconds: number; share: number } {
  const seconds = Math.max(readyAt - tick, 0) / TICK_RATE;
  return { ready: seconds === 0, seconds, share: Math.min(seconds / cooldown, 1) };
}
