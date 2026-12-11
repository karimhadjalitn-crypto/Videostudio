// Canvas drawing for the rig v2 (profile view). Caller sets the transform:
// units with y up, e.g. ctx.setTransform(UP, 0, 0, -UP, cx, groundY).
// Stickman version (library/feedback.md): slim limbs with joints, clothing layered over them.
import type {Pose, V2} from './pose';
import {BODY} from './pose';

export const COL = {
  coat: '#7a3b2e',
  coatDark: '#5a2a20',
  coatFar: '#5a2619',
  collar: '#f2ead9',
  pants: '#2c3e5a',
  pantsFar: '#1d2a40',
  hair: '#1f1a22',
  skin: '#e9b98f',
  skinFar: '#c99a74',
  shoe: '#2a2230',
  accent: '#f0c54a',
  ink: '#1d1420',
};
const INK_W = 0.045;

// Stickman widths in head heights. Thin, but with a visible shape at each joint.
const W = {
  upperArm: 0.1,
  fore: 0.085,
  hand: 0.07,
  sleeveTop: 0.2,
  sleeveEnd: 0.17,
  thigh: 0.16,
  calf: 0.12,
  ankle: 0.08,
  torsoFront: 0.2,
  torsoBack: 0.16,
  shoulderOffset: 0.07,
  neck: 0.07,
};

const limb = (g: CanvasRenderingContext2D, a: V2, b: V2, w1: number, w2: number, fill: string) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = Math.hypot(dx, dy) || 1e-6;
  const nx = -dy / L;
  const ny = dx / L;
  g.beginPath();
  g.moveTo(a.x + (nx * w1) / 2, a.y + (ny * w1) / 2);
  g.lineTo(b.x + (nx * w2) / 2, b.y + (ny * w2) / 2);
  g.lineTo(b.x - (nx * w2) / 2, b.y - (ny * w2) / 2);
  g.lineTo(a.x - (nx * w1) / 2, a.y - (ny * w1) / 2);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.stroke();
  for (const [p, r] of [
    [a, w1 / 2],
    [b, w2 / 2],
  ] as [V2, number][]) {
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  }
};

const dot = (g: CanvasRenderingContext2D, p: V2, r: number, fill: string) => {
  g.beginPath();
  g.arc(p.x, p.y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.stroke();
};

const leg = (g: CanvasRenderingContext2D, hip: V2, knee: V2, ankle: V2, pants: string, shoe: string) => {
  limb(g, hip, knee, W.thigh, W.calf, pants);
  limb(g, knee, ankle, W.calf, W.ankle, pants);
  // shoe: pointed toe, sole on the ground line
  g.beginPath();
  g.moveTo(ankle.x - 0.06, ankle.y + 0.02);
  g.quadraticCurveTo(ankle.x + 0.14, ankle.y + 0.05, ankle.x + 0.24, ankle.y - 0.03);
  g.quadraticCurveTo(ankle.x + 0.2, ankle.y - 0.1, ankle.x - 0.02, ankle.y - 0.1);
  g.closePath();
  g.fillStyle = shoe;
  g.fill();
  g.stroke();
};

// Arm with a coat sleeve over the top of the upper arm and a cuff at the elbow.
const arm = (g: CanvasRenderingContext2D, sh: V2, up: number, fore: number, sleeve: string) => {
  const e = {x: sh.x + BODY.armUp * Math.sin(up), y: sh.y - BODY.armUp * Math.cos(up)};
  const h = {x: e.x + BODY.armFore * Math.sin(fore), y: e.y - BODY.armFore * Math.cos(fore)};
  limb(g, sh, e, W.upperArm, W.fore, COL.skin);
  // sleeve from shoulder to 70 % of the upper arm
  const s = {x: sh.x + (e.x - sh.x) * 0.7, y: sh.y + (e.y - sh.y) * 0.7};
  limb(g, sh, s, W.sleeveTop, W.sleeveEnd, sleeve);
  // cuff at the sleeve end
  limb(g, {x: s.x + (e.x - sh.x) * 0.02, y: s.y + (e.y - sh.y) * 0.02}, s, W.sleeveEnd + 0.02, W.sleeveEnd, COL.coatDark);
  limb(g, e, h, W.fore, W.fore * 0.9, COL.skin);
  dot(g, h, W.hand, COL.skin);
};

// Head frame: centre, rotation, radii. Local (lx, ly) in [-1, 1] maps through the ellipse.
const headFrame = (p: Pose) => {
  const lean = p.lean;
  const S = {x: p.pelvis.x + Math.sin(lean) * BODY.torsoH, y: p.pelvis.y + Math.cos(lean) * BODY.torsoH};
  const N = {x: S.x + Math.sin(lean) * BODY.neck, y: S.y + Math.cos(lean) * BODY.neck};
  const phi = lean * 0.5 + p.headPitch;
  const off = {x: 0.1, y: BODY.headH * 0.5 + 0.02};
  const c = {
    x: N.x + off.x * Math.cos(phi) - off.y * Math.sin(phi),
    y: N.y + off.x * Math.sin(phi) + off.y * Math.cos(phi),
  };
  const rx = BODY.headW * 0.47;
  const ry = BODY.headH * 0.5;
  const Wp = (lx: number, ly: number): V2 => {
    const x = lx * rx;
    const y = ly * ry;
    return {x: c.x + x * Math.cos(phi) - y * Math.sin(phi), y: c.y + x * Math.sin(phi) + y * Math.cos(phi)};
  };
  return {S, N, c, phi, rx, ry, W: Wp};
};

const head = (g: CanvasRenderingContext2D, p: Pose) => {
  const f = headFrame(p);
  const skin = COL.skin;
  // neck, thin, with a collar in the coat
  g.beginPath();
  g.moveTo(f.N.x, f.N.y);
  g.lineTo(f.S.x, f.S.y);
  g.lineWidth = W.neck;
  g.strokeStyle = COL.skin;
  g.stroke();
  g.lineWidth = INK_W;
  g.strokeStyle = COL.ink;

  g.beginPath();
  g.ellipse(f.c.x, f.c.y, f.rx, f.ry, f.phi, 0, Math.PI * 2);
  g.fillStyle = skin;
  g.fill();
  g.stroke();
  // hair: top and back of the head, clipped to the skull
  g.save();
  g.beginPath();
  g.ellipse(f.c.x, f.c.y, f.rx, f.ry, f.phi, 0, Math.PI * 2);
  g.clip();
  const pts: [number, number][] = [
    [-1.6, 1.6],
    [0.9, 1.6],
    [1.0, 0.55],
    [0.55, 0.68],
    [0.2, 0.3],
    [-0.35, 0.36],
    [-1.6, -0.15],
  ];
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const q = f.W(x, y);
    if (i === 0) g.moveTo(q.x, q.y);
    else g.lineTo(q.x, q.y);
  });
  g.closePath();
  g.fillStyle = COL.hair;
  g.fill();
  g.restore();
  g.beginPath();
  g.ellipse(f.c.x, f.c.y, f.rx, f.ry, f.phi, 0, Math.PI * 2);
  g.stroke();

  // ear
  dot(g, f.W(-0.15, 0.0), 0.12 * f.rx, skin);

  // nose
  g.beginPath();
  const n1 = f.W(0.98, 0.02);
  g.moveTo(n1.x, n1.y);
  const n2 = f.W(1.16, -0.06);
  g.lineTo(n2.x, n2.y);
  const n3 = f.W(0.98, -0.15);
  g.lineTo(n3.x, n3.y);
  g.closePath();
  g.fillStyle = skin;
  g.fill();
  g.stroke();

  // eye: a dot in the socket, height follows the lid value
  const socket = f.W(0.42, 0.14);
  const ex = socket.x + p.eye.x * 0.9;
  const ey = socket.y + p.eye.y * 0.9;
  const open = Math.max(0.02, 0.06 * Math.min(1.2, p.lid));
  g.beginPath();
  g.ellipse(ex, ey, 0.05, open, f.phi, 0, Math.PI * 2);
  g.fillStyle = COL.ink;
  g.fill();

  // brow
  const b1 = f.W(0.22, 0.42 + p.brow);
  const b2 = f.W(0.62, 0.42 + p.brow + p.browTilt);
  g.beginPath();
  g.moveTo(b1.x, b1.y);
  g.lineTo(b2.x, b2.y);
  g.strokeStyle = COL.ink;
  g.lineWidth = 0.045;
  g.stroke();
  g.lineWidth = INK_W;

  // mouth: open shape when mouth > 0, otherwise a curve for the smile
  const m = f.W(0.7, -0.36);
  if (p.mouth > 0.05) {
    g.beginPath();
    g.ellipse(m.x, m.y, 0.08 * f.rx, (0.03 + 0.11 * p.mouth) * f.ry, f.phi, 0, Math.PI * 2);
    g.fillStyle = COL.ink;
    g.fill();
  } else {
    const c1 = f.W(0.52, -0.36);
    const c2 = f.W(0.84, -0.36 - 0.08 * p.smile);
    const c3 = f.W(0.92, -0.3 + 0.06 * p.smile);
    g.beginPath();
    g.moveTo(c1.x, c1.y);
    g.quadraticCurveTo(c2.x, c2.y, c3.x, c3.y);
    g.lineWidth = 0.04;
    g.strokeStyle = COL.ink;
    g.stroke();
    g.lineWidth = INK_W;
  }
};

export const drawShadow = (g: CanvasRenderingContext2D) => {
  g.beginPath();
  g.ellipse(0, 0, 1.0, 0.07, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(20,16,24,0.25)';
  g.fill();
};

export const drawPose = (g: CanvasRenderingContext2D, p: Pose) => {
  g.lineWidth = INK_W;
  g.strokeStyle = COL.ink;
  g.lineJoin = 'round';
  const lean = p.lean;
  const d = {x: Math.sin(lean), y: Math.cos(lean)};
  const n = {x: Math.cos(lean), y: -Math.sin(lean)}; // front of the figure (profile: +x side)
  const S = {x: p.pelvis.x + d.x * BODY.torsoH, y: p.pelvis.y + d.y * BODY.torsoH};
  const at = (base: V2, k: number, along: number): V2 => ({
    x: base.x + n.x * k + d.x * along,
    y: base.y + n.y * k + d.y * along,
  });

  // far side: far leg, far arm
  leg(g, p.farHip, p.farKnee, p.farAnkle, COL.pantsFar, COL.shoe);
  const farSh = at(S, -W.shoulderOffset, 0);
  arm(g, farSh, p.farUp, p.farFore, COL.coatFar);

  // coat tails behind the hips
  const hipF = at(p.pelvis, W.torsoFront, 0);
  const hipB = at(p.pelvis, -W.torsoBack, 0);
  g.beginPath();
  g.moveTo(hipF.x, hipF.y);
  g.lineTo(hipB.x, hipB.y);
  const tailB = at(p.pelvis, -W.torsoBack * 0.9, -0.55);
  const tailF = at(p.pelvis, W.torsoFront * 0.8, -0.5);
  g.lineTo(tailB.x, tailB.y);
  g.lineTo(tailF.x, tailF.y);
  g.closePath();
  g.fillStyle = COL.coatDark;
  g.fill();
  g.stroke();

  // coat torso: fitted shape around the spine
  const shF = at(S, W.torsoFront, 0);
  const shB = at(S, -W.torsoBack, 0);
  g.beginPath();
  g.moveTo(hipB.x, hipB.y);
  g.quadraticCurveTo(hipB.x - n.x * 0.04 + d.x * 0.5, hipB.y - n.y * 0.04 + d.y * 0.5, shB.x, shB.y);
  g.lineTo(shF.x, shF.y);
  g.quadraticCurveTo(hipF.x + n.x * 0.04 + d.x * 0.5, hipF.y + n.y * 0.04 + d.y * 0.5, hipF.x, hipF.y);
  g.closePath();
  g.fillStyle = COL.coat;
  g.fill();
  g.stroke();
  // shirt collar and belt
  const collarA = at(S, 0.02, -0.12);
  const collarB = at(S, W.torsoFront * 0.6, -0.04);
  g.beginPath();
  g.moveTo(collarA.x, collarA.y);
  g.lineTo(collarB.x, collarB.y);
  g.lineTo(at(S, 0.02, -0.02).x, at(S, 0.02, -0.02).y);
  g.closePath();
  g.fillStyle = COL.collar;
  g.fill();
  g.stroke();
  const beltB = at(p.pelvis, -W.torsoBack, 0.12);
  const beltF = at(p.pelvis, W.torsoFront, 0.12);
  g.beginPath();
  g.moveTo(beltB.x, beltB.y);
  g.lineTo(beltF.x, beltF.y);
  g.lineWidth = 0.07;
  g.strokeStyle = COL.accent;
  g.stroke();
  g.lineWidth = INK_W;
  g.strokeStyle = COL.ink;

  // near leg and near arm in front of the coat
  leg(g, p.nearHip, p.nearKnee, p.nearAnkle, COL.pants, COL.shoe);
  const nearSh = at(S, W.shoulderOffset, 0);
  arm(g, nearSh, p.nearUp, p.nearFore, COL.coat);

  head(g, p);
};
