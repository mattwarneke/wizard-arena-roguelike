import type { Command, Vector } from "../sim/world";

/** Turns keys and mouse into the same commands a bot will send. */
export class Input {
  private readonly held = new Set<string>();
  private readonly pointer: Vector = { x: 0, y: 0 };
  private pressed = false;
  private holding = false;

  constructor(target: HTMLElement, private readonly onKey: (code: string) => void) {
    window.addEventListener("keydown", (event) => {
      if (event.repeat) return;
      this.held.add(event.code);
      this.onKey(event.code);
    });
    window.addEventListener("keyup", (event) => this.held.delete(event.code));
    window.addEventListener("blur", () => {
      this.held.clear();
      this.holding = false;
    });
    window.addEventListener("pointermove", (event) => this.point(event));
    target.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      this.point(event);
      this.pressed = true;
      this.holding = true;
    });
    window.addEventListener("pointerup", () => (this.holding = false));
  }

  /** The mouse position in screen pixels. */
  get mouse(): Vector {
    return this.pointer;
  }

  /** Reads this tick's command. A quick click is remembered until it is read. */
  read(toArena: (screen: Vector) => Vector): Command {
    const axis = (less: string[], more: string[]) =>
      Number(more.some((key) => this.held.has(key))) - Number(less.some((key) => this.held.has(key)));
    const command = {
      move: {
        x: axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]),
        y: axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]),
      },
      aim: toArena(this.pointer),
      cast: this.pressed || this.holding,
    };
    this.pressed = false;
    return command;
  }

  private point(event: PointerEvent): void {
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
  }
}
