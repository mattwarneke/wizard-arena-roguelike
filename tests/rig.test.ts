import { expect, test } from "vitest";
import { poseRig, sampleCurve, sampleLabel, type Clip, type Joint } from "../src/client/rig/pose";
import { dyeCloth } from "../src/client/rig/recolour";

const joint = (path: string, change: Partial<Joint> = {}): Joint => ({
  path, x: 0, y: 0, z: 0, angle: 0, scaleX: 1, scaleY: 1, ...change,
});

test("curves ease between keys and hold at the ends", () => {
  const keys: [number, number, number, number][] = [[0, 0, 0, 0], [1, 10, 0, 0]];
  expect(sampleCurve(keys, -1)).toBe(0);
  expect(sampleCurve(keys, 0.5)).toBe(5);
  expect(sampleCurve(keys, 0.25)).toBeLessThan(2.5);
  expect(sampleCurve(keys, 2)).toBe(10);
});

test("a null slope jumps instead of blending", () => {
  expect(sampleCurve([[0, 1, null, null], [1, 9, null, null]], 0.99)).toBe(1);
});

test("part swaps hold until the next one", () => {
  const keys: [number, string][] = [[0, "Leg1"], [0.5, "Leg2"]];
  expect(sampleLabel(keys, 0.4)).toBe("Leg1");
  expect(sampleLabel(keys, 0.5)).toBe("Leg2");
});

test("a hand follows the arm it hangs from", () => {
  const clip: Clip = { duration: 1, loop: true, tracks: { Body: { angle: [[0, 90, 0, 0]] } } };
  const posed = poseRig([joint(""), joint("Body", { y: 1 }), joint("Body/Hand", { x: 2 })], () => ({ clip, time: 0 }));
  const hand = posed.find((part) => part.path === "Body/Hand")!;
  expect(hand.matrix[4]).toBeCloseTo(0);
  expect(hand.matrix[5]).toBeCloseTo(3);
});

test("parts are listed from back to front", () => {
  const clip: Clip = { duration: 1, loop: true, tracks: {} };
  const posed = poseRig([joint(""), joint("Front", { z: -1 }), joint("Back", { z: 1 })], () => ({ clip, time: 0 }));
  expect(posed.map((part) => part.path)).toEqual(["Back", "", "Front"]);
});

test("dye changes cool cloth and leaves skin alone", () => {
  const pixels = new Uint8ClampedArray([100, 115, 130, 255, 255, 200, 160, 255]);
  dyeCloth(pixels, [200, 40, 40]);
  expect(pixels[0]).toBeGreaterThan(pixels[2]!);
  expect([...pixels.slice(4)]).toEqual([255, 200, 160, 255]);
});
