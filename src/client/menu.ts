import { levels, type Level } from "../sim/bot";

export type Result = "win" | "lose" | "draw";
const words: Record<Result, string> = { win: "You win!", lose: "You're out!", draw: "Both down!" };

/** The panel for choosing a rival and starting a duel. */
export class Menu {
  private readonly panel = document.querySelector<HTMLElement>("#menu")!;
  private readonly title = this.panel.querySelector<HTMLElement>("h1")!;
  private readonly go = this.panel.querySelector<HTMLButtonElement>("#go")!;
  private readonly choices = new Map<Level, HTMLButtonElement>();
  private level: Level = "easy";

  constructor(private readonly onGo: (level: Level) => void) {
    const row = this.panel.querySelector<HTMLElement>("#levels")!;
    for (const level of levels) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = level[0]!.toUpperCase() + level.slice(1);
      button.addEventListener("click", (event) => {
        this.choose(level);
        // After a mouse click, give the keyboard back to the game so Space dodges.
        if (event.detail > 0) button.blur();
      });
      row.append(button);
      this.choices.set(level, button);
    }
    this.go.addEventListener("click", () => this.start());
    this.choose(this.level);
  }

  get isOpen(): boolean {
    return !this.panel.hidden;
  }

  start(): void {
    this.panel.hidden = true;
    // Otherwise the hidden button keeps the keyboard.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.onGo(this.level);
  }

  showPractice(): void {
    this.open("Practice", "GO!", false);
  }
  showResult(result: Result): void {
    this.open(words[result], "Go again!", true);
  }

  private open(title: string, go: string, central: boolean): void {
    this.title.textContent = title;
    this.go.textContent = go;
    this.panel.classList.toggle("central", central);
    this.panel.hidden = false;
  }

  private choose(level: Level): void {
    this.level = level;
    for (const [each, button] of this.choices) button.setAttribute("aria-pressed", String(each === level));
  }
}
