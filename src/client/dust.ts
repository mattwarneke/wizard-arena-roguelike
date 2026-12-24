import { Container, Graphics } from "pixi.js";
import type { Vector } from "../sim/world";
import { smooth } from "./shapes";

interface Puff {
  shape: Graphics;
  drift: Vector;
  age: number;
}
const lifetime = 0.45;

/** Little clouds of grit where something heavy lands. */
export class Dust {
  readonly container = new Container();
  private puffs: Puff[] = [];

  /** `strength` runs from 0 to 1. */
  kick(at: Vector, strength: number): void {
    const count = 5 + Math.round(strength * 7);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 0.8 + Math.random() * (1 + strength * 2);
      const shape = smooth().circle(0, 0, 8 + Math.random() * 10).fill(0xcfc8b4);
      shape.position.set(at.x, at.y - 0.4);
      this.container.addChild(shape);
      this.puffs.push({ shape, drift: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed * 0.7 }, age: 0 });
    }
  }

  update(elapsed: number): void {
    this.puffs = this.puffs.filter((puff) => {
      puff.age += elapsed;
      if (puff.age >= lifetime) {
        puff.shape.destroy();
        return false;
      }
      puff.shape.x += puff.drift.x * elapsed;
      puff.shape.y += puff.drift.y * elapsed;
      puff.shape.alpha = 0.7 * (1 - puff.age / lifetime);
      puff.shape.scale.set(0.01 * (1 + puff.age * 2));
      return true;
    });
  }
}
