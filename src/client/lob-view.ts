import { Container } from "pixi.js";
import { balance, TICK_RATE } from "../sim/config";
import type { Lob } from "../sim/world";
import { between, handHeight, smooth } from "./shapes";

/** How high the arc rises, in metres. */
const peak = 3.4;

/** A lob in flight and the mark where it will land. */
export class LobView {
  /** On the ground: a ring showing exactly who will be hit, filling up as the lob falls. */
  readonly mark = new Container();
  private readonly filling = smooth();

  constructor(private readonly lob: Lob, readonly flame: Container, colour: number) {
    const reach = balance.lob.radius * 100;
    const ring = smooth()
      .circle(0, 0, reach)
      .fill({ color: colour, alpha: 0.14 })
      .stroke({ color: 0x14100c, width: 11, alpha: 0.5 })
      .circle(0, 0, reach)
      .stroke({ color: colour, width: 6 });
    this.filling.circle(0, 0, reach).fill({ color: colour, alpha: 0.38 });
    this.mark.addChild(ring, this.filling);
    this.mark.position.copyFrom(lob.target);
  }

  draw(tick: number, blend: number): void {
    const { from, target, launchedAt, landsAt } = this.lob;
    const share = Math.min((tick + blend - launchedAt) / (landsAt - launchedAt), 1);
    const at = between(from, target, share);
    this.flame.position.set(at.x, at.y - handHeight * (1 - share) - 4 * peak * share * (1 - share));
    const seconds = (landsAt - launchedAt) / TICK_RATE;
    const climb = (handHeight - 4 * peak * (1 - 2 * share)) / seconds;
    // The painted flame points left.
    this.flame.rotation = Math.atan2((target.y - from.y) / seconds + climb, (target.x - from.x) / seconds) + Math.PI;
    this.filling.scale.set(0.01 * share);
  }

  destroy(): void {
    this.mark.destroy({ children: true });
    this.flame.destroy({ children: true });
  }
}
