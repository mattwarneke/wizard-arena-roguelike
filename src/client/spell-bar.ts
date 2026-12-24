import { balance } from "../sim/config";
import type { Wizard } from "../sim/world";
import type { Colour } from "./art";
import { readiness } from "./readiness";
import { glow } from "./shapes";

/** Shorter cooldowns than this only sweep: a number would flicker by too fast to read. */
const numberFrom = 2;

const mouse = (lit: "left" | "right") => `<svg viewBox="0 0 14 18">
  <path d="${lit === "left" ? "M7 1a6 6 0 0 0-6 6v1h6z" : "M7 1a6 6 0 0 1 6 6v1H7z"}" fill="#fff"/>
  <rect x="1" y="1" width="12" height="16" rx="6" fill="none" stroke="#fff" stroke-width="1.5"/></svg>`;

/** Our own drawings, tinted with the player's magic colour. */
const icons = {
  fireball: `<path d="M4 25C13 21 14 12 26 11a10 10 0 1 1-1 20c-7 0-9-4-21-6z" fill="var(--glow)"/>
    <path d="M3 17c6 0 9-3 13-6M7 34c5 0 8-1 11-2" fill="none" stroke="var(--glow)" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="27" cy="21" r="5" fill="#fff6dc"/>`,
  lob: `<path d="M5 28C8 9 22 4 29 17" fill="none" stroke="var(--glow)" stroke-width="2.5" stroke-dasharray="4 4" stroke-linecap="round"/>
    <ellipse cx="28" cy="32" rx="10" ry="4" fill="none" stroke="var(--glow)" stroke-width="2.5"/>
    <circle cx="29" cy="21" r="6" fill="var(--glow)"/><circle cx="29" cy="21" r="2.8" fill="#fff6dc"/>`,
  dodge: `<path d="M17 9l11 11-11 11M26 9l11 11-11 11" fill="none" stroke="#fff6dc" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M3 14h9M6 20h11M3 26h9" stroke="var(--glow)" stroke-width="2.5" stroke-linecap="round"/>`,
};

interface Slot {
  name: string;
  key: string;
  icon: string;
  cooldown: number;
  readyAt: (wizard: Wizard) => number;
}

/** Left to right. A new spell only needs a line here. */
const slots: readonly Slot[] = [
  { name: "Fireball, left click", key: mouse("left"), icon: icons.fireball, cooldown: balance.fireball.cooldown, readyAt: (wizard) => wizard.readyAt.fireball },
  { name: "Lob, right click", key: mouse("right"), icon: icons.lob, cooldown: balance.lob.cooldown, readyAt: (wizard) => wizard.readyAt.lob },
  { name: "Dodge, Space", key: "Space", icon: icons.dodge, cooldown: balance.dodge.cooldown, readyAt: (wizard) => wizard.dodgeReadyAt },
];

/** The row of spells along the bottom, each with its key and cooldown. */
export class SpellBar {
  private readonly bar = document.querySelector<HTMLElement>("#spells")!;
  private readonly views = slots.map((slot) => {
    const box = document.createElement("div");
    box.className = "spell";
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", slot.name);
    box.innerHTML = `<svg class="icon" viewBox="0 0 40 40">${slot.icon}</svg><i class="shade"></i><b></b><span class="key">${slot.key}</span>`;
    this.bar.append(box);
    return { slot, box, number: box.querySelector("b")! };
  });

  /** Screen pixels to keep clear for the bar. */
  get height(): number {
    return this.bar.offsetHeight + 8;
  }

  setColour(colour: Colour): void {
    this.bar.style.setProperty("--glow", `#${glow[colour].toString(16).padStart(6, "0")}`);
  }

  update(wizard: Wizard, tick: number): void {
    this.bar.classList.toggle("out", wizard.returnsAt !== null);
    for (const { slot, box, number } of this.views) {
      const { ready, seconds, share } = readiness(tick, slot.readyAt(wizard), slot.cooldown);
      // Becoming ready starts the flash in the page's styles.
      box.classList.toggle("cooling", !ready);
      box.style.setProperty("--left", `${share * 360}deg`);
      const text = ready || slot.cooldown < numberFrom ? "" : String(Math.ceil(seconds));
      if (number.textContent !== text) number.textContent = text;
    }
  }
}
