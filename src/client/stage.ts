import { AnimatedSprite, Container, Graphics, Sprite, type Application } from "pixi.js";
import { balance, TICK_RATE } from "../sim/config";
import { advance, createWorld, type Fireball, type GameEvent, type Vector } from "../sim/world";
import { colours, type Art, type Colour } from "./art";
import { Input } from "./input";
import { PaintedWizard, PlaceholderWizard, type WizardView } from "./wizard-view";

/** Hand height in metres: magic is drawn this far above the ground it really travels over. */
const handHeight = 0.55;
const glow: Record<Colour, number> = { red: 0xff8a2a, blue: 0x5fd8ff, green: 0x8cf26a, pink: 0xff7ad8 };

/** Shapes drawn in centimetres: curves turn blocky when drawn in whole metres. */
const smooth = () => new Graphics({ scale: 0.01 });

/** Draws the world and feeds it the player's commands. Never changes the world directly. */
export class Stage {
  private readonly world = createWorld();
  private readonly input: Input;
  private readonly arena = new Container();
  private readonly magic = new Container();
  private readonly shadow = smooth().ellipse(0, 0, 34, 13).fill({ color: 0x000000, alpha: 0.35 });
  private readonly aimMark = smooth();
  private readonly charge = new Container();
  private readonly chargeLight = smooth();
  private readonly view: WizardView;
  private readonly balls = new Map<number, { view: Container; previous: Vector }>();
  private previous: Vector = { x: 0, y: 0 };
  private colour: Colour = "red";
  private facing: 1 | -1 = 1;
  private behind = 0;
  private seconds = 0;

  constructor(private readonly app: Application, private readonly art: Art | null) {
    this.view = art ? new PaintedWizard(art) : new PlaceholderWizard();
    this.view.container.scale.set(1.25 / 100);
    this.arena.addChild(this.ground(), this.aimMark, this.shadow, this.view.container, this.charge, this.magic);
    this.charge.addChild(this.chargeLight);
    app.stage.addChild(this.arena);
    this.input = new Input(app.canvas, (code) => {
      const choice = colours[Number(code.replace("Digit", "")) - 1];
      if (choice) this.setColour(choice);
    });
    this.setColour("red");
    app.ticker.add((ticker) => this.frame(Math.min(ticker.deltaMS / 1000, 0.1)));
  }

  private setColour(colour: Colour): void {
    this.colour = colour;
    this.view.setColour(colour);
    this.aimMark.clear().poly([78, 0, 60, -11, 60, 11]).fill({ color: glow[colour], alpha: 0.9 });
    this.chargeLight.clear();
    for (let ring = 4; ring > 0; ring--)
      this.chargeLight.circle(0, 0, ring * 7).fill({ color: ring === 1 ? 0xffffff : glow[colour], alpha: 0.3 });
  }

  private frame(elapsed: number): void {
    this.fit();
    this.behind += elapsed;
    this.seconds += elapsed;
    const wizard = this.world.wizards[0]!;
    while (this.behind >= 1 / TICK_RATE) {
      this.behind -= 1 / TICK_RATE;
      this.previous = { ...wizard.position };
      for (const ball of this.world.fireballs) this.balls.get(ball.id)!.previous = { ...ball.position };
      const command = this.input.read((screen) => this.toArena(screen));
      for (const event of advance(this.world, new Map([[wizard.id, command]]))) this.react(event);
    }
    this.draw(this.behind * TICK_RATE);
  }

  private react(event: GameEvent): void {
    if (event.type === "fireballReleased") {
      const ball = this.world.fireballs.find((each) => each.id === event.fireball)!;
      const view = this.fireball(ball);
      this.balls.set(ball.id, { view, previous: { ...ball.position } });
      this.magic.addChild(view);
    } else if (event.type === "fireballFaded") {
      this.balls.get(event.fireball)?.view.destroy({ children: true });
      this.balls.delete(event.fireball);
      this.burst(event.position);
    }
  }

  private draw(blend: number): void {
    const between = (from: Vector, to: Vector) => ({
      x: from.x + (to.x - from.x) * blend,
      y: from.y + (to.y - from.y) * blend,
    });
    const wizard = this.world.wizards[0]!;
    const at = between(this.previous, wizard.position);
    const direction = wizard.casting?.direction ?? wizard.aim;
    if (Math.abs(direction.x) > 0.08) this.facing = direction.x > 0 ? 1 : -1;

    const { windUp, recovery } = balance.fireball;
    const age = wizard.casting ? (this.world.tick - wizard.casting.startedAt + blend) / TICK_RATE : 0;
    this.view.container.position.copyFrom(at);
    this.shadow.position.copyFrom(at);
    this.view.update({
      seconds: this.seconds,
      speed: Math.hypot(wizard.velocity.x, wizard.velocity.y),
      facing: this.facing,
      cast: wizard.casting ? Math.min(age / (windUp + recovery), 1) : null,
    });
    this.aimMark.position.copyFrom(at);
    this.aimMark.rotation = Math.atan2(wizard.aim.y, wizard.aim.x);

    const charging = wizard.casting !== null && !wizard.casting.released;
    this.charge.visible = charging;
    if (charging) {
      const { startDistance } = balance.fireball;
      this.charge.position.set(at.x + direction.x * startDistance, at.y + direction.y * startDistance - handHeight);
      this.charge.scale.set(0.3 + (0.9 * age) / windUp);
    }
    for (const ball of this.world.fireballs) {
      const { view, previous } = this.balls.get(ball.id)!;
      const place = between(previous, ball.position);
      view.position.set(place.x, place.y - handHeight);
    }
  }

  private fireball(ball: Fireball): Container {
    const view = new Container();
    const light = smooth();
    for (let ring = 6; ring > 0; ring--) light.circle(0, 0, ring * 9).fill({ color: glow[this.colour], alpha: 0.07 });
    view.addChild(light);
    if (this.art) {
      const flame = new AnimatedSprite(this.art.fireball[this.colour]);
      // The painted flame flies to the left, with its centre near the front.
      flame.anchor.set(0.25, 0.5);
      flame.scale.set(0.9 / 202);
      flame.animationSpeed = 0.25;
      flame.play();
      view.addChild(flame);
    } else {
      view.addChild(
        smooth().poly([0, -14, 60, 0, 0, 14]).fill({ color: glow[this.colour], alpha: 0.6 }).circle(0, 0, 16).fill(glow[this.colour]),
      );
    }
    view.rotation = Math.atan2(ball.direction.y, ball.direction.x) + Math.PI;
    return view;
  }

  private burst(at: Vector): void {
    if (!this.art) return;
    const burst = new AnimatedSprite(this.art.burst[this.colour]);
    burst.anchor.set(0.5);
    burst.scale.set(1.1 / 587);
    burst.position.set(at.x, at.y - handHeight);
    burst.animationSpeed = 0.5;
    burst.loop = false;
    burst.onComplete = () => burst.destroy();
    burst.play();
    this.magic.addChild(burst);
  }

  private ground(): Container {
    const ground = new Container();
    const edge = balance.arena.radius + 0.5;
    if (this.art) {
      for (let x = -edge; x < edge; x++)
        for (let y = -edge; y < edge; y++) {
          const tile = new Sprite(this.art.grass);
          tile.anchor.set(0.5);
          tile.position.set(x + 0.5, y + 0.5);
          tile.setSize(1.01);
          // Turning tiles hides the repeat. Dull ground lets the magic glow.
          tile.rotation = ((Math.abs(x * 7 + y * 13 + x * y * 5) % 4) * Math.PI) / 2;
          tile.tint = 0xa8828c;
          ground.addChild(tile);
        }
      const shape = smooth().circle(0, 0, edge * 100).fill(0xffffff);
      ground.addChild(shape);
      ground.mask = shape;
    } else {
      ground.addChild(smooth().circle(0, 0, edge * 100).fill(0x2f5a46));
    }
    const rim = smooth().circle(0, 0, edge * 100).stroke({ color: 0x0b1512, width: 14 });
    return new Container({ children: [ground, rim] });
  }

  private fit(): void {
    const { width, height } = this.app.screen;
    this.arena.scale.set(Math.min(width, height) / (2 * balance.arena.radius + 1.8));
    this.arena.position.set(width / 2, height / 2);
  }

  private toArena(screen: Vector): Vector {
    return {
      x: (screen.x - this.arena.x) / this.arena.scale.x,
      y: (screen.y - this.arena.y) / this.arena.scale.y,
    };
  }
}
