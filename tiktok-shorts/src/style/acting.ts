// Acting: keyframed pose for face, head and hands. Values move continuously between keys
// (smootherstep), so nothing jumps. Head follows the gaze with a short lag.

import {FaceP} from './face';

export type Pose = {
  brow: [number, number]; // [lift -1..1, slant -1..1]: slant > 0 pulls the inner ends down (anger)
  lid: [number, number]; // 0 open .. 1 heavy/closed (negative = wide open)
  mouth: number; // -1 frown .. 1 smile
  open: number; // 0 closed .. 1 wide open
  gaze: [number, number]; // pupils -1..1
  yaw: number; // head turn
  tilt: number; // head tilt
  lean: number; // torso lean forward (rad)
  hands: [[number, number], [number, number]]; // [left, right] wrist targets as [x, y] in figure units, x from the body centre line
};

export const REST: Pose = {
  brow: [0, 0], lid: [0, 0], mouth: 0, open: 0, gaze: [0, 0],
  yaw: 0, tilt: 0, lean: 0, hands: [[-0.42, 1.25], [0.42, 1.25]],
};

export type Key = {t: number; p: Partial<Pose>};

const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mix2 = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
  brow: mix2(a.brow, b.brow, k),
  lid: mix2(a.lid, b.lid, k),
  mouth: lerp(a.mouth, b.mouth, k),
  open: lerp(a.open, b.open, k),
  gaze: mix2(a.gaze, b.gaze, k),
  yaw: lerp(a.yaw, b.yaw, k),
  tilt: lerp(a.tilt, b.tilt, k),
  lean: lerp(a.lean, b.lean, k),
  hands: [mix2(a.hands[0], b.hands[0], k), mix2(a.hands[1], b.hands[1], k)],
});

// Pose at time t (seconds) from a keyed list. Missing fields fall back to REST.
export const sample = (keys: Key[], t: number): Pose => {
  const full = keys.map((k) => ({t: k.t, p: {...REST, ...k.p} as Pose}));
  if (t <= full[0].t) return full[0].p;
  for (let i = 0; i < full.length - 1; i++) {
    const a = full[i];
    const b = full[i + 1];
    if (t <= b.t) return mixPose(a.p, b.p, ease((t - a.t) / (b.t - a.t)));
  }
  return full[full.length - 1].p;
};

// Blinks at fixed times (30 fps, each closes and reopens in about 4 frames).
const BLINKS = [0.7, 2.1, 3.6, 5.3, 6.5, 7.4];
export const blinkAt = (t: number) => {
  for (const b of BLINKS) {
    const d = t - b;
    if (d >= 0 && d < 0.14) return Math.sin((d / 0.14) * Math.PI);
  }
  return 0;
};

export const faceOf = (p: Pose): FaceP => ({brow: p.brow, lid: p.lid, mouth: p.mouth, open: p.open, gaze: p.gaze});
