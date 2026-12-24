import { AnimatedSprite, Container, Graphics, Sprite } from "pixi.js";
import { balance } from "../sim/config";
import type { Art } from "./art";
import { smooth } from "./shapes";

/** The safe ground, the burning ground around it and the line between them. */
export class Ground {
  readonly container = new Container();
  private readonly heat = smooth();
  private readonly flames: Container[] = [];

  constructor(private readonly art: Art | null) {
    const { safeRadius, radius } = balance.arena;
    const outer = (radius + 0.5) * 100;
    const safe = safeRadius * 100;
    this.container.addChild(smooth().circle(0, 0, outer).fill(0x26130f).stroke({ color: 0x0b1512, width: 14 }));
    // Hottest beside the safe ground, fading outwards.
    for (let width = 160; width > 0; width -= 20)
      this.heat.circle(0, 0, safe + width / 2).stroke({ color: 0xff4a12, width, alpha: 0.07 });
    this.container.addChild(this.heat, this.fire(), this.safeGround());
    this.container.addChild(
      smooth().circle(0, 0, safe).stroke({ color: 0xff7a22, width: 16, alpha: 0.35 }).circle(0, 0, safe).stroke({ color: 0xffc060, width: 5 }),
    );
  }

  update(seconds: number): void {
    this.heat.alpha = 0.85 + Math.sin(seconds * 2.2) * 0.15;
    if (this.art) return;
    this.flames.forEach((flame, index) => (flame.scale.y = 0.01 * (0.8 + Math.sin(seconds * 9 + index * 2) * 0.25)));
  }

  private fire(): Container {
    const { safeRadius, radius } = balance.arena;
    const fire = new Container();
    const spots = [0.5, 1.25, 2].flatMap((outward, ring) => {
      const count = 22 + ring * 4;
      return Array.from({ length: count }, (_, index) => {
        const angle = ((index + ring / 2 + Math.sin(index * 7 + ring) * 0.25) / count) * Math.PI * 2;
        const distance = Math.min(safeRadius + outward + Math.sin(index * 5) * 0.15, radius + 0.2);
        return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
      });
    });
    spots.sort((a, b) => a.y - b.y);
    spots.forEach((spot, index) => {
      const flame = this.art ? this.paintedFlame(this.art, index) : plainFlame();
      flame.position.copyFrom(spot);
      this.flames.push(flame);
      fire.addChild(flame);
    });
    return fire;
  }

  /** The fireball on its nose, with its tail licking upwards. Dim, so real fireballs stand out. */
  private paintedFlame(art: Art, index: number): Container {
    const flame = new AnimatedSprite(art.fireball.red);
    flame.anchor.set(0.25, 0.5);
    flame.rotation = -Math.PI / 2;
    flame.scale.set((0.75 + (index % 4) * 0.12) / 202);
    flame.animationSpeed = 0.12 + (index % 3) * 0.02;
    flame.tint = 0xd87858;
    flame.alpha = 0.8;
    flame.gotoAndPlay(index % art.fireball.red.length);
    return flame;
  }

  private safeGround(): Container {
    const safe = balance.arena.safeRadius;
    if (!this.art) return smooth().circle(0, 0, safe * 100).fill(0x2f5a46);
    const ground = new Container();
    const reach = Math.ceil(safe);
    for (let x = -reach; x < reach; x++)
      for (let y = -reach; y < reach; y++) {
        const tile = new Sprite(this.art.grass);
        tile.anchor.set(0.5);
        tile.position.set(x + 0.5, y + 0.5);
        tile.setSize(1.01);
        // Turning tiles hides the repeat. Dull ground lets the magic glow.
        tile.rotation = ((Math.abs(x * 7 + y * 13 + x * y * 5) % 4) * Math.PI) / 2;
        tile.tint = 0xa8828c;
        ground.addChild(tile);
      }
    const shape = smooth().circle(0, 0, safe * 100).fill(0xffffff);
    ground.addChild(shape);
    ground.mask = shape;
    return ground;
  }
}

const plainFlame = (): Graphics => smooth().poly([-10, 0, 10, 0, 0, -34]).fill({ color: 0xc4481c, alpha: 0.6 });
