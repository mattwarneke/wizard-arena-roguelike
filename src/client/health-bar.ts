import { Container } from "pixi.js";
import { smooth } from "./shapes";

const width = 104;

/** Health above a wizard's hat. Lost health shows pale for a moment, so you see how much a hit took. */
export class HealthBar {
  readonly container = new Container();
  private readonly shape = smooth();
  private trailing = 1;

  constructor(private readonly colour: number) {
    this.container.addChild(this.shape);
  }

  update(share: number, elapsed: number): void {
    this.trailing = share > this.trailing ? share : Math.max(share, this.trailing - elapsed * 0.45);
    const left = -width / 2;
    this.shape.clear().roundRect(left - 3, -8, width + 6, 16, 5).fill({ color: 0x0b1512, alpha: 0.85 });
    if (this.trailing > 0) this.shape.rect(left, -5, width * this.trailing, 10).fill(0xfff0d0);
    if (share > 0) this.shape.rect(left, -5, width * share, 10).fill(this.colour);
  }
}
