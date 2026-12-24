export type Rgb = [number, number, number];

/**
 * Dyes grey-blue cloth and leaves skin, leather and hair alone. The outfit was painted
 * cool on purpose, so "at least as blue as it is red" picks out only the cloth.
 */
export function dyeCloth(pixels: Uint8ClampedArray, dye: Rgb): void {
  for (let i = 0; i < pixels.length; i += 4) {
    const red = pixels[i]!;
    const green = pixels[i + 1]!;
    const blue = pixels[i + 2]!;
    if (blue < red + 4) continue;
    const light = (0.3 * red + 0.59 * green + 0.11 * blue) / 128;
    for (let c = 0; c < 3; c++) {
      const value = dye[c]! * Math.min(light, 1);
      pixels[i + c] = light > 1 ? value + (255 - value) * Math.min((light - 1) * 0.8, 1) : value;
    }
  }
}
