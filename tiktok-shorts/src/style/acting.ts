// Acting: keyframed pose for face, head and hands. Values move continuously between keys
// (smootherstep), so nothing jumps. Head follows the gaze with a short lag.

import {FaceP} from './face';

export type Pose = {
  brow: [number, number]; // [lift -1..1, slant -1..1]: slant > 0 pulls the inner ends down (anger), < 0 pulls them up (sorrow)
  asym: number; // -1..1: one-sided expression. > 0 raises the right brow and corner, < 0 the left (smirk, doubt)
  lid: [number, number]; // 0 open .. 1 heavy/closed (negative = wide open)
  squint: number; // 0..1 cheeks push the lower lids up (laughing, grinning)
  pupil: number; // pupil size factor, 1 normal, below 1 small (fear), above 1 large
  mouth: number; // -1 frown .. 1 smile
  open: number; // 0 closed .. 1 wide open
  nose: number; // 0..1 nose wrinkle (disgust)
  gaze: [number, number]; // pupils -1..1
  yaw: number; // head turn
  tilt: number; // head tilt
  lean: number; // torso lean forward (rad)
  flush: number; // 0..1 red cheeks (embarrassment, effort, anger)
  vein: number; // 0..1 red, pulsing temple with visible veins (anger)
  sweat: number; // 0..1 sweat drop at the top right of the head, dripping (embarrassment, worry)
  tear: number; // 0..1 tear running from the eyes (sorrow, shame)
  time: number; // seconds: drives the pulse, the drip and the micro motion; set by the caller
  hands: [[number, number], [number, number]]; // [left, right] wrist targets as [x, y] in figure units, x from the body centre line
};

export const REST: Pose = {
  brow: [0, 0], asym: 0, lid: [0, 0], squint: 0, pupil: 1, mouth: 0, open: 0, nose: 0, gaze: [0, 0],
  yaw: 0, tilt: 0, lean: 0, flush: 0, vein: 0, sweat: 0, tear: 0, time: 0,
  hands: [[-0.4, 0.86], [0.4, 0.86]],
};

export type Key = {t: number; p: Partial<Pose>};

const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mix2 = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
  brow: mix2(a.brow, b.brow, k),
  asym: lerp(a.asym, b.asym, k),
  lid: mix2(a.lid, b.lid, k),
  squint: lerp(a.squint, b.squint, k),
  pupil: lerp(a.pupil, b.pupil, k),
  mouth: lerp(a.mouth, b.mouth, k),
  open: lerp(a.open, b.open, k),
  nose: lerp(a.nose, b.nose, k),
  gaze: mix2(a.gaze, b.gaze, k),
  yaw: lerp(a.yaw, b.yaw, k),
  tilt: lerp(a.tilt, b.tilt, k),
  lean: lerp(a.lean, b.lean, k),
  flush: lerp(a.flush, b.flush, k),
  vein: lerp(a.vein, b.vein, k),
  sweat: lerp(a.sweat, b.sweat, k),
  tear: lerp(a.tear, b.tear, k),
  time: b.time,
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

// Named emotions. Each is a full expression that the keyed timeline can blend into and out of.
// The values are deliberately strong so each one reads at phone size.
export const EMOTIONS = {
  neutral: {},
  happy: {brow: [0.25, -0.1], mouth: 0.9, open: 0.25, squint: 0.7, flush: 0.12},
  laugh: {brow: [0.45, -0.25], mouth: 1, open: 0.9, squint: 1, lean: 0.05, flush: 0.2, tilt: -0.08},
  smug: {brow: [0.4, 0.3], asym: 0.8, lid: [0.5, 0.15], mouth: 0.6, open: 0, yaw: -0.2},
  angry: {brow: [-0.5, 0.95], mouth: -0.7, open: 0.45, lid: [0.25, 0.25], pupil: 0.8, flush: 0.7, vein: 1, lean: 0.05},
  contempt: {brow: [0.2, 0.3], asym: -0.8, lid: [0.4, 0.1], mouth: -0.3, open: 0, yaw: 0.15},
  sad: {brow: [0.15, -0.9], mouth: -0.9, open: 0, lid: [0.35, 0.35], tear: 0.8, lean: 0.06, gaze: [0, -0.4]},
  worried: {brow: [0.3, -0.8], mouth: -0.45, open: 0.1, lid: [0.1, 0.1], sweat: 1, gaze: [-0.2, 0]},
  scared: {brow: [0.95, -0.8], lid: [-0.5, -0.5], pupil: 0.45, mouth: -0.2, open: 0.7, flush: 0, lean: -0.05},
  surprised: {brow: [1, 0], lid: [-0.6, -0.6], pupil: 0.6, mouth: 0, open: 0.85, lean: -0.04},
  embarrassed: {brow: [0.2, -0.6], lid: [0.5, 0.6], gaze: [-0.6, -0.4], mouth: -0.4, open: 0, flush: 1, sweat: 1, tilt: -0.15, yaw: -0.2, asym: 0.2, lean: 0.08},
  disgust: {brow: [-0.4, 0.7], nose: 1, mouth: -0.85, open: 0, asym: -0.4, lid: [0.3, 0.6], tilt: 0.05},
  shame: {brow: [0.2, -0.6], mouth: -0.7, open: 0, tilt: -0.25, lean: 0.12, gaze: [-0.3, -0.9], lid: [0.4, 0.4], tear: 0.4},
  confused: {brow: [0.5, 0.2], asym: -0.6, lid: [0.3, 0.1], mouth: -0.3, open: 0.15, tilt: 0.2},
  bored: {brow: [-0.1, 0], lid: [0.8, 0.8], mouth: -0.2, open: 0, gaze: [0.3, -0.2], tilt: 0.1},
  proud: {brow: [0.2, 0], mouth: 0.8, open: 0, lean: 0.08, lid: [0.2, 0.2], gaze: [0, 0.2], tilt: -0.05},
} satisfies Record<string, Partial<Pose>>;

export type Emotion = keyof typeof EMOTIONS;

// A timeline in which each emotion holds for `hold` seconds, with a short blend into it.
// Every figure gets its own offset in the list, so all three show different emotions at once.
export const emotionTimeline = (order: Emotion[], hold: number, blend = 0.45): Key[] => {
  const keys: Key[] = [{t: 0, p: {}}];
  order.forEach((e, i) => {
    const start = i * hold;
    keys.push({t: start + blend, p: EMOTIONS[e]});
    keys.push({t: start + hold, p: EMOTIONS[e]});
  });
  return keys;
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
