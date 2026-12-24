import { expect, test } from "vitest";
import { balance, TICK_RATE } from "../src/sim/config";
import { advance, createWorld, type Command, type GameEvent, type World } from "../src/sim/world";

const still: Command = { move: { x: 0, y: 0 }, aim: { x: 5, y: 0 }, cast: null, dodge: false };
const { dodge, wizard, knockback } = balance;

function run(world: World, seconds: number, first: Partial<Command> = {}, second: Partial<Command> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++)
    events.push(...advance(world, new Map([[1, { ...still, ...first }], [2, { ...still, ...second }]])));
  return events;
}
const tap = (world: World, command: Partial<Command> = {}) => run(world, 1 / TICK_RATE, { ...command, dodge: true });

test("a dodge covers its distance quickly, the way you are walking", () => {
  const world = createWorld();
  tap(world, { move: { x: 0, y: -1 } });
  run(world, dodge.seconds, { move: { x: 0, y: -1 } });
  expect(world.wizards[0]!.position.x).toBeCloseTo(0);
  expect(-world.wizards[0]!.position.y).toBeGreaterThan(dodge.distance - 0.1);
  expect(-world.wizards[0]!.position.y).toBeLessThan(dodge.distance + 0.3);
});

test("standing still, a dodge goes toward the cursor", () => {
  const world = createWorld();
  tap(world, { aim: { x: -5, y: 0 } });
  run(world, dodge.seconds);
  expect(world.wizards[0]!.position.x).toBeLessThan(-2);
});

test("a dodge goes only as far as it should, then walking speed returns", () => {
  const world = createWorld();
  tap(world, { move: { x: 1, y: 0 } });
  run(world, 0.5, { move: { x: 1, y: 0 } });
  expect(Math.hypot(world.wizards[0]!.velocity.x, world.wizards[0]!.velocity.y)).toBeCloseTo(wizard.speed);
});

test("holding the key cannot beat the cooldown", () => {
  const events = run(createWorld(), dodge.cooldown * 2 - 0.05, { dodge: true });
  expect(events.filter((event) => event.type === "wizardDodged")).toHaveLength(2);
});

/** A fireball about to touch wizard 2, who then sends `second` for one tick. */
function shotAtClose(second: Partial<Command>, wait = 0): GameEvent[] {
  const world = createWorld([{ x: -8, y: 0 }, { x: 0, y: 0 }]);
  world.wizards[1]!.dodgeReadyAt = wait;
  world.fireballs.push({ id: 90, owner: 1, position: { x: -1.3, y: 0 }, direction: { x: 1, y: 0 }, travelled: 0 });
  return [...run(world, 1 / TICK_RATE, {}, second), ...run(world, 0.6)];
}
const wasHit = (events: GameEvent[]) => events.some((event) => event.type === "wizardHit");

test("a well-timed dodge goes right through a fireball", () => {
  expect(wasHit(shotAtClose({}))).toBe(true);
  expect(wasHit(shotAtClose({ dodge: true, move: { x: -1, y: 0 } }))).toBe(false);
});

test("a wasted dodge can be punished", () => {
  expect(wasHit(shotAtClose({ dodge: true, move: { x: 0, y: 1 } }, 60))).toBe(true);
});

test("a dodge cannot pass through a pillar", () => {
  const world = createWorld([{ x: -1.5, y: 0 }], [{ x: 0, y: 0, radius: 0.4 }]);
  tap(world, { move: { x: 1, y: 0 } });
  run(world, 0.5);
  expect(world.wizards[0]!.position.x).toBeLessThan(0);
});

test("dodging against a slide softens it without cancelling it", () => {
  const slide = (dodging: boolean) => {
    const world = createWorld();
    world.wizards[0]!.push = { x: knockback.most, y: 0 };
    run(world, 1 / TICK_RATE, { dodge: dodging, move: { x: -1, y: 0 } });
    run(world, 2);
    return world.wizards[0]!.position.x;
  };
  expect(slide(true)).toBeLessThan(slide(false) - 2);
  expect(slide(true)).toBeGreaterThan(2);
});

test("dodging out of a wind-up drops the spell and gives it back", () => {
  const world = createWorld();
  run(world, 0.1, { cast: "lob" });
  tap(world);
  run(world, 0.3);
  expect(world.lobs).toHaveLength(0);
  run(world, 0.05, { cast: "lob" });
  expect(world.wizards[0]!.casting?.spell).toBe("lob");
});
