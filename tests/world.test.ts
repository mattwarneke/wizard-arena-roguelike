import { expect, test } from "vitest";
import { balance, TICK_RATE } from "../src/sim/config";
import { advance, createWorld, type Command, type GameEvent, type World } from "../src/sim/world";

const still: Command = { move: { x: 0, y: 0 }, aim: { x: 5, y: 0 }, cast: null, dodge: false };

function run(world: World, seconds: number, command: Partial<Command>): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++)
    events.push(...advance(world, new Map([[1, { ...still, ...command }]])));
  return events;
}

test("the rules load without a browser", () => {
  expect("document" in globalThis).toBe(false);
});

test("walking diagonally is no faster than walking straight", () => {
  const world = createWorld();
  run(world, 1, { move: { x: 1, y: 1 } });
  const { x, y } = world.wizards[0]!.velocity;
  expect(Math.hypot(x, y)).toBeCloseTo(balance.wizard.speed);
});

test("a wizard stays inside the arena", () => {
  const world = createWorld();
  run(world, 5, { move: { x: 1, y: 0 } });
  expect(world.wizards[0]!.position.x).toBeCloseTo(balance.arena.radius);
});

test("a fireball leaves after the wind-up, not on the press", () => {
  const world = createWorld();
  run(world, balance.fireball.windUp / 2, { cast: "fireball" });
  expect(world.fireballs).toHaveLength(0);
  run(world, balance.fireball.windUp, {});
  expect(world.fireballs).toHaveLength(1);
});

test("a cast goes where the player aimed when they pressed", () => {
  const world = createWorld();
  run(world, 1 / TICK_RATE, { cast: "fireball", aim: { x: 0, y: -5 } });
  run(world, 0.5, { aim: { x: 5, y: 0 } });
  expect(world.fireballs[0]!.direction).toEqual({ x: 0, y: -1 });
});

test("aiming works on its own while moving the other way", () => {
  const world = createWorld();
  run(world, 0.5, { move: { x: -1, y: 0 }, aim: { x: 6, y: 0 } });
  expect(world.wizards[0]!.velocity.x).toBeLessThan(0);
  expect(world.wizards[0]!.aim.x).toBeCloseTo(1);
});

test("casting slows the wizard down", () => {
  const world = createWorld();
  run(world, 0.5, { move: { x: 1, y: 0 } });
  run(world, balance.fireball.windUp, { move: { x: 1, y: 0 }, cast: "fireball" });
  expect(world.wizards[0]!.velocity.x).toBeCloseTo(balance.wizard.speed * balance.wizard.castingSpeed);
});

test("holding the button respects the cooldown", () => {
  const events = run(createWorld(), balance.fireball.cooldown * 3 - 0.05, { cast: "fireball" });
  expect(events.filter((event) => event.type === "castStarted")).toHaveLength(3);
});

test("a fireball fades at the end of its range", () => {
  const world = createWorld();
  run(world, 1 / TICK_RATE, { cast: "fireball" });
  const events = run(world, balance.fireball.range / balance.fireball.speed + 1, {});
  expect(world.fireballs).toHaveLength(0);
  expect(events.some((event) => event.type === "fireballFaded")).toBe(true);
});

test("the same commands always give the same result", () => {
  const play = () => {
    const world = createWorld();
    run(world, 1, { move: { x: 1, y: 0.3 }, cast: "fireball" });
    return world;
  };
  expect(play()).toEqual(play());
});
