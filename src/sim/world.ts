import { balance, TICK_RATE } from "./config";

export interface Vector {
  x: number;
  y: number;
}
/** Solid and round. Blocks walking, sliding and fireballs. */
export interface Pillar extends Vector {
  radius: number;
}
/** What a player or bot asks for on one tick. */
export interface Command {
  move: Vector;
  /** The point being aimed at, in arena metres. */
  aim: Vector;
  cast: boolean;
}
export interface Wizard {
  id: number;
  /** Where it starts, and returns to after being beaten. */
  home: Vector;
  position: Vector;
  /** Walking. Kept apart from `push` so steering never erases a hit. */
  velocity: Vector;
  /** Sliding from knockback. */
  push: Vector;
  health: number;
  /** The tick it returns on, or null while it is fighting. */
  returnsAt: number | null;
  aim: Vector;
  /** Set from the button press until recovery ends. */
  casting: { startedAt: number; direction: Vector; released: boolean } | null;
  readyAt: number;
}
export interface Fireball {
  id: number;
  owner: number;
  position: Vector;
  direction: Vector;
  travelled: number;
}
export type GameEvent =
  | { type: "castStarted"; wizard: number }
  | { type: "fireballReleased"; fireball: number }
  | { type: "fireballFaded"; fireball: number; owner: number; position: Vector }
  | { type: "fireballBlocked"; fireball: number; owner: number; position: Vector }
  | { type: "wizardSlammed"; wizard: number; position: Vector; speed: number }
  | { type: "wizardHit"; wizard: number; by: number; fireball: number; position: Vector; launch: number }
  | { type: "wizardOut"; wizard: number }
  | { type: "wizardReturned"; wizard: number };

export type Mode = "practice" | "duel";

export interface World {
  tick: number;
  nextId: number;
  /** In practice, beaten wizards come back. In a duel they stay out. */
  mode: Mode;
  pillars: readonly Pillar[];
  wizards: Wizard[];
  fireballs: Fireball[];
}

const step = 1 / TICK_RATE;
const ticks = (seconds: number) => Math.round(seconds * TICK_RATE);

/** One wizard per starting spot, with ids counting up from 1. */
export function createWorld(
  homes: readonly Vector[] = [{ x: 0, y: 0 }],
  pillars: readonly Pillar[] = [],
  mode: Mode = "practice",
): World {
  return {
    tick: 0,
    nextId: homes.length + 1,
    mode,
    pillars,
    wizards: homes.map((home, index) => ({
      id: index + 1,
      home: { ...home },
      position: { ...home },
      velocity: { x: 0, y: 0 },
      push: { x: 0, y: 0 },
      health: balance.wizard.health,
      returnsAt: null,
      aim: { x: 1, y: 0 },
      casting: null,
      readyAt: 0,
    })),
    fireballs: [],
  };
}

/** Moves the world on by one tick and reports what happened. */
export function advance(world: World, commands: ReadonlyMap<number, Command>): GameEvent[] {
  const events: GameEvent[] = [];
  world.tick++;
  for (const fireball of world.fireballs) moveFireball(fireball);
  for (const wizard of world.wizards) {
    if (wizard.returnsAt !== null) {
      if (world.tick >= wizard.returnsAt) comeBack(wizard, events);
      continue;
    }
    const command = commands.get(wizard.id);
    if (command) aim(wizard, command.aim);
    move(wizard, command?.move ?? { x: 0, y: 0 });
    for (const pillar of world.pillars) bump(wizard, pillar, events);
    cast(world, wizard, command?.cast ?? false, events);
  }
  world.fireballs = world.fireballs.filter((fireball) => {
    const struck = findStruck(world, fireball);
    if (struck) {
      hit(struck, fireball, events);
      return false;
    }
    if (world.pillars.some((pillar) => distanceBetween(pillar, fireball.position) < pillar.radius + balance.fireball.core)) {
      events.push({
        type: "fireballBlocked",
        fireball: fireball.id,
        owner: fireball.owner,
        position: { ...fireball.position },
      });
      return false;
    }
    if (fireball.travelled < balance.fireball.range) return true;
    events.push({
      type: "fireballFaded",
      fireball: fireball.id,
      owner: fireball.owner,
      position: { ...fireball.position },
    });
    return false;
  });
  for (const wizard of world.wizards) burn(world, wizard, events);
  return events;
}

function aim(wizard: Wizard, target: Vector): void {
  const offset = { x: target.x - wizard.position.x, y: target.y - wizard.position.y };
  const distance = Math.hypot(offset.x, offset.y);
  if (distance > 0.01) wizard.aim = { x: offset.x / distance, y: offset.y / distance };
}

function move(wizard: Wizard, wanted: Vector): void {
  const { speed, acceleration, castingSpeed } = balance.wizard;
  const size = Math.max(Math.hypot(wanted.x, wanted.y), 1);
  const sliding = Math.hypot(wizard.push.x, wizard.push.y);
  // The harder the slide, the less walking helps, but it always helps a little.
  const { least, friction, steering } = balance.knockback;
  const control = 1 - (1 - steering) * Math.min(sliding / least, 1);
  const top = speed * control * (wizard.casting ? castingSpeed : 1);
  const change = {
    x: (wanted.x / size) * top - wizard.velocity.x,
    y: (wanted.y / size) * top - wizard.velocity.y,
  };
  const needed = Math.hypot(change.x, change.y);
  const share = needed === 0 ? 0 : Math.min((acceleration * step) / needed, 1);
  wizard.velocity.x += change.x * share;
  wizard.velocity.y += change.y * share;
  wizard.position.x += (wizard.velocity.x + wizard.push.x) * step;
  wizard.position.y += (wizard.velocity.y + wizard.push.y) * step;
  const kept = sliding < 0.15 ? 0 : Math.exp(-friction * step);
  wizard.push.x *= kept;
  wizard.push.y *= kept;

  const fromCentre = Math.hypot(wizard.position.x, wizard.position.y);
  if (fromCentre > balance.arena.radius) {
    wizard.position.x *= balance.arena.radius / fromCentre;
    wizard.position.y *= balance.arena.radius / fromCentre;
  }
}

/** Keeps a wizard out of a pillar, and takes away only the speed heading into it. */
function bump(wizard: Wizard, pillar: Pillar, events: GameEvent[]): void {
  const reach = pillar.radius + balance.wizard.body;
  const distance = distanceBetween(wizard.position, pillar);
  if (distance >= reach) return;
  const out =
    distance > 0
      ? { x: (wizard.position.x - pillar.x) / distance, y: (wizard.position.y - pillar.y) / distance }
      : { x: 1, y: 0 };
  wizard.position.x = pillar.x + out.x * reach;
  wizard.position.y = pillar.y + out.y * reach;
  const slam = -(wizard.push.x * out.x + wizard.push.y * out.y);
  if (slam >= balance.arena.slamSpeed)
    events.push({ type: "wizardSlammed", wizard: wizard.id, position: { ...wizard.position }, speed: slam });
  for (const motion of [wizard.velocity, wizard.push]) {
    const inward = Math.min(motion.x * out.x + motion.y * out.y, 0);
    motion.x -= out.x * inward;
    motion.y -= out.y * inward;
  }
}

function distanceBetween(a: Vector, b: Vector): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function cast(world: World, wizard: Wizard, pressed: boolean, events: GameEvent[]): void {
  const { windUp, recovery, cooldown, startDistance } = balance.fireball;
  if (pressed && !wizard.casting && world.tick >= wizard.readyAt) {
    // The direction is fixed at the press, so a cast goes where the player clicked.
    wizard.casting = { startedAt: world.tick, direction: { ...wizard.aim }, released: false };
    wizard.readyAt = world.tick + ticks(cooldown);
    events.push({ type: "castStarted", wizard: wizard.id });
  }
  const casting = wizard.casting;
  if (!casting) return;
  const age = world.tick - casting.startedAt;
  if (!casting.released && age >= ticks(windUp)) {
    casting.released = true;
    const fireball: Fireball = {
      id: world.nextId++,
      owner: wizard.id,
      position: {
        x: wizard.position.x + casting.direction.x * startDistance,
        y: wizard.position.y + casting.direction.y * startDistance,
      },
      direction: casting.direction,
      travelled: 0,
    };
    world.fireballs.push(fireball);
    events.push({ type: "fireballReleased", fireball: fireball.id });
  }
  if (age >= ticks(windUp + recovery)) wizard.casting = null;
}

function moveFireball(fireball: Fireball): void {
  const distance = balance.fireball.speed * step;
  fireball.position.x += fireball.direction.x * distance;
  fireball.position.y += fireball.direction.y * distance;
  fireball.travelled += distance;
}

/** The nearest rival this fireball is touching. */
function findStruck(world: World, fireball: Fireball): Wizard | undefined {
  let nearest: Wizard | undefined;
  let reach = balance.wizard.size + balance.fireball.size;
  for (const wizard of world.wizards) {
    if (wizard.id === fireball.owner || wizard.returnsAt !== null) continue;
    const { x, y } = wizard.position;
    // The closest part of the body, which stands up the screen from the feet.
    const height = Math.max(y - balance.wizard.tall, Math.min(y, fireball.position.y));
    const distance = distanceBetween({ x, y: height }, fireball.position);
    if (distance >= reach) continue;
    reach = distance;
    nearest = wizard;
  }
  return nearest;
}

function hit(wizard: Wizard, fireball: Fireball, events: GameEvent[]): void {
  wizard.health = Math.max(wizard.health - balance.fireball.damage, 0);
  const { least, most } = balance.knockback;
  const launch = least + (most - least) * (1 - wizard.health / balance.wizard.health);
  // A new hit replaces the old slide, so quick hits cannot add up past the limit.
  wizard.push = { x: fireball.direction.x * launch, y: fireball.direction.y * launch };
  events.push({
    type: "wizardHit",
    wizard: wizard.id,
    by: fireball.owner,
    fireball: fireball.id,
    position: { ...fireball.position },
    launch,
  });
}

/** Null while a duel is still going. The winner is null if everyone fell together. */
export function duelResult(world: World): { winner: number | null } | null {
  if (world.mode !== "duel") return null;
  const standing = world.wizards.filter((wizard) => wizard.returnsAt === null);
  return standing.length > 1 ? null : { winner: standing[0]?.id ?? null };
}

/** Burns anyone off the safe ground, then retires anyone with no health left. */
function burn(world: World, wizard: Wizard, events: GameEvent[]): void {
  if (wizard.returnsAt !== null) return;
  if (isBurning(wizard)) wizard.health = Math.max(wizard.health - balance.arena.burn * step, 0);
  if (wizard.health > 0) return;
  wizard.casting = null;
  wizard.returnsAt = world.mode === "duel" ? Infinity : world.tick + ticks(balance.wizard.returnAfter);
  events.push({ type: "wizardOut", wizard: wizard.id });
}

export function isBurning(wizard: Wizard): boolean {
  return wizard.returnsAt === null && Math.hypot(wizard.position.x, wizard.position.y) > balance.arena.safeRadius;
}

function comeBack(wizard: Wizard, events: GameEvent[]): void {
  wizard.returnsAt = null;
  wizard.health = balance.wizard.health;
  wizard.position = { ...wizard.home };
  wizard.velocity = { x: 0, y: 0 };
  wizard.push = { x: 0, y: 0 };
  events.push({ type: "wizardReturned", wizard: wizard.id });
}
