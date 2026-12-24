import { expect, test } from "vitest";
import { Bot, skills, type Level } from "../src/sim/bot";
import { balance, TICK_RATE } from "../src/sim/config";
import { createRandom } from "../src/sim/random";
import { advance, createWorld, duelResult, type Command, type Pillar, type World } from "../src/sim/world";
import { playDuel } from "./arena-match";

const still: Command = { move: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, cast: null, dodge: false };
const makeBot = (level: Level, seed = 1) => new Bot(2, skills[level], createRandom(seed));
const duel = (pillars: readonly Pillar[] = []): World => createWorld([{ x: -4, y: 0 }, { x: 4, y: 0 }], pillars, "duel");

test("a bot cannot react to a shot before its reaction time", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    const [quiet, attacked] = [duel(), duel()];
    const [first, second] = [makeBot(level), makeBot(level)];
    const incoming = { id: 99, owner: 1, position: { x: 1, y: 0 }, direction: { x: 1, y: 0 }, travelled: 0 };
    const both = () => {
      expect(second.decide(attacked)).toEqual(first.decide(quiet));
      quiet.tick++;
      attacked.tick++;
    };
    for (let i = 0; i < TICK_RATE; i++) both();
    attacked.fireballs.push(incoming);
    const reaction = Math.floor(skills[level].reaction * TICK_RATE);
    for (let i = 0; i < reaction; i++) both();
  }
});

test("a bot never wastes a fireball on a pillar, but lobs over it", () => {
  const world = duel([{ x: 0, y: 0, radius: 1 }]);
  const bot = makeBot("easy");
  const casts = new Set<string>();
  for (let i = 0; i < 5 * TICK_RATE; i++) {
    const { cast } = bot.decide(world);
    if (cast) casts.add(cast);
    world.tick++;
  }
  expect([...casts]).toEqual(["lob"]);
});

test("a bot comes round a pillar to find someone hiding", () => {
  const world = duel([{ x: 0, y: 0, radius: 1 }]);
  const bot = makeBot("medium");
  let shot = false;
  for (let i = 0; i < 6 * TICK_RATE && !shot; i++) {
    const command = bot.decide(world);
    shot = command.cast === "fireball";
    advance(world, new Map([[2, command]]));
  }
  expect(shot).toBe(true);
});

test("a bot does not wander into the fire on its own", () => {
  for (const level of ["easy", "medium", "hard"] as const)
    for (let seed = 1; seed <= 5; seed++) {
      const world = duel(balance.arena.pillars);
      world.wizards[0]!.position = { x: -8.5, y: 0 };
      const bot = makeBot(level, seed);
      for (let i = 0; i < 20 * TICK_RATE; i++) advance(world, new Map([[2, { ...bot.decide(world), cast: null }]]));
      expect(world.wizards[1]!.health).toBe(balance.wizard.health);
    }
});

test("even an easy bot beats someone who does nothing", () => {
  const world = duel(balance.arena.pillars);
  const bot = makeBot("easy");
  while (!duelResult(world) && world.tick < 90 * TICK_RATE) advance(world, new Map([[1, still], [2, bot.decide(world)]]));
  expect(duelResult(world)).toEqual({ winner: 2 });
});

/** Wins for the stronger level, swapping sides so neither gets the better start. */
function wins(stronger: Level, weaker: Level, rounds = 40): number {
  let won = 0;
  for (let seed = 1; seed <= rounds; seed++) {
    const swap = seed % 2 === 0;
    const { winner } = swap ? playDuel(weaker, stronger, seed) : playDuel(stronger, weaker, seed);
    if (winner === (swap ? 2 : 1)) won++;
  }
  return won / rounds;
}

test("each level is clearly tougher than the one below", () => {
  expect(wins("medium", "easy")).toBeGreaterThan(0.6);
  expect(wins("hard", "medium")).toBeGreaterThan(0.55);
  expect(wins("hard", "easy")).toBeGreaterThan(0.7);
});

test("the hard bot still misses most of its shots, so it can be beaten", () => {
  let shots = 0;
  let hits = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const round = playDuel("hard", "hard", seed);
    shots += round.shots;
    hits += round.hits;
  }
  expect(hits / shots).toBeLessThan(0.4);
});

test("rounds end instead of stalling", () => {
  for (let seed = 1; seed <= 200; seed++)
    expect(playDuel("medium", "medium", seed).seconds, `seed ${seed}`).toBeLessThan(150);
});

test("the same seed plays the same duel", () => {
  expect(playDuel("hard", "medium", 7)).toEqual(playDuel("hard", "medium", 7));
});
