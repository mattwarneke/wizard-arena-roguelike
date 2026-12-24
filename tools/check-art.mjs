// Stops purchased art or sound from reaching this public repo.
// Only add a path here if we made the file or its licence allows sharing it.
import { execFileSync } from "node:child_process";

const approved = new Set([]);
const media =
  /\.(png|jpe?g|gif|webp|avif|bmp|tga|psd|ai|eps|svg|wav|mp3|ogg|flac|m4a|mp4|webm|ttf|otf|woff2?|glb|gltf|fbx|anim|prefab|unitypackage|zip|rar|7z)$/i;

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0");
const blocked = files.filter((file) => media.test(file) && !approved.has(file));

if (blocked.length > 0) {
  console.error("Art or sound files that are not approved for this public repo:");
  for (const file of blocked) console.error(`  ${file}`);
  console.error("Unstage them, or approve them in tools/check-art.mjs.");
  process.exit(1);
}
