import { Application } from "pixi.js";
import { loadArt } from "./art";
import { showPoses } from "./poses";
import { Stage } from "./stage";

const app = new Application();
await app.init({ background: 0x14201c, resizeTo: window, antialias: true, autoDensity: true, resolution: window.devicePixelRatio });
document.body.prepend(app.canvas);

const art = await loadArt();
const poses = new URLSearchParams(location.search).get("poses");
if (poses !== null && art) showPoses(app, art, poses);
else new Stage(app, art);
document.body.dataset.ready = art ? "painted" : "placeholder";
