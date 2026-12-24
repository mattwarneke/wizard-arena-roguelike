import { expect, test } from "vitest";
import { floatBits, labelFor, readAnchor, readClip } from "../tools/unity.mjs";

const bitsAsFloat = (id) => new Float32Array(new Int32Array([id]).buffer)[0];

test("label ids survive being stored as rounded decimals", () => {
  const labels = { Straight: 1100000000, Bend: -270000000 };
  expect(floatBits(bitsAsFloat(labels.Bend))).toBe(labels.Bend);
  for (const name of Object.keys(labels))
    expect(labelFor(Number(bitsAsFloat(labels[name]).toPrecision(7)), labels)).toBe(name);
  expect(labelFor(0, labels)).toBe(null);
});

test("anchors are measured from the top left", () => {
  expect(readAnchor("  alignment: 2\n  spritePivot: {x: 0.5, y: 0.5}")).toEqual([0.5, 0]);
  expect(readAnchor("  alignment: 9\n  spritePivot: {x: 0.2, y: 0.9}")[1]).toBeCloseTo(0.1);
});

test("a clip keeps its times, values and jumps", () => {
  const key = (time, z, slope) =>
    `      - {time: ${time}, value: {x: 0, y: 0, z: ${z}}, inSlope: {x: 0, y: 0, z: ${slope}}, outSlope: {x: 0, y: 0, z: ${slope}}}`;
  const clip = readClip(
    `--- !u!74 &1\nAnimationClip:\n  m_EulerCurves:\n  - curve:\n      m_Curve:\n${key(0, 5, 0)}\n${key(1, 9, "Infinity")}\n    path: Body\n  m_PositionCurves: []\n  m_ScaleCurves: []\n  m_FloatCurves: []\n  m_AnimationClipSettings: {m_StopTime: 1, m_LoopTime: 1}\n`,
    {},
  );
  expect(clip).toMatchObject({ duration: 1, loop: true });
  expect(clip.tracks.Body.angle).toEqual([[0, 5, 0, 0], [1, 9, null, null]]);
});
