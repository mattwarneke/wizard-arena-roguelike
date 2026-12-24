import { Text, type Application } from "pixi.js";
import type { Art } from "./art";
import { PaintedWizard } from "./wizard-view";

/** A page of clips frozen at six moments: open /?poses=run,push to compare them. */
export function showPoses(app: Application, art: Art, wanted: string): void {
  const names = wanted ? wanted.split(",") : Object.keys(art.character.clips);
  names.forEach((name, row) => {
    const label = new Text({ text: name, style: { fill: 0xffffff, fontSize: 14 } });
    label.position.set(8, row * 135 + 60);
    app.stage.addChild(label);
    for (let column = 0; column < 6; column++) {
      const wizard = new PaintedWizard(art);
      wizard.setColour("blue");
      wizard.showClip(name, (art.character.clips[name]!.duration * column) / 6);
      wizard.container.scale.set(0.85);
      wizard.container.position.set(190 + column * 130, row * 135 + 122);
      app.stage.addChild(wizard.container);
    }
  });
}
