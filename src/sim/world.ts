import { balance, TICK_RATE } from "./config";

export interface Vector {
  x: number;
  y: number;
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
  position: Vector;
  velocity: Vector;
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
  | { type: "fireballFaded"; fireball: number; owner: number; position: Vector };

export interface World {
  tick: number;
  nextId: number;
  wizards: Wizard[];
  fireballs: Fireball[];
}

const step = 1 / TICK_RATE;
const ticks = (seconds: number) => Math.round(seconds * TICK_RATE);

export function createWorld(): World {
  return {
    tick: 0,
    nextId: 2,
    wizards: [
      {
        id: 1,
        position: { x: 0, y: 0 },
        velocity: { x: 0, y: 0 },
        aim: { x: 1, y: 0 },
        casting: null,
        readyAt: 0,
      },
    ],
    fireballs: [],
  };
}

/** Moves the world on by one tick and reports what happened. */
export function advance(world: World, commands: ReadonlyMap<number, Command>): GameEvent[] {
  const events: GameEvent[] = [];
  world.tick++;
  for (const fireball of world.fireballs) moveFireball(fireball);
  for (const wizard of world.wizards) {
    const command = commands.get(wizard.id);
    if (command) aim(wizard, command.aim);
    move(wizard, command?.move ?? { x: 0, y: 0 });
    cast(world, wizard, command?.cast ?? false, events);
  }
  world.fireballs = world.fireballs.filter((fireball) => {
    if (fireball.travelled < balance.fireball.range) return true;
    events.push({
      type: "fireballFaded",
      fireball: fireball.id,
      owner: fireball.owner,
      position: { ...fireball.position },
    });
    return false;
  });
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
  const top = wizard.casting ? speed * castingSpeed : speed;
  const change = {
    x: (wanted.x / size) * top - wizard.velocity.x,
    y: (wanted.y / size) * top - wizard.velocity.y,
  };
  const needed = Math.hypot(change.x, change.y);
  const share = needed === 0 ? 0 : Math.min((acceleration * step) / needed, 1);
  wizard.velocity.x += change.x * share;
  wizard.velocity.y += change.y * share;
  wizard.position.x += wizard.velocity.x * step;
  wizard.position.y += wizard.velocity.y * step;

  const fromCentre = Math.hypot(wizard.position.x, wizard.position.y);
  if (fromCentre > balance.arena.radius) {
    wizard.position.x *= balance.arena.radius / fromCentre;
    wizard.position.y *= balance.arena.radius / fromCentre;
  }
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
