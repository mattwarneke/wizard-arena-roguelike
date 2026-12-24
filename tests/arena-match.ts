import { Bot, skills, type Level } from "../src/sim/bot";
import { balance, TICK_RATE } from "../src/sim/config";
import { createRandom } from "../src/sim/random";
import { advance, createWorld, duelResult } from "../src/sim/world";

/** Plays one bot-versus-bot duel. The winner is null for a draw or when time runs out. */
export function playDuel(first: Level, second: Level, seed: number, limit = 180) {
  const world = createWorld([{ x: -5, y: 0 }, { x: 5, y: 0 }], balance.arena.pillars, "duel");
  const bots = [first, second].map((level, index) => new Bot(index + 1, skills[level], createRandom(seed * 2 + index)));
  let shots = 0;
  let hits = 0;
  let burning = 0;
  while (!duelResult(world) && world.tick < limit * TICK_RATE) {
    const commands = new Map(bots.map((bot, index) => [index + 1, bot.decide(world)]));
    for (const event of advance(world, commands)) {
      if (event.type === "castStarted") shots++;
      if (event.type === "wizardHit") hits++;
    }
    for (const { position } of world.wizards) if (Math.hypot(position.x, position.y) > balance.arena.safeRadius) burning++;
  }
  return { winner: duelResult(world)?.winner ?? null, seconds: world.tick / TICK_RATE, shots, hits, burning: burning / TICK_RATE };
}
