// Reads the small part of Unity's text formats that our painted characters use.
import { parse } from "yaml";

const documents = (text) => text.split(/^--- .*$/m).slice(1);
const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : null);

/** Unity stores a part's integer label id as if its bits were a decimal number. */
export function floatBits(value) {
  return new Int32Array(new Float32Array([value]).buffer)[0];
}

/** The rounded decimal can be a few bits out, so take the closest known label. */
export function labelFor(value, labels) {
  const bits = floatBits(value);
  let best = null;
  for (const [name, hash] of Object.entries(labels)) {
    const distance = Math.abs(hash - bits);
    if (distance < 64 && (!best || distance < best.distance)) best = { name, distance };
  }
  return best?.name ?? null;
}

const keys = (curve, read) =>
  curve.m_Curve.map((key) => [
    key.time,
    read(key.value),
    number(read(key.inSlope)),
    number(read(key.outSlope)),
  ]);

/** Keys are [time, value, slope in, slope out]. A null slope means "jump, don't blend". */
export function readClip(text, labels) {
  const clip = parse(documents(text)[0]).AnimationClip;
  const tracks = {};
  const track = (path) => (tracks[path ?? ""] ??= {});
  for (const { curve, path } of clip.m_PositionCurves)
    for (const axis of ["x", "y", "z"]) track(path)[axis] = keys(curve, (v) => v[axis]);
  for (const { curve, path } of clip.m_EulerCurves)
    track(path).angle = keys(curve, (v) => v.z);
  for (const { curve, path } of clip.m_ScaleCurves) {
    track(path).scaleX = keys(curve, (v) => v.x);
    track(path).scaleY = keys(curve, (v) => v.y);
  }
  for (const { curve, path, attribute } of clip.m_FloatCurves)
    if (attribute === "m_labelHash")
      track(path).label = curve.m_Curve
        .map((key) => [key.time, labelFor(key.value, labels)])
        .filter(([, name]) => name !== null);
  const settings = clip.m_AnimationClipSettings;
  return { duration: settings.m_StopTime, loop: settings.m_LoopTime === 1, tracks };
}

/** Rest position of every part, keyed by its path below the animated root. */
export function readRig(text) {
  const names = {};
  const transforms = {};
  for (const block of text.split(/^--- /m).slice(1)) {
    const id = block.match(/&(-?\d+)/)[1];
    if (/^GameObject:/m.test(block)) names[id] = block.match(/m_Name: (.*)/)[1].trim();
    if (!/^Transform:/m.test(block)) continue;
    const vector = (field) => parse(block.match(new RegExp(`${field}: (\\{.*\\})`))[1]);
    transforms[id] = {
      object: block.match(/m_GameObject: \{fileID: (-?\d+)/)[1],
      parent: block.match(/m_Father: \{fileID: (-?\d+)/)[1],
      position: vector("m_LocalPosition"),
      angle: vector("m_LocalEulerAnglesHint").z,
      scale: vector("m_LocalScale"),
    };
  }
  const pathOf = (id) => {
    const t = transforms[id];
    if (names[t.object] === "Character") return "";
    const parent = pathOf(t.parent);
    return parent ? `${parent}/${names[t.object]}` : names[t.object];
  };
  return Object.entries(transforms)
    .filter(([, t]) => transforms[t.parent])
    .map(([id, t]) => ({ path: pathOf(id), ...t.position, angle: t.angle, scaleX: t.scale.x, scaleY: t.scale.y }))
    .sort((a, b) => a.path.split("/").length - b.path.split("/").length || a.path.localeCompare(b.path));
}

/** Label name to id, and which picture each label uses, for one outfit. */
export function readLibrary(text) {
  const groups = {};
  const labels = {};
  for (const group of parse(documents(text)[0]).MonoBehaviour.m_Labels) {
    groups[group.m_Name] = {};
    for (const entry of group.m_CategoryList) {
      labels[entry.m_Name] = entry.m_Hash;
      groups[group.m_Name][entry.m_Name] = entry.m_Sprite.guid;
    }
  }
  return { groups, labels };
}

const presets = [[0.5, 0.5], [0, 1], [0.5, 1], [1, 1], [0, 0.5], [1, 0.5], [0, 0], [0.5, 0], [1, 0]];

/** Where a picture is held, as a fraction from its top left corner. */
export function readAnchor(meta) {
  const alignment = Number(meta.match(/^ {2}alignment: (\d+)/m)[1]);
  const custom = parse(meta.match(/^ {2}spritePivot: (\{.*\})/m)[1]);
  const [x, y] = presets[alignment] ?? [custom.x, custom.y];
  return [x, 1 - y];
}
