import { Container, Graphics, Matrix as PixiMatrix, Sprite } from "pixi.js";
import type { Art, Colour } from "./art";
import { clipTime, poseRig, type Clip, type PoseSource } from "./rig/pose";

export interface WizardLook {
  seconds: number;
  /** Metres per second. */
  speed: number;
  facing: 1 | -1;
  /** 0 to 1 through the cast, or null when not casting. */
  cast: number | null;
  /** Sliding from a hit. */
  tumbling: boolean;
  dodging: boolean;
  /** Seconds since being beaten, or null while still in. */
  outFor: number | null;
}
export interface WizardView {
  readonly container: Container;
  setColour(colour: Colour): void;
  update(look: WizardLook): void;
}

/** Pixels per metre in the original art. */
const artScale = 100;
/** Matt prefers modest heads, so everything on the neck is drawn smaller. */
const headScale = 0.68;
/** The push clip gathers both hands, then thrusts them out. These moments suit a cast. */
const castClip = "push";
const castMoments = { gather: 0.45, thrust: 0.83, settle: 0.97 };
/** How far through the leap clip the wizard is stretched out in a lunge. */
const lunge = 0.7;
/** While running, only these parts cast, so the legs keep going. */
const upperBody = /hand|item|Head/;

export class PaintedWizard implements WizardView {
  readonly container = new Container({ sortableChildren: true });
  private readonly sprites = new Map<string, Sprite>();
  private colour: Colour = "red";

  constructor(private readonly art: Art) {
    for (const path of Object.keys(art.character.slots)) {
      const sprite = new Sprite();
      this.sprites.set(path, sprite);
      this.container.addChild(sprite);
    }
  }

  setColour(colour: Colour): void {
    this.colour = colour;
  }

  update(look: WizardLook): void {
    // The painted people face left.
    this.container.scale.x = -look.facing * Math.abs(this.container.scale.x);
    if (look.outFor !== null) {
      const { duration } = this.clip("die");
      return this.showClip("die", Math.min(look.outFor, duration * 0.999));
    }
    if (look.dodging) return this.showClip("leap", this.clip("leap").duration * lunge);
    const moving = look.tumbling || look.speed > 0.4;
    const base = this.clip(look.tumbling ? "fall" : moving ? "run" : "idle");
    const baseTime = clipTime(base, look.seconds);
    const cast = this.clip(castClip);
    const { gather, thrust, settle } = castMoments;
    const progress = look.cast ?? 0;
    const moment =
      progress < 0.5
        ? gather + (thrust - gather) * (progress * 2) ** 2
        : thrust + (settle - thrust) * (progress * 2 - 1);
    this.pose((path) =>
      look.cast !== null && (!moving || upperBody.test(path))
        ? { clip: cast, time: moment * cast.duration }
        : { clip: base, time: baseTime },
    );
  }

  /** Shows one clip exactly, for the pose sheet. */
  showClip(name: string, time: number): void {
    const clip = this.clip(name);
    this.pose(() => ({ clip, time }));
  }

  private clip(name: string): Clip {
    const clip = this.art.character.clips[name];
    if (!clip) throw new Error(`Missing clip: ${name}`);
    return clip;
  }

  private pose(source: PoseSource): void {
    const { rig, slots, anchors } = this.art.character;
    const joints = rig.map((joint) =>
      joint.path === "Body/Head" ? { ...joint, scaleX: headScale, scaleY: headScale } : joint,
    );
    for (const part of poseRig(joints, source)) {
      const sprite = this.sprites.get(part.path);
      const choices = slots[part.path];
      if (!sprite || !choices) continue;
      const name = (part.label && choices[part.label]) || Object.values(choices)[0]!;
      const texture = this.art.parts[this.colour][name]!;
      const [ax, ay] = anchors[name]!;
      const [a, b, c, d, x, y] = part.matrix;
      sprite.texture = texture;
      sprite.anchor.set(ax, ay);
      // The art was made with y pointing up; the screen has y pointing down.
      sprite.setFromMatrix(new PixiMatrix(a, -b, -c, d, x * artScale, -y * artScale));
      sprite.zIndex = -part.depth;
    }
  }
}

const plain: Record<Colour, number> = { red: 0xc43e2c, blue: 0x3480c8, green: 0x409654, pink: 0xbe4a96 };

/** Simple shapes for anyone without the private art. */
export class PlaceholderWizard implements WizardView {
  readonly container = new Container();
  private readonly shape = new Graphics();
  private readonly hand = new Graphics().circle(0, 0, 8).fill(0xffd3a8);

  constructor() {
    this.container.addChild(this.shape, this.hand);
    this.setColour("red");
  }

  setColour(colour: Colour): void {
    const fill = plain[colour];
    this.shape
      .clear()
      .poly([-26, 0, 26, 0, 13, -58, -13, -58])
      .fill(fill)
      .circle(0, -70, 20)
      .fill(0xffd3a8)
      .poly([-34, -80, 34, -80, 6, -128])
      .fill(fill);
  }

  update(look: WizardLook): void {
    const bounce = look.speed > 0.4 ? Math.abs(Math.sin(look.seconds * 12)) * 7 : Math.sin(look.seconds * 3) * 1.5;
    this.shape.y = -bounce;
    const reach = look.cast === null ? 0 : Math.sin(look.cast * Math.PI);
    this.hand.position.set(24 + reach * 20, -38 - bounce - reach * 18);
    this.container.scale.x = look.facing * Math.abs(this.container.scale.x);
    this.shape.rotation = look.outFor === null ? 0 : -Math.min(look.outFor * 5, 1.5);
    this.hand.visible = look.outFor === null;
  }
}
