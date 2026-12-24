import { AnimatedSprite, Container, type Application } from "pixi.js";
import { balance, TICK_RATE } from "../sim/config";
import { practiceTarget } from "../sim/practice";
import { advance, createWorld, type Fireball, type GameEvent, type Vector } from "../sim/world";
import { Actor } from "./actor";
import { colours, type Art, type Colour } from "./art";
import { Ground } from "./ground";
import { Input } from "./input";
import { between, glow, handHeight, smooth } from "./shapes";

const playerId = 1;
const targetId = 2;

/** Draws the world and feeds it commands. Never changes the world directly. */
export class Stage {
  private readonly world = createWorld([
    { x: -2.5, y: 0 },
    { x: 1.5, y: 0 },
  ]);
  private readonly input: Input;
  private readonly arena = new Container();
  /** Everything that shakes. Aiming reads the still container around it. */
  private readonly scene = new Container();
  private readonly magic = new Container();
  private readonly ground: Ground;
  private readonly actors: Map<number, Actor>;
  private readonly balls = new Map<number, { view: Container; previous: Vector }>();
  private behind = 0;
  private seconds = 0;
  /** Seconds left of the brief stop that gives a hit its weight. */
  private pause = 0;
  private shake = 0;

  constructor(private readonly app: Application, private readonly art: Art | null) {
    this.ground = new Ground(art);
    this.actors = new Map(
      this.world.wizards.map((wizard) => [
        wizard.id,
        new Actor(wizard, art, wizard.id === playerId ? "red" : "blue", wizard.id === playerId),
      ]),
    );
    const layer = (name: "floor" | "body" | "above") => {
      const children = [...this.actors.values()].map((actor) => actor[name]);
      return new Container({ children, sortableChildren: name === "body" });
    };
    this.scene.addChild(this.ground.container, layer("floor"), layer("body"), this.magic, layer("above"));
    this.arena.addChild(this.scene);
    app.stage.addChild(this.arena);
    this.input = new Input(app.canvas, (code) => {
      const choice = colours[Number(code.replace("Digit", "")) - 1];
      if (choice) this.chooseColour(choice);
    });
    app.ticker.add((ticker) => this.frame(Math.min(ticker.deltaMS / 1000, 0.1)));
  }

  /** The target always wears a different colour from the player. */
  private chooseColour(colour: Colour): void {
    this.actors.get(playerId)!.setColour(colour);
    this.actors.get(targetId)!.setColour(colour === "blue" ? "red" : "blue");
  }

  private frame(elapsed: number): void {
    this.fit();
    this.seconds += elapsed;
    const stopped = Math.min(this.pause, elapsed);
    this.pause -= stopped;
    this.behind += elapsed - stopped;
    while (this.behind >= 1 / TICK_RATE) {
      this.behind -= 1 / TICK_RATE;
      for (const actor of this.actors.values()) actor.remember();
      for (const ball of this.world.fireballs) this.balls.get(ball.id)!.previous = { ...ball.position };
      const commands = new Map([
        [playerId, this.input.read((screen) => this.toArena(screen))],
        [targetId, practiceTarget(this.world, targetId)],
      ]);
      for (const event of advance(this.world, commands)) this.react(event);
    }
    this.draw(this.behind * TICK_RATE, elapsed);
  }

  private react(event: GameEvent): void {
    switch (event.type) {
      case "fireballReleased": {
        const ball = this.world.fireballs.find((each) => each.id === event.fireball);
        if (!ball) return;
        const view = this.fireball(ball);
        this.balls.set(ball.id, { view, previous: { ...ball.position } });
        this.magic.addChild(view);
        return;
      }
      case "fireballFaded":
        return this.removeBall(event.fireball, event.owner, event.position, 1);
      case "wizardHit": {
        const strength = event.launch / balance.knockback.most;
        this.removeBall(event.fireball, event.by, event.position, 1.1 + strength);
        this.actors.get(event.wizard)!.struck();
        this.pause = 0.03 + strength * 0.06;
        this.shake = Math.max(this.shake, strength * 0.2);
        return;
      }
      case "wizardOut":
        this.shake = 0.2;
        return;
      case "wizardReturned":
        return this.actors.get(event.wizard)!.returned();
    }
  }

  private removeBall(id: number, owner: number, at: Vector, size: number): void {
    this.balls.get(id)?.view.destroy({ children: true });
    this.balls.delete(id);
    this.burst(at, this.actors.get(owner)!.colour, size);
  }

  private draw(blend: number, elapsed: number): void {
    this.ground.update(this.seconds);
    for (const actor of this.actors.values()) actor.draw(this.world.tick, blend, this.seconds, elapsed);
    for (const ball of this.world.fireballs) {
      const { view, previous } = this.balls.get(ball.id)!;
      const place = between(previous, ball.position, blend);
      view.position.set(place.x, place.y - handHeight);
    }
    this.shake *= Math.exp(-elapsed * 12);
    this.scene.position.set((Math.random() - 0.5) * 2 * this.shake, (Math.random() - 0.5) * 2 * this.shake);
  }

  private fireball(ball: Fireball): Container {
    const { colour } = this.actors.get(ball.owner)!;
    const view = new Container();
    const { size } = balance.fireball;
    const light = smooth();
    const lightStep = size * 36;
    for (let ring = 6; ring > 0; ring--) light.circle(0, 0, ring * lightStep).fill({ color: glow[colour], alpha: 0.07 });
    view.addChild(light);
    if (this.art) {
      const flame = new AnimatedSprite(this.art.fireball[colour]);
      // The painted flame flies to the left, with its centre near the front.
      flame.anchor.set(0.25, 0.5);
      flame.scale.set((size * 3.6) / 202);
      flame.animationSpeed = 0.25;
      flame.play();
      view.addChild(flame);
    } else {
      view.addChild(
        smooth()
          .poly([0, -size * 56, size * 240, 0, 0, size * 56])
          .fill({ color: glow[colour], alpha: 0.6 })
          .circle(0, 0, size * 64)
          .fill(glow[colour]),
      );
    }
    view.rotation = Math.atan2(ball.direction.y, ball.direction.x) + Math.PI;
    return view;
  }

  private burst(at: Vector, colour: Colour, size: number): void {
    if (!this.art) return;
    const burst = new AnimatedSprite(this.art.burst[colour]);
    burst.anchor.set(0.5);
    burst.scale.set((1.6 * size) / 587);
    burst.position.set(at.x, at.y - handHeight);
    burst.animationSpeed = 0.5;
    burst.loop = false;
    burst.onComplete = () => burst.destroy();
    burst.play();
    this.magic.addChild(burst);
  }

  private fit(): void {
    const { width, height } = this.app.screen;
    // Extra room at the top keeps a hat and health bar in view at the far edge.
    const across = 2 * balance.arena.radius + 1.3;
    const headroom = 1.3;
    const scale = Math.min(width / across, height / (across + headroom));
    this.arena.scale.set(scale);
    this.arena.position.set(width / 2, height / 2 + (headroom / 2) * scale);
  }

  private toArena(screen: Vector): Vector {
    return {
      x: (screen.x - this.arena.x) / this.arena.scale.x,
      y: (screen.y - this.arena.y) / this.arena.scale.y,
    };
  }
}
