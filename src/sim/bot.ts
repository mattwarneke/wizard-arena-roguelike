import { balance, TICK_RATE } from "./config";
import { isClear, wayAround } from "./steer";
import type { Command, Fire, Fireball, Lob, Spell, Vector, Wizard, World } from "./world";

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
  /** Chance of dashing out of the way when walking would be too slow. */
  dash: number;
  /** Longest extra wait before each shot, in seconds. */
  hesitation: number;
  /** Distance it likes to fight from. Closer leaves less time to dodge. */
  distance: number;
  /** Longest extra wait before each lob at a rival in the open. Hiders get one at once. */
  lobWait: number;
}

/** First guesses, checked by bot-versus-bot rounds in the tests. */
export const skills: Record<Level, Skill> = {
  easy: { reaction: 0.6, aimError: 0.22, lead: 0, dodge: 0.25, dash: 0.1, hesitation: 1.4, distance: 7, lobWait: 9 },
  medium: { reaction: 0.4, aimError: 0.12, lead: 0.45, dodge: 0.6, dash: 0.4, hesitation: 0.6, distance: 6, lobWait: 6 },
  hard: { reaction: 0.25, aimError: 0.05, lead: 0.8, dodge: 0.85, dash: 0.7, hesitation: 0.2, distance: 5, lobWait: 3 },
};

interface Sighting {
  rivals: { position: Vector; velocity: Vector }[];
  shots: Pick<Fireball, "id" | "position" | "direction">[];
  lobs: Pick<Lob, "id" | "target">[];
  fires: Pick<Fire, "position" | "radius">[];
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
  /** Whether it will dash from each shot it cannot outwalk. */
  private readonly dashes = new Map<number, boolean>();
  private mustDash = false;
  private strafe: 1 | -1 = 1;
  private strafeUntil = 0;
  private chasing = true;
  private huntUntil = 0;
  /** When it will lob at a rival it can no longer see, or null while it can see them. */
  private flushAt: number | null = null;
  private shootAt: number;
  private lobAt: number;

  constructor(
    private readonly id: number,
    private readonly skill: Skill,
    private readonly random: () => number,
  ) {
    this.shootAt = (0.8 + random() * skill.hesitation) * TICK_RATE;
    this.lobAt = (2 + random() * skill.lobWait) * TICK_RATE;
  }

  decide(world: World): Command {
    const self = world.wizards.find((wizard) => wizard.id === this.id)!;
    const seen = this.look(world);
    const rival = this.nearest(self, seen);
    if (self.returnsAt !== null || !rival) return { move: still, aim: along(self.position, self.aim, 1), cast: null, dodge: false };

    const away = minus(rival.position, self.position);
    const open = isClear(self.position, rival.position, world.pillars, balance.fireball.core);
    const escape = this.escape(self, seen.shots) ?? this.leaveMark(self, seen.lobs);
    const cast = escape || self.casting ? null : this.chooseSpell(world, self, size(away), open);
    const move = this.stayIn(self, escape ?? this.leaveFire(self, seen.fires) ?? (open ? this.circle(world, away) : this.hunt(self, rival.position, away, world)));
    return {
      move,
      aim: this.aimAt(self, rival, cast ?? "fireball"),
      cast,
      dodge: world.tick >= self.dodgeReadyAt && (this.mustDash || this.shouldSave(self)),
    };
  }

  private chooseSpell(world: World, self: Wizard, distance: number, open: boolean): Spell | null {
    const { tick } = world;
    const wait = (longest: number) => this.random() * longest * TICK_RATE;
    if (tick >= self.readyAt.lob && distance < balance.lob.range && (tick >= this.lobAt || !open)) {
      // Give a hider a moment to come out before flushing them.
      if (!open && this.flushAt === null) this.flushAt = tick + wait(this.skill.hesitation);
      if (open || tick >= this.flushAt!) {
        this.lobAt = tick + balance.lob.cooldown * TICK_RATE + wait(this.skill.lobWait);
        this.flushAt = null;
        return "lob";
      }
    }
    if (open) this.flushAt = null;
    if (!open || distance > balance.fireball.range * 0.9 || tick < this.shootAt || tick < self.readyAt.fireball) return null;
    this.shootAt = tick + balance.fireball.cooldown * TICK_RATE + wait(this.skill.hesitation);
    return "fireball";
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
      lobs: world.lobs.filter((lob) => lob.owner !== this.id).map(({ id, target }) => ({ id, target })),
      fires: world.fires.map(({ position, radius }) => ({ position, radius })),
    });
    if (this.memory.length > this.skill.reaction * TICK_RATE + 1) this.memory.shift();
    return this.memory[0]!;
  }

  private nearest(self: Wizard, seen: Sighting): Sighting["rivals"][number] | undefined {
    const distance = (rival: { position: Vector }) => size(minus(rival.position, self.position));
    return [...seen.rivals].sort((a, b) => distance(a) - distance(b))[0];
  }

  private aimAt(self: Wizard, rival: Sighting["rivals"][number], spell: Spell): Vector {
    const { windUp } = balance[spell];
    const distance = size(minus(rival.position, self.position));
    const flight = spell === "lob" ? balance.lob.flight : distance / balance.fireball.speed;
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
    this.mustDash = false;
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
      const walk = (danger - aside * side) / balance.wizard.speed;
      if (!this.dashes.has(shot.id)) this.dashes.set(shot.id, this.random() < this.skill.dash);
      // Leave it late: dashing early only wastes the moment nothing can hit you.
      this.mustDash = time < walk && time < 0.35 && this.dashes.get(shot.id)!;
    }
    return way;
  }

  /** The shortest way out of a marked spot, or null when standing clear. */
  private leaveMark(self: Wizard, lobs: Sighting["lobs"]): Vector | null {
    for (const lob of lobs) {
      const outward = minus(self.position, lob.target);
      if (size(outward) > balance.lob.radius + 0.4) continue;
      // Marks are easier to read than shots, so more get noticed.
      if (!this.dodges.has(lob.id)) this.dodges.set(lob.id, this.random() < (1 + this.skill.dodge) / 2 ? 1 : null);
      if (this.dodges.get(lob.id) === null) continue;
      return size(outward) > 0.1 ? outward : { x: -self.position.x || 1, y: -self.position.y };
    }
    return null;
  }

  /** Straight out of any burning patch. Fires are easy to see, so every level tries. */
  private leaveFire(self: Wizard, fires: Sighting["fires"]): Vector | null {
    for (const fire of fires) {
      const outward = minus(self.position, fire.position);
      if (size(outward) < fire.radius + 0.1) return size(outward) > 0.1 ? outward : { x: 1, y: 0 };
    }
    return null;
  }

  /** Dashes back toward safety when a slide is carrying it into the fire. */
  private shouldSave(self: Wizard): boolean {
    const out = size(self.position);
    const drifting = dot(self.push, self.position) / Math.max(out, 0.01);
    const landing = out + drifting / balance.knockback.friction;
    return drifting > 2 && landing > balance.arena.safeRadius && this.random() < this.skill.dash * 0.1;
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
