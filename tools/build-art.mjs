// Copies the art we use from the private art folder into public/art, which git ignores.
import fs from "node:fs";
import path from "node:path";
import { readAnchor, readClip, readLibrary, readRig } from "./unity.mjs";

const source = path.resolve(process.env.GAME_ART ?? "../game-art");
const target = path.resolve("public/art");
if (!fs.existsSync(source)) {
  console.log(`No art folder at ${source}. The game will use placeholder shapes.`);
  process.exit(0);
}

const people = path.join(source, "characters/mimu-sd-humans");
const motion = path.join(source, "animations/mimu-sd-humans");
const read = (...parts) => fs.readFileSync(path.join(...parts), "utf8");
fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });

const pictures = new Map();
for (const file of fs.readdirSync(path.join(people, "Sprites"), { recursive: true }))
  if (file.endsWith(".png.meta"))
    pictures.set(read(people, "Sprites", file).match(/^guid: (\w+)/m)[1], file.slice(0, -5));

const used = {};
const picture = (file) => {
  const name = file.replaceAll("\\", "/").replace(/\.png$/, "").replaceAll("/", "-");
  fs.copyFileSync(path.join(people, "Sprites", file), path.join(target, `${name}.png`));
  used[name] = readAnchor(read(people, "Sprites", `${file}.meta`));
  return name;
};

const mage = readLibrary(read(people, "Sprite Libraries/suit/Mage Sprite Library Asset.asset"));
const face = readLibrary(
  read(people, "Sprite Libraries/face", fs.readdirSync(path.join(people, "Sprite Libraries/face")).filter((f) => f.endsWith(".asset")).sort()[0]),
);
const labels = { ...mage.labels, ...face.labels };
const group = (name) =>
  Object.fromEntries(Object.entries(mage.groups[name]).map(([label, guid]) => [label, picture(pictures.get(guid))]));

const clips = {};
for (const file of fs.readdirSync(motion).filter((f) => f.endsWith(".anim")))
  clips[file.replace(".anim", "")] = readClip(read(motion, file), labels);

const character = {
  rig: readRig(read(people, "Prefabs/Character.prefab")),
  slots: {
    Body: group("Body"),
    "Body/Head": group("Head"),
    "Body/Back hand": group("Back arm"),
    "Body/Front hand": group("Front arm"),
    "Body/Back leg": group("Legs"),
    "Body/Front leg": group("Legs"),
    "Body/Head/Face": Object.fromEntries(
      Object.keys(face.labels).map((label, i) => [label, picture(`face/face5-${i + 1}.png`)]),
    ),
    "Body/Head/Hair": { Default: picture("hair/hair01.png") },
    "Body/Head/Hat": { Default: picture("hat/hat02.png") },
  },
  anchors: used,
  clips,
};
fs.writeFileSync(path.join(target, "character.json"), JSON.stringify(character));

// Fire effects come in the same four colours the wizards use.
const effects = {};
for (const [effect, folder] of [["fireball", "fire_ball"], ["burst", "flame_explode"]]) {
  effects[effect] = {};
  for (const colour of ["red", "blue", "green", "pink"]) {
    const from = path.join(source, "effects/fire", folder, colour);
    effects[effect][colour] = fs.readdirSync(from).filter((f) => f.endsWith(".png")).sort().map((file) => {
      fs.copyFileSync(path.join(from, file), path.join(target, file));
      return file.slice(0, -4);
    });
  }
}
fs.writeFileSync(path.join(target, "effects.json"), JSON.stringify(effects));
fs.copyFileSync(
  path.join(source, "ground/painted-grassland/SpriteMaps/GrasslandColor3@128x128.png"),
  path.join(target, "ground.png"),
);
console.log(`Art ready: ${Object.keys(used).length} pictures, ${Object.keys(clips).length} clips.`);
