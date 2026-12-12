// Acting: keyframed pose for face, head and hands. Values move between keys (smootherstep), so
// nothing jumps. Each emotion has a quick attack with a small overshoot, then settles, and some
// emotions keep moving while they hold (quiver, shake, bob). Head follows the gaze with a short lag.

import {FaceP} from './face';

// One hand: curl of thumb, index, middle, ring and little finger (0 straight .. 1 folded), spread of the
// fingers (0 together .. 1 fanned), and the palm's rotation against the forearm (rad).
export type Hand = {c: [number, number, number, number, number]; s: number; r: number};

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
  quiver: number; // 0..1 lower lip trembles (sorrow, fear, shame)
  shake: number; // 0..1 quick eye jitter (fear, anger)
  bob: number; // 0..1 head bobs up and down (laughing, pride, embarrassment)
  time: number; // seconds: drives the pulse, the drip and the micro motion; set by the caller
  hands: [[number, number], [number, number]]; // [left, right] wrist targets as [x, y] in figure units, x from the body centre line
  fingers: [Hand, Hand]; // [left, right] hand shape
};

// Hand shapes. Curl values run thumb, index, middle, ring, little finger.
export const HANDS = {
  relaxed: {c: [0.2, 0.25, 0.3, 0.35, 0.4], s: 0.15, r: 0} as Hand,
  open: {c: [0, 0, 0, 0, 0], s: 1, r: 0} as Hand,
  point: {c: [0.9, 0.05, 0.9, 0.95, 1], s: 0.1, r: 0} as Hand,
  fist: {c: [0.85, 1, 1, 1, 1], s: 0, r: 0} as Hand,
  peace: {c: [0.9, 0.05, 0.05, 1, 1], s: 0.7, r: 0} as Hand,
  thumbsUp: {c: [0, 1, 1, 1, 1], s: 0, r: 0} as Hand,
};

export const REST: Pose = {
  brow: [0, 0], asym: 0, lid: [0, 0], squint: 0, pupil: 1, mouth: 0, open: 0, nose: 0, gaze: [0, 0],
  yaw: 0, tilt: 0, lean: 0, flush: 0, vein: 0, sweat: 0, tear: 0, quiver: 0, shake: 0, bob: 0, time: 0,
  hands: [[-0.42, 0.98], [0.42, 0.98]],
  fingers: [HANDS.relaxed, HANDS.relaxed],
};

export type Key = {t: number; p: Partial<Pose>};

const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp1 = (x: number) => Math.max(-1, Math.min(1, x));
const mix2 = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

const mixHand = (a: Hand, b: Hand, k: number): Hand => ({
  c: [lerp(a.c[0], b.c[0], k), lerp(a.c[1], b.c[1], k), lerp(a.c[2], b.c[2], k), lerp(a.c[3], b.c[3], k), lerp(a.c[4], b.c[4], k)],
  s: lerp(a.s, b.s, k),
  r: lerp(a.r, b.r, k),
});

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
  quiver: lerp(a.quiver, b.quiver, k),
  shake: lerp(a.shake, b.shake, k),
  bob: lerp(a.bob, b.bob, k),
  time: b.time,
  hands: [mix2(a.hands[0], b.hands[0], k), mix2(a.hands[1], b.hands[1], k)],
  fingers: [mixHand(a.fingers[0], b.fingers[0], k), mixHand(a.fingers[1], b.fingers[1], k)],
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

// Named emotions. Strong values, so each one reads at phone size.
// quiver / shake / bob are amplitudes for movement while the emotion holds.
export const EMOTIONS = {
  neutral: {},
  happy: {brow: [0.35, -0.1], mouth: 0.9, open: 0.25, squint: 0.7, flush: 0.15, bob: 0.4},
  laugh: {brow: [0.5, -0.3], mouth: 1, open: 1, squint: 1, lean: 0.07, flush: 0.25, tilt: -0.1, bob: 1},
  smug: {brow: [0.5, 0.3], asym: 0.9, lid: [0.5, 0.15], mouth: 0.7, open: 0, yaw: -0.22},
  contempt: {brow: [0.25, 0.35], asym: -0.9, lid: [0.45, 0.1], mouth: -0.35, open: 0, yaw: 0.15},
  proud: {brow: [0.3, 0], mouth: 0.9, open: 0, lean: 0.1, lid: [0.2, 0.2], gaze: [0, 0.25], tilt: -0.06, bob: 0.2},
  angry: {brow: [-0.6, 1], mouth: -0.8, open: 0.55, lid: [0.25, 0.25], pupil: 0.75, flush: 0.8, vein: 1, lean: 0.06, shake: 0.3},
  sad: {brow: [0.2, -1], mouth: -1, open: 0, lid: [0.4, 0.4], tear: 1, lean: 0.07, gaze: [0, -0.45], quiver: 1},
  worried: {brow: [0.4, -0.9], mouth: -0.55, open: 0.1, lid: [0.1, 0.1], sweat: 1, gaze: [-0.25, 0], quiver: 0.4, shake: 0.2},
  scared: {brow: [1, -0.9], lid: [-0.6, -0.6], pupil: 0.4, mouth: -0.25, open: 0.8, flush: 0, lean: -0.06, shake: 1, quiver: 0.5},
  surprised: {brow: [1, 0], lid: [-0.7, -0.7], pupil: 0.6, mouth: 0, open: 0.9, lean: -0.05},
  embarrassed: {brow: [0.25, -0.7], lid: [0.55, 0.65], gaze: [-0.6, -0.45], mouth: -0.45, open: 0, flush: 1, sweat: 1, tilt: -0.15, yaw: -0.22, asym: 0.25, lean: 0.08, bob: 0.3},
  disgust: {brow: [-0.5, 0.8], nose: 1, mouth: -0.9, open: 0, asym: -0.45, lid: [0.35, 0.65], tilt: 0.06},
  shame: {brow: [0.25, -0.7], mouth: -0.75, open: 0, tilt: -0.25, lean: 0.14, gaze: [-0.3, -0.9], lid: [0.45, 0.45], tear: 0.5, quiver: 0.5},
  confused: {brow: [0.6, 0.25], asym: -0.7, lid: [0.3, 0.1], mouth: -0.35, open: 0.15, tilt: 0.22},
  bored: {brow: [-0.15, 0], lid: [0.85, 0.85], mouth: -0.25, open: 0, gaze: [0.3, -0.25], tilt: 0.12},
} satisfies Record<string, Partial<Pose>>;

export type Emotion = keyof typeof EMOTIONS;

// Attack overshoot: the peak is pushed a little past the target, then it settles back.
const overshoot = (p: Partial<Pose>): Partial<Pose> => {
  const q: Partial<Pose> = {...p};
  if (p.brow) q.brow = [clamp1(p.brow[0] * 1.2), clamp1(p.brow[1] * 1.2)];
  if (p.mouth !== undefined) q.mouth = clamp1(p.mouth * 1.2);
  if (p.asym !== undefined) q.asym = clamp1(p.asym * 1.2);
  if (p.open !== undefined) q.open = Math.min(1, p.open * 1.15);
  return q;
};

// Each emotion: a fast attack (attack seconds) into an overshoot, a short settle, then the hold.
// Every figure gets its own offset in the list, so all three show different emotions at once.
export const emotionTimeline = (order: Emotion[], hold: number, attack = 0.2): Key[] => {
  const keys: Key[] = [{t: 0, p: {}}];
  order.forEach((e, i) => {
    const start = i * hold;
    keys.push({t: start + attack, p: overshoot(EMOTIONS[e])});
    keys.push({t: start + attack + 0.2, p: EMOTIONS[e]});
    keys.push({t: start + hold, p: EMOTIONS[e]});
  });
  return keys;
};

// Gesture timeline: each item holds for `hold` seconds, and the arms travel to it over `attack` seconds
// with the same easing as everything else. Arms take longer than the face, so attack defaults to 0.6 s.
export const sequence = (items: Partial<Pose>[], hold: number, attack = 0.6): Key[] => {
  const keys: Key[] = [{t: 0, p: {}}];
  items.forEach((p, i) => {
    const start = i * hold;
    keys.push({t: start + attack, p});
    keys.push({t: start + hold, p});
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
