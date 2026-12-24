import { Container, Graphics } from "pixi.js";
import type { Vector } from "../sim/world";
import { handHeight, smooth } from "./shapes";

const lifetime = 0.28;

/** The bright trail behind a dodge, stretching from where it began. */
export class Streak {
  readonly container = new Container();
  private readonly shape: Graphics = smooth();
  private from: Vector | null = null;
  private to: Vector = { x: 0, y: 0 };
  private age = 0;

  constructor() {
    this.container.addChild(this.shape);
  }

  start(from: Vector): void {
    this.from = { ...from };
    this.age = 0;
  }

  /** `following` is true while the dodge is still going, so the trail keeps growing. */
  draw(at: Vector, following: boolean, colour: number, elapsed: number): void {
    this.shape.clear();
    if (!this.from) return;
    if (following) this.to = { ...at };
    this.age += elapsed;
    if (this.age > lifetime) {
      this.from = null;
      return;
    }
    const { from, to } = this;
    const line = { x: (to.x - from.x) * 100, y: (to.y - from.y) * 100 };
    const length = Math.max(Math.hypot(line.x, line.y), 1);
    const left = 1 - this.age / lifetime;
    this.container.position.set(from.x, from.y - handHeight);
    for (const [width, alpha] of [[34, 0.25], [18, 0.45], [6, 0.8]] as const) {
      const side = { x: (-line.y / length) * width, y: (line.x / length) * width };
      this.shape
        .poly([0, 0, line.x + side.x, line.y + side.y, line.x - side.x, line.y - side.y])
        .fill({ color: width === 6 ? 0xffffff : colour, alpha: alpha * left });
    }
  }
}
