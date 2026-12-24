import { expect, test } from "vitest";
import { balance, TICK_RATE } from "../src/sim/config";
import { practiceTarget } from "../src/sim/practice";
import { advance, createWorld, duelResult, type Command, type GameEvent, type Vector, type World } from "../src/sim/world";

const still: Command = { move: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, cast: null, dodge: false };
const { safeRadius } = balance.arena;
const maxHealth = balance.wizard.health;

/** Wizard 1 stands at `from`, wizard 2 at `to`. */
function duel(from: Vector, to: Vector): World {
  return createWorld([from, to]);
}
function run(world: World, seconds: number, first: Partial<Command> = {}, second: Partial<Command> = {}): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++)
    events.push(
      ...advance(
        world,
        new Map([
          [1, { ...still, ...first }],
          [2, { ...still, ...second }],
        ]),
      ),
    );
  return events;
}
/** Wizard 1 throws one fireball at wizard 2, then everything settles. */
function hitOnce(world: World, second: Partial<Command> = {}): GameEvent[] {
  const events = run(world, 1 / TICK_RATE, { aim: { ...world.wizards[1]!.position }, cast: "fireball" }, second);
  return [...events, ...run(world, 3, {}, second)];
}
const fromCentre = ({ position }: { position: Vector }) => Math.hypot(position.x, position.y);

test("a fireball hits once, hurts, pushes and is used up", () => {
  const world = duel({ x: -3, y: 0 }, { x: 0, y: 0 });
  const events = hitOnce(world);
  expect(events.filter((event) => event.type === "wizardHit")).toHaveLength(1);
  expect(events.some((event) => event.type === "fireballFaded")).toBe(false);
  expect(world.fireballs).toHaveLength(0);
  expect(world.wizards[1]!.health).toBe(maxHealth - balance.fireball.damage);
  expect(world.wizards[1]!.position.x).toBeGreaterThan(1);
});

test("a fireball never hits the wizard who threw it", () => {
  const world = duel({ x: -3, y: 0 }, { x: 0, y: 4 });
  run(world, 1 / TICK_RATE, { cast: "fireball", aim: { x: 3, y: 0 } });
  run(world, 1.5, { move: { x: 1, y: 0 } });
  expect(world.wizards[0]!.health).toBe(maxHealth);
});

test("a worn-down wizard flies further than a fresh one", () => {
  const slide = (health: number) => {
    const world = duel({ x: -3, y: 0 }, { x: 0, y: 0 });
    world.wizards[1]!.health = health;
    hitOnce(world);
    return world.wizards[1]!.position.x;
  };
  expect(slide(maxHealth * 0.4)).toBeGreaterThan(slide(maxHealth) * 1.3);
});

test("halfway to the fire, a fresh wizard stays safe and a nearly beaten one does not", () => {
  const halfway = { x: safeRadius / 2, y: 0 };
  const fresh = duel({ x: 1, y: 0 }, halfway);
  hitOnce(fresh);
  expect(fromCentre(fresh.wizards[1]!)).toBeLessThan(safeRadius);

  const worn = duel({ x: 1, y: 0 }, halfway);
  worn.wizards[1]!.health = balance.fireball.damage + 10;
  const events = hitOnce(worn);
  expect(events.some((event) => event.type === "wizardOut" && event.wizard === 2)).toBe(true);
});

test("no single hit can cross the safe area", () => {
  expect(balance.knockback.most / balance.knockback.friction).toBeLessThan(safeRadius * 1.5);
});

test("steering against a hit shortens the slide without cancelling it", () => {
  const furthest = (move: Vector) => {
    const world = duel({ x: -3, y: 0 }, { x: 0, y: 0 });
    run(world, 1 / TICK_RATE, { cast: "fireball" });
    let most = 0;
    for (let i = 0; i < 2 * TICK_RATE; i++) {
      const struck = world.wizards[1]!.health < maxHealth;
      run(world, 1 / TICK_RATE, {}, struck ? { move } : {});
      most = Math.max(most, world.wizards[1]!.position.x);
    }
    return most;
  };
  const drifting = furthest({ x: 0, y: 0 });
  const fighting = furthest({ x: -1, y: 0 });
  expect(fighting).toBeLessThan(drifting * 0.85);
  expect(fighting).toBeGreaterThan(drifting * 0.3);
});

/** Seconds a person needs to see a shot leave and press a key. */
const humanReaction = 0.5;

test("from most of the arena away, a person can see a fireball and sidestep it", () => {
  const apart = safeRadius;
  for (const [from, sidestep] of [
    [{ x: -apart, y: 0 }, { x: 0, y: 1 }],
    [{ x: -apart, y: 0 }, { x: 0, y: -1 }],
    [{ x: 0, y: -apart }, { x: 1, y: 0 }],
    [{ x: 0, y: apart }, { x: 1, y: 0 }],
  ] as const) {
    const world = duel(from, { x: 0, y: 0 });
    run(world, 1 / TICK_RATE, { cast: "fireball" });
    run(world, balance.fireball.windUp + humanReaction);
    const events = run(world, 3, {}, { move: sidestep });
    expect(events.some((event) => event.type === "wizardHit"), JSON.stringify(sidestep)).toBe(false);
  }
});

test("standing in the fire burns over time instead of killing at once", () => {
  const world = duel({ x: 0, y: 0 }, { x: safeRadius + 1, y: 0 });
  run(world, 1);
  expect(world.wizards[0]!.health).toBe(maxHealth);
  expect(world.wizards[1]!.health).toBeCloseTo(maxHealth - balance.arena.burn);
});

test("a fresh wizard at the outer edge has time to walk back", () => {
  const world = duel({ x: 0, y: 0 }, { x: balance.arena.radius, y: 0 });
  run(world, 1, {}, { move: { x: -1, y: 0 } });
  expect(fromCentre(world.wizards[1]!)).toBeLessThan(safeRadius);
  expect(world.wizards[1]!.health).toBeGreaterThan(maxHealth * 0.8);
});

test("a wizard with no health is out, then returns fresh", () => {
  const world = duel({ x: 0, y: 0 }, { x: 2, y: 1 });
  const target = world.wizards[1]!;
  target.position = { x: safeRadius + 1, y: 0 };
  target.health = 0.1;
  const events = run(world, 0.1);
  expect(events.filter((event) => event.type === "wizardOut")).toHaveLength(1);
  expect(target.health).toBe(0);
  const later = run(world, balance.wizard.returnAfter, {}, { cast: "fireball", move: { x: 1, y: 0 } });
  expect(later.filter((event) => event.type === "wizardReturned")).toHaveLength(1);
  expect(target.health).toBe(maxHealth);
  expect(target.push).toEqual({ x: 0, y: 0 });
});

test("a wizard who is out cannot act or be hit", () => {
  const world = duel({ x: -1.5, y: 0 }, { x: 0, y: 0 });
  world.wizards[1]!.position = { x: safeRadius + 1, y: 0 };
  world.wizards[1]!.health = 0.1;
  run(world, 0.1);
  world.wizards[1]!.position = { x: 0, y: 0 };
  const events = run(world, 0.8, { cast: "fireball", aim: { x: 3, y: 0 } }, { cast: "fireball", move: { x: 1, y: 0 } });
  expect(events.some((event) => event.type === "wizardHit")).toBe(false);
  expect(events.some((event) => event.type === "castStarted" && event.wizard === 2)).toBe(false);
  expect(world.wizards[1]!.position).toEqual({ x: 0, y: 0 });
});

test("the practice target walks back to its spot after a hit and never attacks", () => {
  const world = duel({ x: -3, y: 0 }, { x: 1, y: 0 });
  const events: GameEvent[] = [];
  for (let i = 0; i < 4 * TICK_RATE; i++)
    events.push(...advance(world, new Map([[1, { ...still, cast: i === 0 ? "fireball" : null }], [2, practiceTarget(world, 2)]])));
  expect(world.wizards[1]!.health).toBeLessThan(maxHealth);
  expect(world.wizards[1]!.position.x).toBeCloseTo(1, 1);
  expect(events.some((event) => event.type === "castStarted" && event.wizard === 2)).toBe(false);
});

test("the practice target takes the full slide before walking back", () => {
  const furthest = (practising: boolean) => {
    const world = duel({ x: -3, y: 0 }, { x: 0, y: 0 });
    let most = 0;
    for (let i = 0; i < 3 * TICK_RATE; i++) {
      const second = practising ? practiceTarget(world, 2) : still;
      advance(world, new Map([[1, { ...still, cast: i === 0 ? "fireball" : null }], [2, second]]));
      most = Math.max(most, world.wizards[1]!.position.x);
    }
    return most;
  };
  expect(furthest(true)).toBeGreaterThan(furthest(false) * 0.95);
});

test("a shot hits the head as drawn, but not the empty ground below the feet", () => {
  const hits = (offset: number) => {
    const world = duel({ x: -3, y: offset }, { x: 0, y: 0 });
    const events = [...run(world, 1 / TICK_RATE, { cast: "fireball", aim: { x: 5, y: offset } }), ...run(world, 2)];
    return events.some((event) => event.type === "wizardHit");
  };
  // Up the screen is negative.
  expect(hits(-1.4)).toBe(true);
  expect(hits(1.4)).toBe(false);
  expect(hits(-1.8)).toBe(false);
});

test("in a duel, beaten wizards stay out and the other one wins", () => {
  const world = createWorld([{ x: 0, y: 0 }, { x: safeRadius + 1, y: 0 }], [], "duel");
  world.wizards[1]!.health = 0.1;
  expect(duelResult(world)).toBeNull();
  const events = run(world, balance.wizard.returnAfter + 1);
  expect(events.some((event) => event.type === "wizardReturned")).toBe(false);
  expect(duelResult(world)).toEqual({ winner: 1 });
});

test("a duel where everyone falls together is a draw", () => {
  const world = createWorld([{ x: safeRadius + 1, y: 0 }, { x: -safeRadius - 1, y: 0 }], [], "duel");
  for (const wizard of world.wizards) wizard.health = 0.1;
  run(world, 0.1);
  expect(duelResult(world)).toEqual({ winner: null });
});
