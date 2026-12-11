// Canvas drawing for the rig v2 (body B, profile view). Caller sets the transform:
// units with y up, e.g. ctx.setTransform(UP, 0, 0, -UP, cx, groundY).
import type {Pose, V2} from './pose';
import {BODY} from './pose';

export const COL = {
  coat: '#8a3a2c',
  coatFar: '#5f2619',
  pants: '#2c3e5a',
  pantsFar: '#1d2a40',
  hair: '#1f1a22',
  skin: '#e9b98f',
  skinFar: '#c99a74',
  shoe: '#2a2230',
  accent: '#f0c54a',
  ink: '#1d1420',
};
const INK_W = 0.05;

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
  limb(g, hip, knee, 0.34, 0.27, pants);
  limb(g, knee, ankle, 0.27, 0.2, pants);
  g.beginPath();
  g.ellipse(ankle.x + 0.12, ankle.y - 0.02, 0.22, 0.1, 0, 0, Math.PI * 2);
  g.fillStyle = shoe;
  g.fill();
  g.stroke();
};

const arm = (g: CanvasRenderingContext2D, sh: V2, up: number, fore: number, fill: string) => {
  const e = {x: sh.x + BODY.armUp * Math.sin(up), y: sh.y - BODY.armUp * Math.cos(up)};
  const h = {x: e.x + BODY.armFore * Math.sin(fore), y: e.y - BODY.armFore * Math.cos(fore)};
  limb(g, sh, e, 0.26, 0.22, fill);
  limb(g, e, h, 0.22, 0.18, fill);
  dot(g, h, 0.14, COL.skin);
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
  const W = (lx: number, ly: number): V2 => {
    const x = lx * rx;
    const y = ly * ry;
    return {x: c.x + x * Math.cos(phi) - y * Math.sin(phi), y: c.y + x * Math.sin(phi) + y * Math.cos(phi)};
  };
  return {S, N, c, phi, rx, ry, W};
};

const head = (g: CanvasRenderingContext2D, p: Pose, far: boolean) => {
  const f = headFrame(p);
  const skin = far ? COL.skinFar : COL.skin;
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
    g.beginPath();
    g.moveTo(c1.x, c1.y);
    g.quadraticCurveTo(c2.x, c2.y, f.W(0.92, -0.3 + 0.06 * p.smile).x, f.W(0.92, -0.3 + 0.06 * p.smile).y);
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
  const n = {x: Math.cos(lean), y: -Math.sin(lean)}; // toward the viewer's front (profile: +x side)
  const S = {x: p.pelvis.x + d.x * BODY.torsoH, y: p.pelvis.y + d.y * BODY.torsoH};

  // far side first: far leg, far arm
  leg(g, p.farHip, p.farKnee, p.farAnkle, COL.pantsFar, COL.shoe);
  const farSh = {x: S.x - n.x * 0.12, y: S.y - n.y * 0.12};
  arm(g, farSh, p.farUp, p.farFore, COL.coatFar);

  // torso, a rounded profile
  const hipF = {x: p.pelvis.x + n.x * 0.34, y: p.pelvis.y + n.y * 0.34};
  const hipB = {x: p.pelvis.x - n.x * 0.3, y: p.pelvis.y - n.y * 0.3};
  const shF = {x: S.x + n.x * BODY.depth, y: S.y + n.y * BODY.depth};
  const shB = {x: S.x - n.x * BODY.depth * 0.9, y: S.y - n.y * BODY.depth * 0.9};
  g.beginPath();
  g.moveTo(hipB.x, hipB.y);
  g.quadraticCurveTo(hipB.x - n.x * 0.08, hipB.y - n.y * 0.08 + 0.7, shB.x, shB.y);
  g.lineTo(shF.x, shF.y);
  g.quadraticCurveTo(hipF.x + n.x * 0.08, hipF.y + n.y * 0.08 + 0.7, hipF.x, hipF.y);
  g.closePath();
  g.fillStyle = COL.coat;
  g.fill();
  g.stroke();
  // accent band at the hip
  g.beginPath();
  g.moveTo(hipB.x + d.x * 0.1, hipB.y + d.y * 0.1);
  g.lineTo(hipF.x + d.x * 0.1, hipF.y + d.y * 0.1);
  g.lineTo(hipF.x + d.x * 0.22, hipF.y + d.y * 0.22);
  g.lineTo(hipB.x + d.x * 0.22, hipB.y + d.y * 0.22);
  g.closePath();
  g.fillStyle = COL.accent;
  g.fill();
  g.stroke();

  // near leg and near arm in front of the torso
  leg(g, p.nearHip, p.nearKnee, p.nearAnkle, COL.pants, COL.shoe);
  const nearSh = {x: S.x + n.x * 0.12, y: S.y + n.y * 0.12};
  arm(g, nearSh, p.nearUp, p.nearFore, COL.coat);

  head(g, p, false);
};
