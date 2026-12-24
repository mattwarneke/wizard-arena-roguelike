import { AnimatedSprite, Container } from "pixi.js";
import { TICK_RATE } from "../sim/config";
import type { Fire } from "../sim/world";
import type { Art, Colour } from "./art";
import { glow, smooth } from "./shapes";

const flameCount = 9;

/** A patch of burning ground, in the colour of whoever lit it. Its rim shows exactly where it burns. */
export class FireView {
  /** Scorched earth, drawn under everyone. */
  readonly ground = new Container();
  /** Flames, sorted in among the wizards and pillars. */
  readonly flames: Container[] = [];

  constructor(private readonly fire: Fire, art: Art | null, colour: Colour) {
    const reach = fire.radius * 100;
    this.ground.addChild(
      smooth()
        .circle(0, 0, reach)
        .fill({ color: 0x1c0d08, alpha: 0.6 })
        .circle(0, 0, reach)
        .fill({ color: glow[colour], alpha: 0.22 })
        .stroke({ color: glow[colour], width: 4, alpha: 0.7 }),
    );
    this.ground.position.copyFrom(fire.position);
    for (let i = 0; i < flameCount; i++) {
      // Sunflower spacing fills a circle evenly.
      const angle = i * 2.4;
      const distance = fire.radius * 0.85 * Math.sqrt((i + 0.5) / flameCount);
      const flame = art ? paintedFlame(art, colour, i) : plainFlame(colour);
      const holder = new Container({ children: [flame] });
      holder.position.set(fire.position.x + Math.cos(angle) * distance, fire.position.y + Math.sin(angle) * distance);
      holder.zIndex = holder.y;
      this.flames.push(holder);
    }
  }

  draw(tick: number): void {
    // Die down over the last half second, so you can tell when it is safe again.
    const left = Math.min(Math.max((this.fire.endsAt - tick) / TICK_RATE / 0.5, 0), 1);
    this.ground.alpha = left;
    for (const flame of this.flames) flame.scale.set(left);
  }

  destroy(): void {
    this.ground.destroy({ children: true });
    for (const flame of this.flames) flame.destroy({ children: true });
  }
}

/** The fireball on its nose, with its tail licking upwards. */
function paintedFlame(art: Art, colour: Colour, index: number): Container {
  const frames = art.fireball[colour];
  const flame = new AnimatedSprite(frames);
  flame.anchor.set(0.25, 0.5);
  flame.rotation = -Math.PI / 2;
  flame.scale.set((0.8 + (index % 3) * 0.15) / 202);
  flame.animationSpeed = 0.16 + (index % 3) * 0.03;
  flame.gotoAndPlay(index % frames.length);
  return flame;
}

const plainFlame = (colour: Colour) => smooth().poly([-10, 0, 10, 0, 0, -38]).fill({ color: glow[colour], alpha: 0.85 });
