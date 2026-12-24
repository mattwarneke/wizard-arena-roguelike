/** [time, value, slope in, slope out]. A null slope jumps instead of blending. */
export type Key = [number, number, number | null, number | null];

export interface Track {
  x?: Key[];
  y?: Key[];
  z?: Key[];
  angle?: Key[];
  scaleX?: Key[];
  scaleY?: Key[];
  label?: [number, string][];
}
export interface Clip {
  duration: number;
  loop: boolean;
  tracks: Record<string, Track>;
}
export interface Joint {
  path: string;
  x: number;
  y: number;
  z: number;
  angle: number;
  scaleX: number;
  scaleY: number;
}
/** a, b, c, d, tx, ty with y pointing up, as the art was made. */
export type Matrix = [number, number, number, number, number, number];
export interface PosedPart {
  path: string;
  matrix: Matrix;
  /** Bigger is further from the viewer. */
  depth: number;
  label: string | undefined;
}
/** Which clip and moment each part takes its pose from. */
export type PoseSource = (path: string) => { clip: Clip; time: number };

export function sampleCurve(keys: Key[], time: number): number {
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (!first || !last) return 0;
  if (time <= first[0]) return first[1];
  if (time >= last[0]) return last[1];
  const next = keys.findIndex((key) => key[0] > time);
  const a = keys[next - 1]!;
  const b = keys[next]!;
  if (a[3] === null || b[2] === null) return a[1];
  const span = b[0] - a[0];
  const t = (time - a[0]) / span;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * a[1] +
    (t3 - 2 * t2 + t) * span * a[3] +
    (-2 * t3 + 3 * t2) * b[1] +
    (t3 - t2) * span * b[2]
  );
}

export function sampleLabel(keys: [number, string][] | undefined, time: number): string | undefined {
  let found = keys?.[0]?.[1];
  for (const [at, label] of keys ?? []) if (at <= time) found = label;
  return found;
}

export const clipTime = (clip: Clip, seconds: number): number =>
  clip.loop && clip.duration > 0 ? seconds % clip.duration : Math.min(seconds, clip.duration);

/** Joints must list parents before children. */
export function poseRig(joints: Joint[], source: PoseSource): PosedPart[] {
  const done = new Map<string, PosedPart>();
  for (const joint of joints) {
    const { clip, time } = source(joint.path);
    const track = clip.tracks[joint.path] ?? {};
    const value = (name: "x" | "y" | "z" | "angle" | "scaleX" | "scaleY") => {
      const keys = track[name];
      return keys ? sampleCurve(keys, time) : joint[name];
    };
    const radians = (value("angle") * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const [sx, sy] = [value("scaleX"), value("scaleY")];
    const local: Matrix = [cos * sx, sin * sx, -sin * sy, cos * sy, value("x"), value("y")];
    const parentPath = joint.path.includes("/") ? joint.path.slice(0, joint.path.lastIndexOf("/")) : "";
    const parent = joint.path === "" ? undefined : done.get(parentPath);
    done.set(joint.path, {
      path: joint.path,
      matrix: parent ? multiply(parent.matrix, local) : local,
      depth: (parent?.depth ?? 0) + value("z"),
      label: sampleLabel(track.label, time),
    });
  }
  return [...done.values()].sort((a, b) => b.depth - a.depth);
}

function multiply(p: Matrix, m: Matrix): Matrix {
  return [
    p[0] * m[0] + p[2] * m[1],
    p[1] * m[0] + p[3] * m[1],
    p[0] * m[2] + p[2] * m[3],
    p[1] * m[2] + p[3] * m[3],
    p[0] * m[4] + p[2] * m[5] + p[4],
    p[1] * m[4] + p[3] * m[5] + p[5],
  ];
}
