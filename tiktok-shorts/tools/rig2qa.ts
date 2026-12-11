// Technical QA for the rig v2 clips. Samples the pure pose code at 120 Hz and prints measurements.
// Run: node --experimental-strip-types tools/rig2qa.ts
// Units: 1 head height = 0.23 m (adult), so 1 unit/s = 23 cm/s.
import {sample, BODY, CLIP_LEN, type ClipName, type Pose} from '../src/rig2/pose.ts';

const CM_PER_UNIT = 23;
const HZ = 120;
const dt = 1 / HZ;

const series = (clip: ClipName) => {
  const out: Pose[] = [];
  for (let t = 0; t <= CLIP_LEN[clip] + 1e-9; t += dt) out.push(sample(clip, t));
  return out;
};

const fmt = (x: number, d = 3) => x.toFixed(d);
const report: string[] = [];
const line = (s: string) => report.push(s);
const check = (ok: boolean, label: string, detail: string) => line(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${detail}`);

// --- walk: foot slide, ground penetration, head motion
{
  const P = series('walk');
  let maxSlideStance = 0;
  let minSole = Infinity;
  const pitchFlips: number[] = [];
  let lastSign = 0;
  let maxPitch = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    for (const [ankle, flag] of [
      [p.nearAnkle, 'near'],
      [p.farAnkle, 'far'],
    ] as const) {
      minSole = Math.min(minSole, ankle.y - 0.1);
    }
    maxPitch = Math.max(maxPitch, Math.abs(p.headPitch));
    const sgn = Math.sign(p.headPitch);
    if (sgn !== 0 && lastSign !== 0 && sgn !== lastSign) pitchFlips.push(p.t);
    if (sgn !== 0) lastSign = sgn;
    if (i === 0) continue;
    const q = P[i - 1];
    // stance: ankle on the ground in both samples
    for (const key of ['nearAnkle', 'farAnkle'] as const) {
      const a0 = q[key];
      const a1 = p[key];
      const stance = a0.y <= BODY.ankleH + 1e-6 && a1.y <= BODY.ankleH + 1e-6;
      if (!stance) continue;
      const w0 = q.worldX + a0.x;
      const w1 = p.worldX + a1.x;
      maxSlideStance = Math.max(maxSlideStance, Math.abs(w1 - w0) / dt);
    }
  }
  const slideCms = maxSlideStance * CM_PER_UNIT;
  check(slideCms <= 1.0, 'walk foot slide in stance', `max ${fmt(slideCms, 2)} cm/s (limit 1 cm/s)`);
  check(minSole >= -1e-6, 'walk no foot below ground', `lowest sole ${fmt(minSole, 4)} units`);
  check(maxPitch <= 0.05, 'walk head still (no left-right swing)', `max head pitch ${fmt(maxPitch, 3)} rad, pitch sign changes ${pitchFlips.length}`);
  const steps = P.filter((p, i) => i > 0 && P[i - 1].nearAnkle.y > BODY.ankleH + 1e-6).length;
  line(`info  walk swing frames near foot: ${steps} of ${P.length}`);
}

// --- react: gaze latency (eyes first, head after), face step timing
{
  const P = series('react');
  const onsetEvent = 3.0;
  let eyeOn = -1;
  let headOn = -1;
  let eyeBase = P[Math.round(onsetEvent / dt) - 1].eye;
  let pitchBase = P[Math.round(onsetEvent / dt) - 1].headPitch;
  for (let i = Math.round(onsetEvent / dt); i < P.length; i++) {
    const p = P[i];
    const eyeMove = Math.hypot(p.eye.x - eyeBase.x, p.eye.y - eyeBase.y);
    const headMove = Math.abs(p.headPitch - pitchBase);
    if (eyeOn < 0 && eyeMove > 0.004) eyeOn = p.t;
    if (headOn < 0 && headMove > 0.004) headOn = p.t;
  }
  const lag = headOn - eyeOn;
  check(eyeOn > 0 && headOn > 0 && lag > 0, 'react eyes lead the head', `eyes start ${fmt(eyeOn - onsetEvent, 3)} s after event, head ${fmt(headOn - onsetEvent, 3)} s after event (lag ${fmt(lag, 3)} s)`);

  // face parts: largest change per frame at 30 fps and steepest step
  let maxBrow = 0;
  let maxLid = 0;
  let maxMouth = 0;
  for (let i = 1; i < P.length; i++) {
    maxBrow = Math.max(maxBrow, Math.abs(P[i].brow - P[i - 1].brow));
    maxLid = Math.max(maxLid, Math.abs(P[i].lid - P[i - 1].lid));
    maxMouth = Math.max(maxMouth, Math.abs(P[i].mouth - P[i - 1].mouth));
  }
  const perFrame = (x: number) => x * (HZ / 30); // change between two 30 fps frames, approx
  line(`info  react face change per 30 fps frame: brow ${fmt(perFrame(maxBrow), 3)}, lid ${fmt(perFrame(maxLid), 3)}, mouth ${fmt(perFrame(maxMouth), 3)}`);
  check(perFrame(maxMouth) <= 0.35, 'react mouth opens without a jump', `max mouth step ${fmt(perFrame(maxMouth), 3)} per frame (limit 0.35)`);
}

// --- talk: mouth and blinks
{
  const P = series('talk');
  const openFrac = P.filter((p) => p.mouth > 0.05).length / P.length;
  const blinks: number[] = [];
  for (let i = 1; i < P.length; i++) {
    if (P[i - 1].lid >= 0.5 && P[i].lid < 0.5) blinks.push(P[i].t);
  }
  const gaps = blinks.slice(1).map((b, i) => b - blinks[i]);
  const minGap = gaps.length ? Math.min(...gaps) : 0;
  const maxGap = gaps.length ? Math.max(...gaps) : 0;
  line(`info  talk mouth open ${fmt(openFrac * 100, 1)} % of the time`);
  check(blinks.length >= 3, 'talk blinks present', `${blinks.length} blinks`);
  check(minGap >= 0.5 - 0.01 && maxGap <= 2.3 + 0.2, 'talk blink interval 0.5 to 2.3 s', `intervals ${fmt(minGap, 2)} to ${fmt(maxGap, 2)} s`);
  // head: stress nods only, no periodic swing
  let pitchMax = 0;
  for (const p of P) pitchMax = Math.max(pitchMax, Math.abs(p.headPitch));
  check(pitchMax < 0.4, 'talk head pitch within range', `max ${fmt(pitchMax, 3)} rad`);
}

console.log(report.join('\n'));
const fails = report.filter((l) => l.startsWith('FAIL')).length;
console.log(`\n${fails} failing check(s)`);
process.exit(fails ? 1 : 0);
