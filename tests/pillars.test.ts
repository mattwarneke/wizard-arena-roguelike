import { expect, test } from "vitest";
import { balance, TICK_RATE } from "../src/sim/config";
import { practiceTarget } from "../src/sim/practice";
import { advance, createWorld, type Command, type GameEvent, type Pillar, type Vector, type World } from "../src/sim/world";

const still: Command = { move: { x: 0, y: 0 }, aim: { x: 6, y: 0 }, cast: null, dodge: false };
const rock: Pillar = { x: 0, y: 0, radius: 0.6 };
const { body } = balance.wizard;
const gap = (from: Vector, pillar: Pillar) => Math.hypot(from.x - pillar.x, from.y - pillar.y);

function run(world: World, seconds: number, first: Partial<Command> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++)
    events.push(...advance(world, new Map([[1, { ...still, ...first }]])));
  return events;
}
const count = (events: GameEvent[], type: GameEvent["type"]) => events.filter((event) => event.type === type).length;

test("a pillar stops someone walking straight at it", () => {
  const world = createWorld([{ x: -2, y: 0 }], [rock]);
  run(world, 2, { move: { x: 1, y: 0 } });
  expect(world.wizards[0]!.position.x).toBeCloseTo(-(rock.radius + body));
});

test("walking into a pillar's side slides around it", () => {
  const world = createWorld([{ x: -2, y: 0.4 }], [rock]);
  run(world, 2, { move: { x: 1, y: 0 } });
  expect(world.wizards[0]!.position.x).toBeGreaterThan(1);
});

test("a pillar blocks a fireball, so hiding behind one works", () => {
  const world = createWorld([{ x: -3, y: 0 }, { x: 1.2, y: 0 }], [rock]);
  const events = [...run(world, 1 / TICK_RATE, { cast: "fireball" }), ...run(world, 2)];
  expect(count(events, "fireballBlocked")).toBe(1);
  expect(count(events, "wizardHit")).toBe(0);
  expect(world.fireballs).toHaveLength(0);
});

test("a fireball cannot start on the far side of a pillar", () => {
  const thin: Pillar = { x: 0, y: 0, radius: 0.25 };
  const world = createWorld([{ x: -(thin.radius + body), y: 0 }, { x: 1.5, y: 0 }], [thin]);
  const events = [...run(world, 1 / TICK_RATE, { cast: "fireball" }), ...run(world, 1)];
  expect(count(events, "wizardHit")).toBe(0);
});

test("being knocked into a pillar stops the slide with one slam", () => {
  const world = createWorld([{ x: -2, y: 0 }], [rock]);
  world.wizards[0]!.push = { x: balance.knockback.most, y: 0 };
  const events = run(world, 1);
  expect(count(events, "wizardSlammed")).toBe(1);
  expect(world.wizards[0]!.push).toEqual({ x: 0, y: 0 });
  expect(world.wizards[0]!.position.x).toBeLessThan(0);
});

test("a glancing knock carries on past the pillar", () => {
  const world = createWorld([{ x: -2, y: 0.7 }], [rock]);
  world.wizards[0]!.push = { x: balance.knockback.most, y: 0 };
  run(world, 2);
  expect(world.wizards[0]!.position.x).toBeGreaterThan(1.5);
});

test("nobody is ever left inside a pillar", () => {
  for (let step = 0; step < 24; step++) {
    const angle = (step / 24) * Math.PI * 2;
    const world = createWorld([{ x: Math.cos(angle) * 2, y: Math.sin(angle) * 2 }], [rock]);
    world.wizards[0]!.push = { x: -Math.cos(angle + 0.1) * 21, y: -Math.sin(angle + 0.1) * 21 };
    for (let i = 0; i < TICK_RATE; i++) {
      run(world, 1 / TICK_RATE);
      expect(gap(world.wizards[0]!.position, rock)).toBeGreaterThan(rock.radius + body - 0.001);
    }
  }
});

test("the practice target finds its way home around the pillars", () => {
  const home = { x: 2.5, y: 0 };
  const reach = balance.arena.safeRadius - 0.1;
  for (let step = 0; step < 36; step++) {
    const angle = (step / 36) * Math.PI * 2;
    const world = createWorld([{ x: 0, y: 0 }, home], balance.arena.pillars);
    const target = world.wizards[1]!;
    target.position = { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
    for (let i = 0; i < 4 * TICK_RATE; i++) advance(world, new Map([[2, practiceTarget(world, 2)]]));
    expect(gap(target.position, { ...home, radius: 0 }), `from ${step * 10} degrees`).toBeLessThan(0.1);
  }
});

test("the arena leaves room to move and shoot between pillars", () => {
  const { pillars, safeRadius } = balance.arena;
  const room = (body + balance.fireball.size) * 2;
  pillars.forEach((pillar, index) => {
    expect(safeRadius - Math.hypot(pillar.x, pillar.y) - pillar.radius).toBeGreaterThan(body * 2);
    for (const other of pillars.slice(index + 1))
      expect(gap(pillar, other) - pillar.radius - other.radius).toBeGreaterThan(room);
  });
});
