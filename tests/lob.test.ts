import { expect, test } from "vitest";
import { Bot, skills } from "../src/sim/bot";
import { balance, TICK_RATE } from "../src/sim/config";
import { createRandom } from "../src/sim/random";
import { advance, createWorld, type Command, type GameEvent, type Vector, type World } from "../src/sim/world";

const still: Command = { move: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, cast: null, dodge: false };
const { lob, wizard } = balance;
const airTime = lob.windUp + lob.flight;

function run(world: World, seconds: number, first: Partial<Command> = {}, second: Partial<Command> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++)
    events.push(...advance(world, new Map([[1, { ...still, ...first }], [2, { ...still, ...second }]])));
  return events;
}
const throwAt = (world: World, aim: Vector) => run(world, 1 / TICK_RATE, { cast: "lob", aim });
const hits = (events: GameEvent[]) => events.filter((event) => event.type === "wizardHit").length;

test("a lob flies over a pillar to reach someone hiding", () => {
  const world = createWorld([{ x: -4, y: 0 }, { x: 1.2, y: 0 }], [{ x: 0, y: 0, radius: 0.7 }]);
  throwAt(world, { x: 1.2, y: 0 });
  expect(hits(run(world, airTime + 0.2))).toBe(1);
  expect(world.wizards[1]!.health).toBeLessThanOrEqual(wizard.health - lob.damage);
});

test("a lob throws people outward from where it lands", () => {
  const world = createWorld([{ x: -4, y: 0 }, { x: 1, y: 0 }]);
  throwAt(world, { x: 2, y: 0 });
  run(world, airTime + 1);
  // It landed beyond them, so they come back toward the thrower.
  expect(world.wizards[1]!.position.x).toBeLessThan(0);
});

test("only feet inside the mark are hit", () => {
  for (const [offset, expected] of [[lob.radius - 0.1, 1], [lob.radius + 0.1, 0]] as const) {
    const world = createWorld([{ x: -4, y: 0 }, { x: 0, y: offset }]);
    throwAt(world, { x: 0, y: 0 });
    expect(hits(run(world, airTime + 0.2))).toBe(expected);
  }
});

test("the blast spares the wizard who threw it, but the fire it leaves does not", () => {
  const world = createWorld([{ x: 0, y: 0 }, { x: 8, y: 0 }]);
  throwAt(world, { x: 0, y: 0 });
  expect(hits(run(world, airTime))).toBe(0);
  run(world, 1);
  expect(world.wizards[0]!.health).toBeCloseTo(wizard.health - lob.fire.burn, 0);
  expect(world.wizards[0]!.burning).toBe(true);
});

test("a lob aimed too far lands at the end of its range", () => {
  const world = createWorld([{ x: 0, y: 0 }, { x: 0, y: 8 }]);
  throwAt(world, { x: 50, y: 0 });
  const landed = run(world, airTime + 0.2).find((event) => event.type === "lobLanded");
  expect(landed?.type === "lobLanded" && landed.position.x).toBeCloseTo(lob.range);
});

test("from the middle of the mark there is time to notice and walk out", () => {
  const world = createWorld([{ x: -4, y: 0 }, { x: 0, y: 0 }]);
  throwAt(world, { x: 0, y: 0 });
  run(world, lob.windUp + 0.35);
  expect(hits(run(world, lob.flight, {}, { move: { x: 0, y: 1 } }))).toBe(0);
});

test("each spell has its own cooldown", () => {
  const world = createWorld([{ x: 0, y: 0 }, { x: 0, y: 8 }]);
  throwAt(world, { x: 5, y: 0 });
  run(world, lob.windUp + lob.recovery + 0.05);
  const events = [...run(world, 0.1, { cast: "lob" }), ...run(world, 0.1, { cast: "fireball", aim: { x: 5, y: 0 } })];
  expect(events.filter((event) => event.type === "castStarted")).toHaveLength(1);
  expect(world.wizards[0]!.casting?.spell).toBe("fireball");
});

test("a hard bot usually steps out of a mark", () => {
  let struck = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const world = createWorld([{ x: -4, y: 0 }, { x: 2, y: 0 }]);
    const bot = new Bot(2, skills.hard, createRandom(seed));
    for (let i = 0; i < 2 * TICK_RATE; i++) {
      const first: Command = { ...still, cast: i === 0 ? "lob" : null, aim: { x: 2, y: 0 } };
      struck += hits(advance(world, new Map([[1, first], [2, { ...bot.decide(world), cast: null }]])));
    }
  }
  expect(struck).toBeLessThan(6);
});

test("burning ground goes out by itself", () => {
  const world = createWorld([{ x: 0, y: 0 }, { x: 0, y: 8 }]);
  throwAt(world, { x: 0, y: 0 });
  run(world, airTime + lob.fire.seconds + 0.1);
  expect(world.fires).toHaveLength(0);
  expect(world.wizards[0]!.burning).toBe(false);
});

test("two fires on one spot burn no faster than one", () => {
  const world = createWorld([{ x: 0, y: 0 }, { x: 0, y: 8 }]);
  const fire = { owner: 2, position: { x: 0, y: 0 }, radius: 1, endsAt: 999 };
  world.fires.push({ ...fire, id: 90 }, { ...fire, id: 91 });
  run(world, 1);
  expect(world.wizards[0]!.health).toBeCloseTo(wizard.health - lob.fire.burn);
});

test("a bot walks out of burning ground", () => {
  const world = createWorld([{ x: -4, y: 0 }, { x: 2, y: 0 }]);
  world.fires.push({ id: 90, owner: 1, position: { x: 2, y: 0.2 }, radius: lob.radius, endsAt: 999 });
  const bot = new Bot(2, skills.easy, createRandom(3));
  for (let i = 0; i < 1.5 * TICK_RATE; i++) advance(world, new Map([[2, bot.decide(world)]]));
  expect(world.wizards[1]!.burning).toBe(false);
});
