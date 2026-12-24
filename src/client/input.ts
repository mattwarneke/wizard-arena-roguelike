import type { Command, Spell, Vector } from "../sim/world";

/** Mouse buttons, by the browser's numbering. The first one ready wins when both are held. */
const buttons: readonly [number, Spell][] = [
  [2, "lob"],
  [0, "fireball"],
];

/** A click made while busy still counts if it can be cast within this many ticks. */
const memory = 24;
/** Shorter for dodges: one that comes late is worse than none. */
const dodgeMemory = 9;

/** Turns keys and mouse into the same commands a bot will send. */
export class Input {
  private readonly held = new Set<string>();
  private readonly pointer: Vector = { x: 0, y: 0 };
  /** Quick clicks waiting to be cast: where they were made, and ticks before they are forgotten. */
  private readonly pressed = new Map<number, { at: Vector; left: number }>();
  private readonly holding = new Set<number>();
  /** Ticks left in which a tapped dodge still counts. */
  private dodge = 0;

  constructor(target: HTMLElement, private readonly onKey: (code: string) => void) {
    window.addEventListener("keydown", (event) => {
      if (event.repeat) return;
      this.held.add(event.code);
      if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) this.dodge = dodgeMemory;
      this.onKey(event.code);
    });
    window.addEventListener("keyup", (event) => this.held.delete(event.code));
    window.addEventListener("blur", () => {
      this.held.clear();
      this.holding.clear();
    });
    window.addEventListener("pointermove", (event) => this.point(event));
    target.addEventListener("pointerdown", (event) => {
      this.point(event);
      this.pressed.set(event.button, { at: { x: event.clientX, y: event.clientY }, left: memory });
      this.holding.add(event.button);
    });
    // With one button already down, the browser reports the next as a move.
    window.addEventListener("mousedown", (event) => {
      if (event.target !== target) return;
      this.pressed.set(event.button, { at: { x: event.clientX, y: event.clientY }, left: memory });
      this.holding.add(event.button);
    });
    target.addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("mouseup", (event) => this.holding.delete(event.button));
    window.addEventListener("pointerup", (event) => this.holding.delete(event.button));
  }

  /** The mouse position in screen pixels. */
  get mouse(): Vector {
    return this.pointer;
  }

  /** Reads this tick's command. A quick click is remembered until it is read. */
  read(toArena: (screen: Vector, spell: Spell | null) => Vector, isReady: (spell: Spell) => boolean, canDodge: boolean): Command {
    const axis = (less: string[], more: string[]) =>
      Number(more.some((key) => this.held.has(key))) - Number(less.some((key) => this.held.has(key)));
    const wanted = buttons.filter(([button]) => this.pressed.has(button) || this.holding.has(button));
    const cast = wanted.find(([, spell]) => isReady(spell))?.[1] ?? null;
    const button = buttons.find(([, spell]) => spell === cast)?.[0] ?? -1;
    const at = this.pressed.get(button)?.at ?? this.pointer;
    const command = {
      move: {
        x: axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]),
        y: axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]),
      },
      aim: toArena(at, cast),
      cast,
      dodge: this.dodge > 0 && canDodge,
    };
    this.dodge = command.dodge ? 0 : Math.max(this.dodge - 1, 0);
    this.pressed.delete(button);
    for (const [each, click] of this.pressed) if (--click.left <= 0) this.pressed.delete(each);
    return command;
  }

  private point(event: PointerEvent): void {
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
  }
}
