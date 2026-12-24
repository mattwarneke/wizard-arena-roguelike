import { Assets, Rectangle, Texture } from "pixi.js";
import { dyeCloth, type Rgb } from "./rig/recolour";
import type { Clip, Joint } from "./rig/pose";

export const colours = ["red", "blue", "green", "pink"] as const;
export type Colour = (typeof colours)[number];

const dyes: Record<Colour, Rgb> = {
  red: [196, 62, 44],
  blue: [52, 128, 200],
  green: [64, 150, 84],
  pink: [190, 74, 150],
};

export interface CharacterData {
  rig: Joint[];
  slots: Record<string, Record<string, string>>;
  anchors: Record<string, [number, number]>;
  clips: Record<string, Clip>;
}
export interface Art {
  character: CharacterData;
  parts: Record<Colour, Record<string, Texture>>;
  fireball: Record<Colour, Texture[]>;
  burst: Record<Colour, Texture[]>;
  grass: Texture;
}

/** Null when the private art isn't here, as in a fresh public checkout. */
export async function loadArt(): Promise<Art | null> {
  const character = await loadJson<CharacterData>("character");
  const effects = await loadJson<Record<"fireball" | "burst", Record<Colour, string[]>>>("effects");
  if (!character || !effects) return null;

  const pictures = await Promise.all(
    Object.keys(character.anchors).map(async (name) => [name, await loadPixels(name)] as const),
  );
  const frames = async (names: string[]) =>
    Promise.all(names.map((name) => Assets.load<Texture>(url(`${name}.png`))));
  const byColour = async <T>(make: (colour: Colour) => Promise<T> | T) =>
    Object.fromEntries(
      await Promise.all(colours.map(async (colour) => [colour, await make(colour)])),
    ) as Record<Colour, T>;

  const ground = await Assets.load<Texture>(url("ground.png"));
  return {
    character,
    parts: await byColour((colour) =>
      Object.fromEntries(
        pictures.map(([name, pixels]) => [
          name,
          /^(body|hat)/.test(name) ? dyed(pixels, dyes[colour]) : dyed(pixels, null),
        ]),
      ),
    ),
    fireball: await byColour((colour) => frames(effects.fireball[colour])),
    burst: await byColour((colour) => frames(effects.burst[colour])),
    grass: new Texture({ source: ground.source, frame: new Rectangle(1026, 130, 124, 124) }),
  };
}

const url = (file: string) => `${import.meta.env.BASE_URL}art/${file}`;

async function loadJson<T>(name: string): Promise<T | null> {
  const response = await fetch(url(`${name}.json`));
  // The dev server answers missing files with the page itself, so check the type too.
  const isJson = response.headers.get("content-type")?.includes("json");
  return response.ok && isJson ? ((await response.json()) as T) : null;
}

async function loadPixels(name: string): Promise<ImageData> {
  const image = new Image();
  image.src = url(`${name}.png`);
  await image.decode();
  const context = canvas(image.width, image.height);
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height);
}

function dyed(pixels: ImageData, dye: Rgb | null): Texture {
  const copy = new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
  if (dye) dyeCloth(copy.data, dye);
  const context = canvas(pixels.width, pixels.height);
  context.putImageData(copy, 0, 0);
  return Texture.from(context.canvas);
}

function canvas(width: number, height: number): CanvasRenderingContext2D {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const context = element.getContext("2d");
  if (!context) throw new Error("This browser cannot draw to a canvas");
  return context;
}
