// Rig v2 for body B (Phase 3). Pure math, no DOM, so tools/rig2qa.ts can run it in Node.
// Units: 1 = head height (about 23 cm for an adult). y points up, ground at y = 0. Character faces +x.

export type V2 = {x: number; y: number};
export type ClipName = 'walk' | 'react' | 'talk';

export type Pose = {
  t: number;
  worldX: number; // how far the character has walked (for the ground scroll)
  pelvis: V2;
  lean: number;
  headPitch: number;
  eye: V2; // gaze offset inside the eye socket
  nearUp: number; // upper arm angle from the vertical, + forward
  nearFore: number; // forearm angle, absolute
  farUp: number;
  farFore: number;
  nearHip: V2;
  nearKnee: V2;
  nearAnkle: V2;
  farHip: V2;
  farKnee: V2;
  farAnkle: V2;
  brow: number; // raise, units
  browTilt: number;
  lid: number; // 0 closed .. 1 normal .. 1.2 wide
  mouth: number; // 0 closed .. 1 open
  smile: number; // -1 frown .. 1 smile
};

// Body B from the Phase 2 proposal, in head heights.
export const BODY = {
  thigh: 0.57,
  calf: 0.53,
  armUp: 0.56,
  armFore: 0.52,
  torsoH: 1.3,
  neck: 0.12,
  headH: 1.1,
  headW: 1.0,
  depth: 0.42,
  ankleH: 0.1,
  stride: 0.8, // distance covered by one foot per cycle
  cycle: 0.9, // seconds per cycle
  lift: 0.2,
  reach: 1.05, // hip to ankle distance used for standing and walking
};

export const CLIP_LEN: Record<ClipName, number> = {walk: 10, react: 8, talk: 8};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (p: number) => {
  const q = clamp(p, 0, 1);
  return q * q * (3 - 2 * q);
};

// Keyed value with smoothstep between keys. keys: [time, value] sorted by time.
export const keyed = (keys: [number, number][], t: number): number => {
  if (keys.length === 0) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (t <= t1) return v0 + (v1 - v0) * smooth((t - t0) / Math.max(1e-6, t1 - t0));
  }
  return keys[keys.length - 1][1];
};

// Two-bone IK in the character plane. Knee bends forward (+x).
export const ik2 = (hip: V2, target: V2, a: number, b: number): V2 => {
  const dx = target.x - hip.x;
  const dy = target.y - hip.y;
  const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const ang = Math.atan2(dx, -dy); // from straight down, + forward
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const A = Math.acos(clamp(cosA, -1, 1));
  const th = ang + A;
  return {x: hip.x + a * Math.sin(th), y: hip.y - a * Math.cos(th)};
};

// Head pivot and gaze, simulated once per clip with a critically damped spring for the head.
type Key = {t: number; x: number; y: number};
type Series = {dt: number; pitch: Float64Array; ex: Float64Array; ey: Float64Array};
const HEAD_X = 0;
const HEAD_Y = 3.2;

const targetAt = (keys: Key[], t: number): Key => {
  let cur = keys[0];
  for (const k of keys) if (k.t <= t) cur = k;
  return cur;
};

const gazeSeries = (keys: Key[], dur: number): Series => {
  const dt = 1 / 120;
  const n = Math.ceil(dur / dt) + 2;
  const pitch = new Float64Array(n);
  const ex = new Float64Array(n);
  const ey = new Float64Array(n);
  const w = 12; // rad/s, lag of about 0.15 s
  let p = 0;
  let v = 0;
  let e = {x: 0, y: 0};
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const tg = targetAt(keys, t);
    // the head follows 0.15 s behind the eyes
    const tgHead = targetAt(keys, Math.max(0, t - 0.15));
    const want = clamp(Math.atan2(tgHead.y - HEAD_Y, tgHead.x - HEAD_X), -0.35, 0.35);
    v += (w * w * (want - p) - 2 * w * v) * dt;
    p += v * dt;
    // eyes move first: fast exponential toward the target, relative to the head
    const ang = clamp(Math.atan2(tg.y - HEAD_Y, tg.x - HEAD_X) - p, -0.6, 0.6);
    const k = 1 - Math.exp(-dt / 0.05);
    e = {x: e.x + (Math.cos(ang) * 0.07 - e.x) * k, y: e.y + (Math.sin(ang) * 0.07 - e.y) * k};
    pitch[i] = p;
    ex[i] = e.x;
    ey[i] = e.y;
  }
  return {dt, pitch, ex, ey};
};

const at = (arr: Float64Array, dt: number, t: number) => {
  const f = clamp(t / dt, 0, arr.length - 2);
  const i = Math.floor(f);
  const a = f - i;
  return arr[i] * (1 - a) + arr[i + 1] * a;
};

// Blink times, seeded, 0.5 to 2.3 s apart.
const blinkTimes = (seed: number, dur: number): number[] => {
  let s = seed >>> 0;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const out: number[] = [];
  let t = 0.9;
  while (t < dur) {
    out.push(t);
    t += 0.5 + rnd() * 1.8;
  }
  return out;
};

const lidBlink = (times: number[], t: number) => {
  for (const b of times) {
    const d = t - b;
    if (d >= 0 && d < 0.18) return 1 - 0.92 * Math.sin((Math.PI * d) / 0.18);
  }
  return 1;
};

// Talk: a syllable schedule (placeholder for the real voice timing, which comes later).
type Syl = {t0: number; dur: number; amp: number; stress: boolean};
const SYLLABLES: Syl[] = [
  {t0: 0.6, dur: 0.18, amp: 0.8, stress: false},
  {t0: 0.95, dur: 0.16, amp: 0.7, stress: false},
  {t0: 1.25, dur: 0.12, amp: 0.6, stress: false},
  {t0: 1.45, dur: 0.18, amp: 0.8, stress: true},
  {t0: 1.8, dur: 0.14, amp: 0.6, stress: false},
  {t0: 1.98, dur: 0.2, amp: 0.9, stress: true},
  {t0: 2.4, dur: 0.2, amp: 0.85, stress: false},
  {t0: 2.65, dur: 0.12, amp: 0.6, stress: false},
  {t0: 2.8, dur: 0.25, amp: 1.0, stress: true},
  {t0: 3.4, dur: 0.3, amp: 0.9, stress: true},
  {t0: 3.9, dur: 0.15, amp: 0.6, stress: false},
  {t0: 4.1, dur: 0.25, amp: 0.8, stress: false},
  {t0: 4.7, dur: 0.4, amp: 0.9, stress: true},
];

const talkMouth = (t: number) => {
  let m = 0;
  for (const s of SYLLABLES) {
    const d = t - s.t0;
    if (d >= 0 && d < s.dur) m = Math.max(m, s.amp * Math.pow(Math.sin((Math.PI * d) / s.dur), 0.7));
  }
  return m;
};
const talkBrow = (t: number) => {
  let b = 0;
  for (const s of SYLLABLES) {
    if (!s.stress) continue;
    const d = t - s.t0;
    if (d >= 0) b += 0.12 * Math.exp(-d / 0.25);
  }
  return b;
};
const talkNod = (t: number) => {
  let n = 0;
  for (const s of SYLLABLES) {
    if (!s.stress) continue;
    const d = t - s.t0;
    if (d >= 0) n += 0.05 * Math.exp(-d / 0.15);
  }
  return n;
};

// Gaze targets and face keys per clip.
const GAZE: Record<ClipName, Key[]> = {
  walk: [{t: 0, x: 3, y: 3.2}],
  react: [
    {t: 0, x: 2.6, y: 2.9},
    {t: 3.0, x: 2.2, y: 0.6}, // the event: something drops ahead and down
    {t: 4.6, x: 2.4, y: 2.4},
    {t: 6.5, x: 2.6, y: 2.9},
  ],
  talk: [
    {t: 0, x: 2.0, y: 2.9},
    {t: 3.5, x: 1.0, y: 3.4},
    {t: 5.5, x: 2.0, y: 2.9},
  ],
};

const FACE: Record<ClipName, {brow: [number, number][]; lid: [number, number][]; mouth: [number, number][]; smile: [number, number][]; tilt: [number, number][]}> = {
  walk: {
    brow: [[0, 0]],
    lid: [[0, 1]],
    mouth: [[0, 0]],
    smile: [[0, 0.15]],
    tilt: [[0, 0]],
  },
  react: {
    brow: [[0, 0], [2.9, 0], [3.25, 0.2], [6.8, 0.05], [7.8, 0]],
    lid: [[0, 1], [2.95, 1], [3.15, 1.15], [6.6, 1], [7.5, 1]],
    mouth: [[0, 0], [3.15, 0], [3.35, 0.45], [4.5, 0.2], [5.6, 0]],
    smile: [[0, 0.1], [3.3, -0.35], [6.0, -0.2], [7.5, 0.1]],
    tilt: [[0, 0], [3.2, -0.04], [6.6, 0]],
  },
  talk: {
    brow: [[0, 0]],
    lid: [[0, 1]],
    mouth: [[0, 0]], // replaced by talkMouth
    smile: [[0, 0.2]],
    tilt: [[0, 0]],
  },
};

const seriesCache = new Map<ClipName, {s: Series; blinks: number[]}>();
const seriesFor = (clip: ClipName) => {
  let c = seriesCache.get(clip);
  if (!c) {
    c = {s: gazeSeries(GAZE[clip], CLIP_LEN[clip]), blinks: blinkTimes(clip === 'walk' ? 11 : clip === 'react' ? 23 : 37, CLIP_LEN[clip])};
    seriesCache.set(clip, c);
  }
  return c;
};

// Foot position for the walk. phase q in [0,1). Stance covers 0.6 of the cycle and moves the foot
// backward at exactly the walking speed, so the foot does not slide on the ground.
const footWalk = (q: number) => {
  const S = BODY.stride;
  if (q < 0.6) {
    const s = q / 0.6;
    return {x: S * 0.3 - S * 0.6 * s, lift: 0};
  }
  const s = (q - 0.6) / 0.4;
  return {x: -S * 0.3 + S * 0.6 * s, lift: BODY.lift * Math.sin(Math.PI * s)};
};

export const sample = (clip: ClipName, t: number): Pose => {
  const {s, blinks} = seriesFor(clip);
  const pitchSeries = at(s.pitch, s.dt, t);
  const eye = {x: at(s.ex, s.dt, t), y: at(s.ey, s.dt, t)};
  const face = FACE[clip];
  const blink = lidBlink(blinks, t);
  const lidBase = keyed(face.lid, t);

  let pelvis: V2;
  let lean = 0.03;
  let nearUp = 0;
  let nearFore = 0;
  let farUp = 0;
  let farFore = 0;
  let nearAnkle: V2;
  let farAnkle: V2;
  let worldX = 0;
  let headPitch = pitchSeries;
  let mouth = keyed(face.mouth, t);

  if (clip === 'walk') {
    const T = BODY.cycle;
    const v = BODY.stride / T;
    worldX = v * t;
    const qN = (t / T) % 1;
    const qF = (qN + 0.5) % 1;
    const fN = footWalk(qN);
    const fF = footWalk(qF);
    const reachX = BODY.stride * 0.3;
    const hipY = BODY.ankleH + Math.sqrt(BODY.reach * BODY.reach - reachX * reachX) + 0.03 * Math.cos(4 * Math.PI * qN);
    pelvis = {x: 0, y: hipY};
    nearAnkle = {x: fN.x, y: BODY.ankleH + fN.lift};
    farAnkle = {x: fF.x, y: BODY.ankleH + fF.lift};
    nearUp = -0.42 * Math.cos(2 * Math.PI * qN);
    farUp = -0.42 * Math.cos(2 * Math.PI * qF);
    nearFore = nearUp + 0.35;
    farFore = farUp + 0.35;
    lean = 0.05;
    headPitch = pitchSeries; // gaze straight ahead, no periodic head motion
  } else if (clip === 'react') {
    const bob = 0.012 * Math.sin(2 * Math.PI * t / 2.3);
    const recoil = keyed([[0, 0], [3.1, 0], [3.5, -0.07], [6.5, -0.02], [7.5, 0]], t);
    pelvis = {x: recoil * 0.5, y: 1.2 + bob};
    nearAnkle = {x: 0.1, y: BODY.ankleH};
    farAnkle = {x: -0.1, y: BODY.ankleH};
    lean = 0.04 + recoil;
    nearUp = keyed([[0, 0.12], [3.1, -0.1], [3.4, -0.55], [6.5, 0.15], [7.5, 0.12]], t);
    farUp = keyed([[0, -0.1], [3.1, -0.05], [3.4, -0.4], [6.5, -0.1], [7.5, -0.1]], t);
    nearFore = nearUp + 0.5;
    farFore = farUp + 0.5;
  } else {
    const bob = 0.008 * Math.sin(2 * Math.PI * t / 1.6);
    pelvis = {x: 0, y: 1.2 + bob};
    nearAnkle = {x: 0.1, y: BODY.ankleH};
    farAnkle = {x: -0.1, y: BODY.ankleH};
    lean = 0.02;
    nearUp = 0.3 + 0.25 * Math.sin((2 * Math.PI * t) / 1.7);
    nearFore = nearUp + 0.9;
    farUp = -0.05;
    farFore = 0.1;
    mouth = talkMouth(t);
    headPitch = pitchSeries + talkNod(t);
  }

  const nearHip = {x: pelvis.x + 0.05, y: pelvis.y};
  const farHip = {x: pelvis.x - 0.05, y: pelvis.y};
  const nearKnee = ik2(nearHip, nearAnkle, BODY.thigh, BODY.calf);
  const farKnee = ik2(farHip, farAnkle, BODY.thigh, BODY.calf);

  // Brow and expression, with blink on top of the lid value.
  const brow = keyed(face.brow, t) + (clip === 'talk' ? talkBrow(t) : 0);
  const browTilt = keyed(face.tilt, t);
  const lid = lidBase * blink;
  const smile = keyed(face.smile, t);

  return {
    t,
    worldX,
    pelvis,
    lean,
    headPitch,
    eye,
    nearUp,
    nearFore,
    farUp,
    farFore,
    nearHip,
    nearKnee,
    nearAnkle,
    farHip,
    farKnee,
    farAnkle,
    brow,
    browTilt,
    lid,
    mouth,
    smile,
  };
};
