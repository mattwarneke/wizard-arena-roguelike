import { balance, TICK_RATE } from "./config";
import { isClear, wayAround } from "./steer";
import type { Command, Fireball, Vector, Wizard, World } from "./world";

export const levels = ["easy", "medium", "hard"] as const;
export type Level = (typeof levels)[number];

export interface Skill {
  /** Seconds before it notices anything a rival does. */
  reaction: number;
  /** Largest aiming mistake, in radians. */
  aimError: number;
  /** 0 shoots at where the rival is, 1 at where they are heading. */
  lead: number;
  /** Chance of trying to dodge each shot. */
  dodge: number;
  /** Longest extra wait before each shot, in seconds. */
  hesitation: number;
  /** Distance it likes to fight from. Closer leaves less time to dodge. */
  distance: number;
}

/** First guesses, checked by bot-versus-bot rounds in the tests. */
export const skills: Record<Level, Skill> = {
  easy: { reaction: 0.6, aimError: 0.22, lead: 0, dodge: 0.25, hesitation: 1.4, distance: 7 },
  medium: { reaction: 0.4, aimError: 0.12, lead: 0.45, dodge: 0.6, hesitation: 0.6, distance: 6 },
  hard: { reaction: 0.25, aimError: 0.05, lead: 0.8, dodge: 0.85, hesitation: 0.2, distance: 5 },
};

interface Sighting {
  rivals: { position: Vector; velocity: Vector }[];
  shots: Pick<Fireball, "id" | "position" | "direction">[];
}

/** People change direction often, so guessing further ahead than this misses more. */
const foresight = 0.9;
const still: Vector = { x: 0, y: 0 };
const minus = (a: Vector, b: Vector): Vector => ({ x: a.x - b.x, y: a.y - b.y });
const along = (from: Vector, direction: Vector, distance: number): Vector => ({
  x: from.x + direction.x * distance,
  y: from.y + direction.y * distance,
});
const dot = (a: Vector, b: Vector) => a.x * b.x + a.y * b.y;
const size = (a: Vector) => Math.hypot(a.x, a.y);

/**
 * Plays through the same commands as a person. It knows its own state at once, but sees
 * rivals and their shots `reaction` seconds late.
 */
export class Bot {
  private readonly memory: Sighting[] = [];
  /** Which way it chose to dodge each shot, or null if it did not try. */
  private readonly dodges = new Map<number, 1 | -1 | null>();
  private strafe: 1 | -1 = 1;
  private strafeUntil = 0;
  private chasing = true;
  private huntUntil = 0;
  private shootAt: number;

  constructor(
    private readonly id: number,
    private readonly skill: Skill,
    private readonly random: () => number,
  ) {
    this.shootAt = (0.8 + random() * skill.hesitation) * TICK_RATE;
  }

  decide(world: World): Command {
    const self = world.wizards.find((wizard) => wizard.id === this.id)!;
    const seen = this.look(world);
    const rival = this.nearest(self, seen);
    if (self.returnsAt !== null || !rival) return { move: still, aim: along(self.position, self.aim, 1), cast: false };

    const away = minus(rival.position, self.position);
    const open = isClear(self.position, rival.position, world.pillars, balance.fireball.core);
    const escape = this.escape(self, seen.shots);
    const inReach = size(away) < balance.fireball.range * 0.9;
    const cast = open && inReach && !escape && world.tick >= this.shootAt && world.tick >= self.readyAt && !self.casting;
    if (cast) this.shootAt = world.tick + (balance.fireball.cooldown + this.random() * this.skill.hesitation) * TICK_RATE;
    return {
      move: this.stayIn(self, escape ?? (open ? this.circle(world, away) : this.hunt(self, rival.position, away, world))),
      aim: this.aimAt(self, rival),
      cast,
    };
  }

  /** Remembers this moment and returns the one from `reaction` seconds ago. */
  private look(world: World): Sighting {
    this.memory.push({
      rivals: world.wizards
        .filter((wizard) => wizard.id !== this.id && wizard.returnsAt === null)
        .map(({ position, velocity }) => ({ position: { ...position }, velocity: { ...velocity } })),
      shots: world.fireballs
        .filter((shot) => shot.owner !== this.id)
        .map(({ id, position, direction }) => ({ id, position: { ...position }, direction })),
    });
    if (this.memory.length > this.skill.reaction * TICK_RATE + 1) this.memory.shift();
    return this.memory[0]!;
  }

  private nearest(self: Wizard, seen: Sighting): Sighting["rivals"][number] | undefined {
    const distance = (rival: { position: Vector }) => size(minus(rival.position, self.position));
    return [...seen.rivals].sort((a, b) => distance(a) - distance(b))[0];
  }

  private aimAt(self: Wizard, rival: Sighting["rivals"][number]): Vector {
    const { speed, windUp } = balance.fireball;
    const flight = size(minus(rival.position, self.position)) / speed;
    const target = along(rival.position, rival.velocity, Math.min(this.skill.reaction + windUp + flight, foresight) * this.skill.lead);
    const line = minus(target, self.position);
    const wobble = (this.random() * 2 - 1) * this.skill.aimError;
    return {
      x: self.position.x + line.x * Math.cos(wobble) - line.y * Math.sin(wobble),
      y: self.position.y + line.x * Math.sin(wobble) + line.y * Math.cos(wobble),
    };
  }

  /** The way out of the path of the most urgent shot, or null when nothing needs dodging. */
  private escape(self: Wizard, shots: Sighting["shots"]): Vector | null {
    const { speed, size: ball } = balance.fireball;
    const danger = ball + balance.wizard.size + 0.35;
    let way: Vector | null = null;
    let soonest = 1.3;
    for (const shot of shots) {
      const now = along(shot.position, shot.direction, speed * this.skill.reaction);
      const offset = minus(self.position, now);
      const time = dot(offset, shot.direction) / speed;
      const sideways = { x: -shot.direction.y, y: shot.direction.x };
      const aside = dot(offset, sideways);
      if (time < 0 || time > soonest || Math.abs(aside) > danger) continue;
      let side = this.dodges.get(shot.id);
      if (side === undefined) {
        const shorter = aside >= 0 ? 1 : -1;
        const inward = dot(self.position, sideways) > 0 ? -1 : 1;
        // A shot coming dead on can be dodged either way, so step toward open ground.
        side = this.random() < this.skill.dodge ? (Math.abs(aside) < 0.3 ? inward : shorter) : null;
        this.dodges.set(shot.id, side);
      }
      if (side === null) continue;
      soonest = time;
      way = { x: sideways.x * side, y: sideways.y * side };
    }
    return way;
  }

  /** Strafes around the rival while drifting to its favourite distance. */
  private circle(world: World, away: Vector): Vector {
    if (world.tick >= this.strafeUntil) {
      this.strafe = this.random() < 0.5 ? 1 : -1;
      this.strafeUntil = world.tick + (0.5 + this.random() * 1.1) * TICK_RATE;
    }
    const distance = Math.max(size(away), 0.01);
    const closer = Math.max(-1, Math.min(1, (distance - this.skill.distance) / 2));
    return {
      x: (away.x * closer - away.y * this.strafe) / distance,
      y: (away.y * closer + away.x * this.strafe) / distance,
    };
  }

  /**
   * Finds a rival behind a pillar: sometimes by chasing, sometimes by backing off for a wider
   * angle. Always chasing would let two wizards circle one pillar forever.
   */
  private hunt(self: Wizard, goal: Vector, away: Vector, world: World): Vector {
    if (world.tick >= this.huntUntil) {
      this.chasing = this.random() < 0.6;
      this.huntUntil = world.tick + (0.8 + this.random() * 1.2) * TICK_RATE;
    }
    if (!this.chasing) return this.circle(world, away);
    return minus(wayAround(self.position, goal, world.pillars), self.position);
  }

  /** Turns back toward the middle near the fire, and fights every slide that way. */
  private stayIn(self: Wizard, wanted: Vector): Vector {
    const out = size(self.position);
    const sliding = size(self.push) > 1.5;
    const edge = balance.arena.safeRadius;
    if (out > edge - 0.4 || (sliding && out > edge * 0.4)) return { x: -self.position.x, y: -self.position.y };
    const outward = { x: self.position.x / Math.max(out, 0.01), y: self.position.y / Math.max(out, 0.01) };
    const leaving = dot(wanted, outward);
    if (out < edge - 1.6 || leaving <= 0) return wanted;
    return along(wanted, outward, -leaving * 1.4);
  }
}
