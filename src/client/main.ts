import { VERSION } from "pixi.js";
import { TICK_RATE } from "../sim/config";

const status = document.querySelector("#status");
if (!status) throw new Error("Missing #status element");
status.textContent = `Setup OK. PixiJS ${VERSION}, ${TICK_RATE} ticks per second. No game yet.`;
