import { Container } from "pixi.js";
import { balance, TICK_RATE } from "../sim/config";
import type { Vector, Wizard } from "../sim/world";
import type { Art, Colour } from "./art";
import { HealthBar } from "./health-bar";
import { Streak } from "./streak";
import { between, glow, handHeight, smooth } from "./shapes";
import { PaintedWizard, PlaceholderWizard, type WizardView } from "./wizard-view";

/** Slides faster than this, in metres a second, look like being knocked off your feet. */
const tumbleSpeed = 2.2;

/** Everything drawn for one wizard: body, shadow, health, aim marker and the magic in hand. */
export class Actor {
  /** Things on the floor, drawn under every wizard. */
  readonly floor = new Container();
  readonly body = new Container();
  /** Things drawn over every wizard. */
  readonly above = new Container();
  private readonly streak = new Streak();
  readonly trail = this.streak.container;
  colour: Colour = "red";
  private readonly aimMark = smooth();
  /** Under the player's feet: the outer ring is the lob, the inner white one the dodge. */
  private readonly rings = smooth();
  private readonly shadow = smooth().ellipse(0, 0, 34, 13).fill({ color: 0x000000, alpha: 0.35 });
  private readonly charge = new Container();
  private readonly chargeLight = smooth();
  private readonly view: WizardView;
  private readonly health: HealthBar;
  private previous: Vector;
  private facing: 1 | -1 = 1;
  private flash = 0;
  private outFor = 0;

  constructor(readonly wizard: Wizard, art: Art | null, colour: Colour, isPlayer: boolean) {
    this.previous = { ...wizard.position };
    this.view = art ? new PaintedWizard(art) : new PlaceholderWizard();
    this.view.container.scale.set(1.25 / 100);
    this.health = new HealthBar(isPlayer ? 0x6fd36a : 0xe8604a);
    this.health.container.y = -1.85;
    this.aimMark.visible = this.rings.visible = isPlayer;
    this.charge.addChild(this.chargeLight);
    this.floor.addChild(this.rings, this.aimMark, this.shadow);
    this.body.addChild(this.view.container);
    this.above.addChild(this.charge, this.health.container);
    this.setColour(colour);
  }

  setColour(colour: Colour): void {
    this.colour = colour;
    this.view.setColour(colour);
    this.aimMark.clear().poly([78, 0, 60, -11, 60, 11]).fill({ color: glow[colour], alpha: 0.9 });
    this.chargeLight.clear();
    for (let ring = 4; ring > 0; ring--)
      this.chargeLight.circle(0, 0, ring * 7).fill({ color: ring === 1 ? 0xffffff : glow[colour], alpha: 0.3 });
  }

  /** Call before each tick, so drawing can blend between ticks. */
  remember(): void {
    this.previous = { ...this.wizard.position };
  }
  struck(): void {
    this.flash = 0.14;
  }
  destroy(): void {
    for (const layer of [this.floor, this.body, this.above, this.trail]) layer.destroy({ children: true });
  }
  dodged(): void {
    this.streak.start(this.wizard.position);
  }
  returned(): void {
    this.previous = { ...this.wizard.position };
    this.outFor = 0;
  }

  draw(tick: number, blend: number, seconds: number, elapsed: number): void {
    const { wizard } = this;
    const at = between(this.previous, wizard.position, blend);
    for (const layer of [this.floor, this.body, this.above]) layer.position.copyFrom(at);
    this.body.zIndex = at.y;

    const out = wizard.returnsAt !== null;
    this.outFor = out ? this.outFor + elapsed : 0;
    this.flash = Math.max(this.flash - elapsed, 0);
    const sliding = Math.hypot(wizard.push.x, wizard.push.y);
    const tumbling = sliding > tumbleSpeed;

    const { startDistance } = balance.fireball;
    const { windUp, recovery } = balance[wizard.casting?.spell ?? "fireball"];
    const dodging = wizard.dodging !== null;
    this.streak.draw(at, dodging, glow[this.colour], elapsed);
    const direction = wizard.dodging?.direction ?? wizard.casting?.direction ?? wizard.aim;
    if (!out && Math.abs(direction.x) > 0.08) this.facing = direction.x > 0 ? 1 : -1;
    const age = wizard.casting ? (tick - wizard.casting.startedAt + blend) / TICK_RATE : 0;
    this.view.update({
      seconds,
      speed: Math.hypot(wizard.velocity.x, wizard.velocity.y),
      facing: this.facing,
      cast: wizard.casting ? Math.min(age / (windUp + recovery), 1) : null,
      tumbling: tumbling && !dodging,
      dodging,
      outFor: out ? this.outFor : null,
    });
    // Tip over in the direction of the slide.
    this.view.container.rotation = out ? 0 : (wizard.push.x / balance.knockback.most) * 0.9;
    const flicker = wizard.burning && Math.sin(seconds * 28) > 0;
    this.view.container.tint = this.flash > 0 ? 0xff7a5a : flicker ? 0xffb070 : 0xffffff;
    const fade = out ? Math.max(1 - Math.max(this.outFor - 1, 0) * 2.5, 0) : 1;
    this.body.alpha = fade;
    this.shadow.alpha = fade;
    this.health.container.visible = !out;
    this.health.update(wizard.health / balance.wizard.health, elapsed);
    const charged = (readyAt: number, cooldown: number) =>
      1 - Math.max(readyAt - tick - blend, 0) / (cooldown * TICK_RATE);
    this.rings.clear();
    this.drawRing(52, glow[this.colour], charged(wizard.readyAt.lob, balance.lob.cooldown));
    this.drawRing(41, 0xffffff, charged(wizard.dodgeReadyAt, balance.dodge.cooldown));
    this.aimMark.rotation = Math.atan2(wizard.aim.y, wizard.aim.x);

    const charging = wizard.casting !== null && !wizard.casting.released;
    this.charge.visible = charging;
    if (charging) {
      this.charge.position.set(direction.x * startDistance, direction.y * startDistance - handHeight);
      this.charge.scale.set((0.3 + (0.9 * age) / windUp) * balance.fireball.size * 5);
    }
  }

  /** Fills clockwise, then brightens when `share` reaches 1. */
  private drawRing(radius: number, colour: number, share: number): void {
    const ready = share >= 1;
    if (!ready) this.rings.circle(0, 0, radius).stroke({ color: 0x0b1512, width: 6, alpha: 0.4 });
    const end = -Math.PI / 2 + Math.min(share, 0.9999) * Math.PI * 2;
    this.rings
      .moveTo(0, -radius)
      .arc(0, 0, radius, -Math.PI / 2, end)
      .stroke({ color: colour, width: ready ? 6 : 4, alpha: ready ? 0.9 : 0.5 });
  }
}
