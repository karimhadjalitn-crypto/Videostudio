import React, {useMemo} from 'react';
import {CanvasTexture, DoubleSide, MeshBasicMaterial, SRGBColorSpace} from 'three';
import {Hand, Pose} from './acting';

// 2D stick character drawn per frame and placed in the 3D world as a flat card.
// Round white head with a thick outline and no neck, thin black strokes for arms and legs,
// white round gloves, a knitted top. Expressions come from the pose, so brows, lids and mouth change smoothly.
// Coordinates: world units, 1 unit = one body-length tenth; feet at y = 0, head centre at HY.

export const INK = '#120b10';
export type Hat = 'none' | 'cap' | 'helmet' | 'fedora' | 'beanie';
export type Knit = 'fairisle' | 'stripes' | 'cable';
export type Garment = 'jacket' | 'vest' | 'knit';
export type StickLook = {
  garment: Garment; // jacket with lapels, hi-vis vest, or knitted pullover
  knit: string; // main colour of the top
  accent: string; // trim / pattern colour
  pattern?: Knit; // knitted pullover only
  hat: Hat;
  hatColor: string;
  hair?: string;
  moustache?: boolean;
  glasses?: boolean;
  chain?: boolean;
  badge?: boolean;
};

export const CARD_W = 2.6; // world units
export const CARD_H = 3.25;
const W = 2160; // card resolution: detail survives close zooms (1.5x the old 1440x1800)
const H = 2700;
const PPU = W / CARD_W; // pixels per unit
const BOTTOM = 0.15; // card bottom sits this far below the floor
const HY = 2.55; // head centre before the upper body is lowered
const HR = 0.4; // head radius in head space
const HS = 1.25; // head scale: world head radius is 0.5
const HIP = 0.98; // hip joint: legs are shorter than before
const PIVOT = 1.05; // torso lean pivot
const UP = -0.17; // upper body (torso, arms, head) sits this much lower
const SH_Y = 1.9; // shoulder height

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Two-bone reach: returns elbow and wrist. The elbow bends away from the body's centre line.
const reach = (sx: number, sy: number, tx: number, ty: number, a: number, b: number, side: number) => {
  let dx = tx - sx;
  let dy = ty - sy;
  let d = Math.hypot(dx, dy);
  const max = (a + b) * 0.995;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  d = Math.max(d, Math.abs(a - b) + 0.01);
  const base = Math.atan2(dy, dx);
  const off = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const c1 = base + off;
  const c2 = base - off;
  const e1: [number, number] = [sx + a * Math.cos(c1), sy + a * Math.sin(c1)];
  const e2: [number, number] = [sx + a * Math.cos(c2), sy + a * Math.sin(c2)];
  const elbow = side * e1[0] >= side * e2[0] ? e1 : e2;
  const wrist: [number, number] = [sx + d * Math.cos(base), sy + d * Math.sin(base)];
  return {elbow, wrist};
};

const stroke = (g: CanvasRenderingContext2D, pts: [number, number][], w: number, color = INK) => {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
};

const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, outline = 0) => {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (outline) {
    g.lineWidth = outline;
    g.strokeStyle = INK;
    g.stroke();
  }
};

// Torso: short and wide, from the collar (under the head) to the hem at 1.2.
const torsoPath = (g: CanvasRenderingContext2D) => {
  g.beginPath();
  g.moveTo(-0.2, 2.1);
  g.quadraticCurveTo(0, 2.16, 0.2, 2.1);
  g.quadraticCurveTo(0.4, 2.06, 0.42, 1.88);
  g.quadraticCurveTo(0.42, 1.5, 0.36, 1.2);
  g.lineTo(-0.36, 1.2);
  g.quadraticCurveTo(-0.42, 1.5, -0.42, 1.88);
  g.quadraticCurveTo(-0.4, 2.06, -0.2, 2.1);
  g.closePath();
};

const drawHat = (g: CanvasRenderingContext2D, look: StickLook) => {
  const c = look.hatColor;
  if (look.hat === 'cap') {
    g.beginPath();
    g.arc(0, 0, HR + 0.02, Math.PI * 0.2, Math.PI * 0.8);
    g.lineTo(-0.36, 0.26);
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.lineWidth = 0.04;
    g.strokeStyle = INK;
    g.stroke();
    // peak toward the front
    g.beginPath();
    g.moveTo(0.3, 0.3);
    g.quadraticCurveTo(0.7, 0.32, 0.66, 0.22);
    g.lineTo(0.3, 0.24);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (look.hat === 'helmet') {
    g.beginPath();
    g.arc(0, 0.02, HR + 0.05, Math.PI * 0.12, Math.PI * 0.88);
    g.lineTo(-0.44, 0.2);
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.lineWidth = 0.04;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = c;
    g.fillRect(-0.48, 0.2, 0.96, 0.07);
    g.lineWidth = 0.03;
    g.strokeRect(-0.48, 0.2, 0.96, 0.07);
  } else if (look.hat === 'fedora') {
    g.fillStyle = c;
    g.lineWidth = 0.035;
    g.strokeStyle = INK;
    g.beginPath();
    g.ellipse(0, 0.36, 0.66, 0.1, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-0.26, 0.38);
    g.quadraticCurveTo(-0.28, 0.62, -0.22, 0.66);
    g.lineTo(0.22, 0.66);
    g.quadraticCurveTo(0.28, 0.62, 0.26, 0.38);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.fillRect(-0.26, 0.42, 0.52, 0.04);
  } else if (look.hat === 'beanie') {
    g.beginPath();
    g.arc(0, 0.02, HR + 0.02, Math.PI * 0.14, Math.PI * 0.86);
    g.lineTo(-0.4, 0.22);
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.lineWidth = 0.04;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = look.accent;
    g.fillRect(-0.42, 0.2, 0.84, 0.1);
    g.lineWidth = 0.03;
    g.strokeRect(-0.42, 0.2, 0.84, 0.1);
  }
};

const drawHair = (g: CanvasRenderingContext2D, color: string) => {
  g.beginPath();
  g.arc(0, 0, HR, Math.PI * 0.1, Math.PI * 0.9);
  g.arc(-0.02, 0.06, HR - 0.08, Math.PI * 0.86, Math.PI * 0.1, true);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 0.03;
  g.strokeStyle = INK;
  g.stroke();
};

// Hand: palm and five fingers, each finger three joints. Curl bends the joints, spread fans the fingers,
// r turns the palm against the forearm. The thumb sits on the other side of the index.
const polyline = (g: CanvasRenderingContext2D, pts: [number, number][], w: number, color: string) => {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.lineWidth = w;
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
};

const drawHand = (g: CanvasRenderingContext2D, elbow: [number, number], wrist: [number, number], hp: Hand) => {
  const base = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) + hp.r;
  const ax = [Math.cos(base), Math.sin(base)];
  const px = [-ax[1], ax[0]];
  const at = (u: number, v: number): [number, number] => [wrist[0] + ax[0] * u + px[0] * v, wrist[1] + ax[1] * u + px[1] * v];
  const finger = (u: number, v: number, ang0: number, lens: number[], curl: number): [number, number][] => {
    const pts: [number, number][] = [at(u, v)];
    let ang = ang0;
    let q = pts[0];
    for (const L of lens) {
      q = [q[0] + L * Math.cos(ang), q[1] + L * Math.sin(ang)];
      pts.push(q);
      ang += curl * 0.9;
    }
    return pts;
  };
  // index, middle, ring, little: from the index side (+v) to the little finger side (-v)
  const digits = [
    {u: 0.115, v: 0.045, lens: [0.06, 0.045, 0.035], c: hp.c[1], i: 0},
    {u: 0.125, v: 0.015, lens: [0.068, 0.05, 0.04], c: hp.c[2], i: 1},
    {u: 0.12, v: -0.015, lens: [0.062, 0.046, 0.036], c: hp.c[3], i: 2},
    {u: 0.105, v: -0.042, lens: [0.05, 0.036, 0.03], c: hp.c[4], i: 3},
  ];
  for (const d of digits) {
    const ang0 = base + (1.5 - d.i) * hp.s * 0.22;
    const pts = finger(d.u, d.v, ang0, d.lens, d.c);
    polyline(g, pts, 0.05, INK);
    polyline(g, pts, 0.032, '#ffffff');
    // knuckles: small dots at the two inner joints
    for (const j of [1, 2]) {
      g.beginPath();
      g.arc(pts[j][0], pts[j][1], 0.008, 0, Math.PI * 2);
      g.fillStyle = INK;
      g.fill();
    }
  }
  // thumb: starts low on the palm, points away from the index
  const tpts = finger(0.05, -0.06, base - 0.85, [0.05, 0.04], hp.c[0]);
  polyline(g, tpts, 0.05, INK);
  polyline(g, tpts, 0.032, '#ffffff');
  // palm on top of the finger roots
  const pc = at(0.07, 0);
  g.beginPath();
  g.ellipse(pc[0], pc[1], 0.075, 0.07, base, 0, Math.PI * 2);
  g.fillStyle = '#ffffff';
  g.fill();
  g.lineWidth = 0.022;
  g.strokeStyle = INK;
  g.stroke();
  // palm crease, a light tint so the palm reads as a surface
  polyline(g, [at(0.02, -0.03), at(0.09, 0.0)], 0.012, '#b9aab3');
};

// Teardrop with the tip up: sweat and tears. World-up coordinates, like the rest of the head.
const teardrop = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, alpha: number) => {
  if (alpha <= 0.01) return;
  g.save();
  g.globalAlpha = Math.min(1, alpha);
  g.beginPath();
  g.moveTo(x, y + 2 * r);
  g.quadraticCurveTo(x + r, y + r * 1.1, x + r, y);
  g.arc(x, y, r, 0, Math.PI, true);
  g.quadraticCurveTo(x - r, y + r * 1.1, x, y + 2 * r);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 0.012;
  g.strokeStyle = INK;
  g.stroke();
  g.restore();
};

// Extra cues in head space: flushed cheeks, a pulsing red temple with veins, a sweat drop and tears.
// They tilt with the head. Timing comes from p.time, so the pulse and the drip move continuously.
const drawHeadFx = (g: CanvasRenderingContext2D, p: Pose, dx: number) => {
  const beat = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 1.2 * p.time)), 6); // short heartbeat-like pulse
  if (p.flush > 0.02) {
    g.save();
    g.globalAlpha = 0.65 * p.flush;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(s * 0.25 + dx, -0.1, 0.075, 0.05, 0, 0, Math.PI * 2);
      g.fillStyle = '#e0524a';
      g.fill();
    }
    g.restore();
  }
  if (p.vein > 0.02) {
    for (const s of [-1, 1]) {
      const cx = s * 0.3;
      const cy = 0.1;
      g.save();
      g.beginPath();
      g.arc(0, 0, HR, 0, Math.PI * 2);
      g.clip();
      g.globalAlpha = p.vein * (0.45 + 0.35 * beat);
      g.beginPath();
      g.ellipse(cx, cy, 0.07 + 0.02 * beat, 0.085 + 0.02 * beat, 0, 0, Math.PI * 2);
      g.fillStyle = '#d2271f';
      g.fill();
      g.globalAlpha = p.vein;
      g.strokeStyle = '#6e0c0c';
      g.lineCap = 'round';
      g.lineWidth = 0.014 + 0.008 * beat;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + s * 0.12, cy + 0.06);
      g.moveTo(cx, cy);
      g.lineTo(cx + s * 0.1, cy - 0.05);
      g.moveTo(cx, cy);
      g.lineTo(cx + s * 0.05, cy + 0.12);
      g.stroke();
      g.restore();
    }
  }
  if (p.sweat > 0.02) {
    const ph = (p.time * 0.55) % 1; // a bead forms at the top right, slides out and drops
    const wob = Math.sin(p.time * 9) * 0.006; // small nervous shiver
    const x = 0.34 + wob + ph * 0.1;
    const y = 0.32 - ph * 0.22;
    const a = p.sweat * (ph < 0.8 ? 1 : Math.max(0, (1 - ph) / 0.2));
    teardrop(g, x, y, 0.06, '#9fdcf2', a);
  }
  if (p.tear > 0.02) {
    for (const s of [-1, 1]) {
      const ph = (p.time * 0.45 + (s > 0 ? 0.5 : 0)) % 1;
      const a = p.tear * (ph < 0.75 ? 1 : (1 - ph) / 0.25);
      teardrop(g, s * 0.15 + dx, -0.03 - ph * 0.2, 0.024, '#9fdcf2', a);
    }
  }
};

const drawFace = (g: CanvasRenderingContext2D, p: Pose, look: StickLook, dx: number) => {
  // brows: thick and clear; lift raises both, slant pulls the inner ends down (anger)
  const [lift, slant] = p.brow;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const ex = s * 0.15 + dx;
    const ey = 0.04;
    const lid = p.lid[s < 0 ? 0 : 1];
    // eye: pupil size and squint change its shape, the lid covers part of it
    const rx = 0.045 * p.pupil;
    const ry = Math.max(0.012, 0.045 * p.pupil * (1 - lid * 0.9) * (1 - p.squint * 0.4));
    g.beginPath();
    g.ellipse(ex + p.gaze[0] * 0.025, ey + p.gaze[1] * 0.02, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
    // heavy lid line, sinks as the eye closes
    g.lineWidth = 0.04;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(ex - 0.07, ey + 0.055 - lid * 0.1);
    g.lineTo(ex + 0.07, ey + 0.055 - lid * 0.1);
    g.stroke();
    // brow
    // each side gets its own lift (asym). slant > 0 pulls the inner end down (anger), < 0 up (sorrow)
    const liftS = lift + p.asym * s * 0.5;
    const bo: [number, number] = [s * 0.25 + dx, 0.17 + liftS * 0.09 + slant * 0.03];
    const bi: [number, number] = [s * 0.07 + dx, 0.17 + liftS * 0.09 - slant * 0.1];
    stroke(g, [bo, bi], 0.055);
  }
  // nose wrinkle: two short creases either side of the bridge
  if (p.nose > 0.02) {
    g.globalAlpha = Math.min(1, p.nose);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(dx + s * 0.03, -0.01);
      g.quadraticCurveTo(dx + s * 0.07, 0.03, dx + s * 0.1, -0.04);
      g.lineWidth = 0.022;
      g.strokeStyle = INK;
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // mouth: corners follow the mouth value, open mouth is a filled shape with teeth
  const cy = -0.2 + p.mouth * 0.035;
  const ctrl = cy - p.mouth * 0.07;
  const x0 = dx - 0.11;
  const x1 = dx + 0.11;
  // one-sided mouth: the corner on the side asym points to is raised (smirk, sneer)
  const yL = cy - 0.05 * Math.max(0, -p.asym);
  const yR = cy - 0.05 * Math.max(0, p.asym);
  if (p.open > 0.6 && Math.abs(p.mouth) < 0.35) {
    // surprise: a round open mouth, no teeth
    g.beginPath();
    g.ellipse(dx, cy - 0.04, 0.075, 0.035 + 0.075 * p.open, 0, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
  } else if (p.open > 0.05) {
    g.beginPath();
    g.moveTo(x0, yL);
    g.quadraticCurveTo(dx, ctrl, x1, yR);
    g.quadraticCurveTo(dx, ctrl - p.open * 0.16, x0, yL);
    g.closePath();
    g.fillStyle = INK;
    g.fill();
    if (p.open > 0.5 && p.mouth > 0.3) {
      const topMid = 0.5 * (cy + ctrl);
      g.fillStyle = '#ffffff';
      g.fillRect(dx - 0.07, topMid - 0.035, 0.14, 0.035);
    }
  } else {
    stroke(g, [[x0, yL], [dx, ctrl], [x1, yR]], 0.05);
  }
  if (look.moustache) {
    g.lineCap = 'round';
    stroke(g, [[dx - 0.13, -0.08], [dx, -0.1], [dx + 0.13, -0.08]], 0.075);
  }
  if (look.glasses) {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(s * 0.15 + dx, 0.04, 0.085, 0, Math.PI * 2);
      g.lineWidth = 0.03;
      g.strokeStyle = INK;
      g.stroke();
    }
    stroke(g, [[-0.065 + dx, 0.04], [0.065 + dx, 0.04]], 0.03);
  }
};


// ---- clothing: each top has its own construction and depth ----

// Light comes from the upper left. Shapes get a lit side and a shadow side, so they read as cloth.
const LIGHT = [-0.35, 0.5];
const BLUR = 12; // soft shadow radius in canvas pixels (card is 1440 px wide)

// Draw something with a soft cast shadow (pixel units, not affected by the card transform).
const soft = (g: CanvasRenderingContext2D, blur: number, color: string, ox: number, oy: number, fn: () => void) => {
  g.save();
  g.shadowBlur = blur;
  g.shadowColor = color;
  g.shadowOffsetX = ox;
  g.shadowOffsetY = oy;
  fn();
  g.restore();
};

// Button that sits proud of the cloth: soft drop shadow, lit rim up-left, two holes.
const button = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  soft(g, BLUR * 1.1, 'rgba(0,0,0,0.7)', 6, 9, () => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  });
  const gr = g.createRadialGradient(x + LIGHT[0] * r * 0.5, y + LIGHT[1] * r * 0.5, r * 0.1, x, y, r);
  gr.addColorStop(0, '#fff6d6');
  gr.addColorStop(0.35, color);
  gr.addColorStop(1, shadeHex(color.startsWith('#') ? color : '#c9a13a', -0.5));
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = gr;
  g.fill();
  g.lineWidth = 0.009;
  g.strokeStyle = INK;
  g.stroke();
  for (const d of [-1, 1]) {
    g.beginPath();
    g.arc(x + d * r * 0.36, y, r * 0.16, 0, Math.PI * 2);
    g.fillStyle = 'rgba(40,20,0,0.75)';
    g.fill();
  }
};

// Fold in the cloth: soft shadow band, crisp dark crease, light edge beside it.
const fold = (g: CanvasRenderingContext2D, pts: [number, number][], w = 0.02) => {
  const path = (dx = 0, dy = 0) => {
    g.beginPath();
    g.moveTo(pts[0][0] + dx, pts[0][1] + dy);
    g.quadraticCurveTo(pts[1][0] + dx, pts[1][1] + dy, pts[2][0] + dx, pts[2][1] + dy);
  };
  g.lineCap = 'round';
  soft(g, BLUR, 'rgba(0,0,0,0.55)', 0, 0, () => {
    path();
    g.lineWidth = w * 2.2;
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.stroke();
  });
  path();
  g.lineWidth = w;
  g.strokeStyle = 'rgba(0,0,0,0.42)';
  g.stroke();
  path(0.012, 0.01);
  g.lineWidth = w * 0.35;
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.stroke();
};

// Sewn seam: raised thread, a light stitch with a dark shadow under it.
const seam = (g: CanvasRenderingContext2D, pts: [number, number][], color = 'rgba(255,240,200,0.6)') => {
  const path = (dx: number, dy: number) => {
    g.beginPath();
    g.moveTo(pts[0][0] + dx, pts[0][1] + dy);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] + dx, pts[i][1] + dy);
  };
  g.setLineDash([0.02, 0.016]);
  g.lineWidth = 0.009;
  path(0.004, -0.005);
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.stroke();
  path(0, 0);
  g.strokeStyle = color;
  g.stroke();
  g.setLineDash([]);
};

// Pocket: soft drop shadow, dark inner top edge, flap with its own shadow.
const pocket = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, flap: boolean) => {
  soft(g, BLUR, 'rgba(0,0,0,0.5)', 3, 5, () => {
    g.fillStyle = shadeHex(base, -0.2);
    g.fillRect(x, y, w, h);
  });
  g.fillStyle = shadeHex(base, -0.4);
  g.fillRect(x, y, w, h);
  const ig = g.createLinearGradient(0, y + h, 0, y + h * 0.4);
  ig.addColorStop(0, shadeHex(base, -0.1));
  ig.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = ig;
  g.fillRect(x + 0.01, y + 0.01, w - 0.02, h - 0.02);
  g.lineWidth = 0.012;
  g.strokeStyle = INK;
  g.strokeRect(x, y, w, h);
  if (flap) {
    soft(g, BLUR * 0.8, 'rgba(0,0,0,0.5)', 2, 4, () => {
      g.fillStyle = shadeHex(base, 0.06);
      g.fillRect(x - 0.01, y + h - 0.04, w + 0.02, 0.045);
    });
    g.strokeRect(x - 0.01, y + h - 0.04, w + 0.02, 0.045);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(x - 0.01, y + h + 0.001, w + 0.02, 0.006);
  }
};

// Knit stitches: V marks with a light edge and a dark edge, so the surface has relief.
const stitches = (g: CanvasRenderingContext2D, x0: number, x1: number, y0: number, y1: number, step: number, alpha = 0.3) => {
  g.save();
  g.lineWidth = 0.008;
  for (let y = y0, r = 0; y < y1; y += step, r++) {
    for (let x = x0 + (r % 2) * step * 0.5; x < x1; x += step) {
      for (const [dx, dy, col] of [[0.003, -0.003, 'rgba(255,255,255,' + alpha * 0.5 + ')'], [0, 0, 'rgba(0,0,0,' + alpha + ')']] as const) {
        g.beginPath();
        g.moveTo(x - 0.012 + dx, y + 0.012 + dy);
        g.lineTo(x + dx, y - 0.008 + dy);
        g.lineTo(x + 0.012 + dx, y + 0.012 + dy);
        g.strokeStyle = col;
        g.stroke();
      }
    }
  }
  g.restore();
};

// Shading over the whole torso: lit upper-left, darker toward the hem, sides turn away.
const torsoShade = (g: CanvasRenderingContext2D) => {
  const lg = g.createLinearGradient(0, 2.1, 0, 1.2);
  lg.addColorStop(0, 'rgba(255,255,255,0.14)');
  lg.addColorStop(0.5, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = lg;
  g.fillRect(-0.5, 1.2, 1, 0.9);
  const rg = g.createRadialGradient(LIGHT[0] * 0.2, 1.75, 0.12, 0, 1.7, 0.62);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(0.8, 'rgba(0,0,0,0.3)');
  rg.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = rg;
  g.fillRect(-0.5, 1.2, 1, 0.9);
  // rim shadow along both sides of the body
  for (const sd of [-1, 1]) {
    const e = g.createLinearGradient(sd * 0.42, 0, sd * 0.2, 0);
    e.addColorStop(0, 'rgba(0,0,0,0.45)');
    e.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = e;
    g.fillRect(sd > 0 ? 0.2 : -0.5, 1.2, 0.3, 0.9);
  }
};

// Ribbed band: vertical ribs, each with a lit face and a shadowed face.
const ribs = (g: CanvasRenderingContext2D, y0: number, h: number, step = 0.026) => {
  for (let x = -0.42; x <= 0.42; x += step) {
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.fillRect(x, y0, step * 0.45, h);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(x + step * 0.45, y0, step * 0.3, h);
  }
};

const drawKnit = (g: CanvasRenderingContext2D, look: StickLook) => {
  // ribbed hem and neck band; the hem casts a shadow onto the cloth above it
  soft(g, BLUR, 'rgba(0,0,0,0.5)', 0, 6, () => {
    g.fillStyle = shadeHex(look.knit, -0.35);
    g.fillRect(-0.5, 1.33, 1, 0.02);
  });
  ribs(g, 1.2, 0.13);
  ribs(g, 1.97, 0.13);
  g.fillStyle = shadeHex(look.knit, -0.3);
  g.fillRect(-0.5, 1.32, 1, 0.02);
  g.fillRect(-0.5, 1.96, 1, 0.02);
  stitches(g, -0.42, 0.42, 1.36, 1.94, 0.04, 0.3);

  if (look.pattern === 'fairisle') {
    // raised diamonds: each casts a soft shadow onto the knit, then a lit top edge
    for (let r = 0; r < 6; r++) {
      const y = 1.4 + r * 0.1;
      for (let c = 0; c < 5; c++) {
        const cx = -0.32 + c * 0.16 + (r % 2) * 0.08;
        const diamond = () => {
          g.beginPath();
          g.moveTo(cx, y + 0.05);
          g.lineTo(cx + 0.055, y);
          g.lineTo(cx, y - 0.05);
          g.lineTo(cx - 0.055, y);
          g.closePath();
        };
        soft(g, BLUR * 0.9, 'rgba(0,0,0,0.55)', 4, 6, () => {
          diamond();
          g.fillStyle = shadeHex(look.accent, -0.3);
          g.fill();
        });
        diamond();
        const dg = g.createLinearGradient(cx - 0.05, y + 0.05, cx + 0.05, y - 0.05);
        dg.addColorStop(0, shadeHex(look.accent, 0.25));
        dg.addColorStop(0.5, look.accent);
        dg.addColorStop(1, shadeHex(look.accent, -0.3));
        g.fillStyle = dg;
        g.fill();
        g.lineWidth = 0.007;
        g.strokeStyle = 'rgba(0,0,0,0.6)';
        g.stroke();
        g.beginPath();
        g.arc(cx, y, 0.016, 0, Math.PI * 2);
        g.fillStyle = shadeHex(look.knit, -0.2);
        g.fill();
      }
    }
  } else if (look.pattern === 'cable') {
    for (const cx of [-0.24, 0, 0.24]) {
      for (const off of [-0.022, 0.022]) {
        const path = () => {
          g.beginPath();
          for (let y = 1.3, i = 0; y <= 2.0; y += 0.01, i++) {
            const x = cx + off + 0.03 * Math.sin((y / 0.2) * Math.PI * 2 + off * 30);
            i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
        };
        soft(g, BLUR, 'rgba(0,0,0,0.5)', 4, 4, () => {
          path();
          g.lineWidth = 0.04;
          g.strokeStyle = 'rgba(0,0,0,0.5)';
          g.stroke();
        });
        path();
        g.lineWidth = 0.03;
        g.strokeStyle = look.accent;
        g.stroke();
        path();
        g.lineWidth = 0.008;
        g.strokeStyle = 'rgba(255,255,255,0.25)';
        g.stroke();
      }
    }
  } else {
    for (let y = 1.42; y < 1.96; y += 0.14) {
      g.fillStyle = look.accent;
      g.fillRect(-0.5, y, 1, 0.06);
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.fillRect(-0.5, y, 1, 0.012);
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(-0.5, y + 0.06, 1, 0.016);
      g.fillStyle = look.knit;
      g.fillRect(-0.5, y + 0.078, 1, 0.012);
    }
  }
  // raglan seams from the neck band to the armpits, and the folds at the armpits and waist
  for (const sd of [-1, 1]) {
    seam(g, [[sd * 0.2, 2.02], [sd * 0.34, 1.92], [sd * 0.4, 1.7]], 'rgba(255,255,255,0.3)');
  }
  fold(g, [[-0.3, 1.9], [-0.26, 1.6], [-0.3, 1.36]], 0.03);
  fold(g, [[0.3, 1.9], [0.27, 1.6], [0.31, 1.34]], 0.03);
  torsoShade(g);
};

const drawJacket = (g: CanvasRenderingContext2D, look: StickLook) => {
  const gold = look.accent;
  const navyLight = shadeHex(look.knit, 0.14);
  // stand collar: soft shadow onto the chest below it, then the collar itself
  soft(g, BLUR * 1.5, 'rgba(0,0,0,0.6)', 0, 8, () => {
    g.fillStyle = shadeHex(look.knit, -0.4);
    g.fillRect(-0.3, 1.99, 0.6, 0.02);
  });
  g.fillStyle = shadeHex(look.knit, -0.35);
  g.fillRect(-0.16, 2.03, 0.32, 0.13);
  const cg = g.createLinearGradient(-0.16, 0, 0.16, 0);
  cg.addColorStop(0, 'rgba(255,255,255,0.12)');
  cg.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = cg;
  g.fillRect(-0.16, 2.03, 0.32, 0.13);
  g.lineWidth = 0.02;
  g.strokeStyle = INK;
  g.strokeRect(-0.16, 2.03, 0.32, 0.13);
  g.fillStyle = gold;
  g.fillRect(-0.16, 2.14, 0.32, 0.02);
  seam(g, [[-0.14, 2.06], [0.14, 2.06]], 'rgba(255,230,160,0.5)');
  // shirt collar points, casting a shadow on the stand collar
  soft(g, BLUR * 0.7, 'rgba(0,0,0,0.5)', 3, 4, () => {
    g.beginPath();
    g.moveTo(-0.1, 2.05);
    g.lineTo(0, 1.96);
    g.lineTo(0.1, 2.05);
    g.fillStyle = '#e9e5dc';
    g.fill();
  });
  g.lineWidth = 0.01;
  g.strokeStyle = INK;
  g.stroke();
  // lapels: a rolled facing with a lit edge, a shadowed fold, a stitched edge and a buttonhole
  for (const sd of [-1, 1]) {
    const lapel = () => {
      g.beginPath();
      g.moveTo(sd * 0.04, 2.0);
      g.lineTo(sd * 0.2, 2.02);
      g.lineTo(sd * 0.27, 1.42);
      g.lineTo(sd * 0.13, 1.1);
      g.lineTo(sd * 0.02, 1.5);
      g.closePath();
    };
    soft(g, BLUR * 1.2, 'rgba(0,0,0,0.6)', sd * 6, 8, () => {
      lapel();
      g.fillStyle = shadeHex(look.knit, -0.4);
      g.fill();
    });
    lapel();
    const lg = g.createLinearGradient(sd * 0.27, 1.42, sd * 0.02, 2.0);
    lg.addColorStop(0, shadeHex(look.knit, -0.1));
    lg.addColorStop(1, navyLight);
    g.fillStyle = lg;
    g.fill();
    g.lineWidth = 0.02;
    g.strokeStyle = INK;
    g.stroke();
    seam(g, [[sd * 0.1, 1.94], [sd * 0.22, 1.5], [sd * 0.2, 1.3]], 'rgba(255,230,160,0.55)');
    fold(g, [[sd * 0.16, 1.7], [sd * 0.2, 1.5], [sd * 0.18, 1.3]], 0.016);
    // buttonhole with a gold lapel pin
    g.fillStyle = 'rgba(0,0,0,0.7)';
    g.fillRect(sd * 0.17 - 0.012, 1.8, 0.024, 0.006);
    disc(g, sd * 0.17, 1.84, 0.012, gold, 0.006);
  }
  // shoulder seams
  for (const sd of [-1, 1]) {
    seam(g, [[sd * 0.4, 1.9], [sd * 0.32, 2.0]], 'rgba(255,255,255,0.35)');
  }
  // double row of buttons that stand proud of the cloth
  for (const sd of [-1, 1]) {
    for (const y of [1.78, 1.56]) {
      button(g, sd * 0.1, y, 0.03, gold);
    }
  }
  // breast pocket with flap, on the left; pen clip standing out of it
  pocket(g, -0.31, 1.66, 0.15, 0.13, look.knit, true);
  soft(g, 6, 'rgba(0,0,0,0.6)', 2, 3, () => {
    g.fillStyle = '#c8ccd2';
    g.fillRect(-0.25, 1.79, 0.012, 0.05);
  });
  // shoulder boards with a bevel and a drop shadow
  for (const sd of [-1, 1]) {
    const x = sd > 0 ? 0.26 : -0.4;
    soft(g, BLUR * 0.8, 'rgba(0,0,0,0.5)', 3, 5, () => {
      g.fillStyle = gold;
      g.fillRect(x, 1.96, 0.14, 0.07);
    });
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillRect(x, 2.0, 0.14, 0.03);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(x, 1.96, 0.14, 0.012);
    g.lineWidth = 0.012;
    g.strokeStyle = INK;
    g.strokeRect(x, 1.96, 0.14, 0.07);
  }
  // belt with a buckle that stands out, and the belt's shadow on the cloth
  soft(g, BLUR, 'rgba(0,0,0,0.6)', 0, 7, () => {
    g.fillStyle = INK;
    g.fillRect(-0.42, 1.24, 0.84, 0.07);
  });
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(-0.42, 1.3, 0.84, 0.012);
  soft(g, BLUR * 0.8, 'rgba(0,0,0,0.5)', 4, 6, () => {
    g.fillStyle = gold;
    g.fillRect(-0.06, 1.23, 0.12, 0.09);
  });
  const bg = g.createLinearGradient(-0.06, 1.23, 0.06, 1.32);
  bg.addColorStop(0, 'rgba(255,255,255,0.5)');
  bg.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = bg;
  g.fillRect(-0.06, 1.23, 0.12, 0.09);
  g.lineWidth = 0.01;
  g.strokeStyle = INK;
  g.strokeRect(-0.06, 1.23, 0.12, 0.09);
  // folds from the armpits and the waist
  fold(g, [[-0.34, 1.85], [-0.28, 1.6], [-0.32, 1.36]], 0.028);
  fold(g, [[0.34, 1.85], [0.3, 1.6], [0.33, 1.36]], 0.028);
  fold(g, [[-0.12, 1.5], [-0.1, 1.36], [-0.14, 1.27]], 0.018);
  torsoShade(g);
};

const drawVest = (g: CanvasRenderingContext2D, look: StickLook) => {
  // shirt under the vest, with its collar casting onto the chest
  soft(g, BLUR * 0.7, 'rgba(0,0,0,0.5)', 3, 4, () => {
    g.beginPath();
    g.moveTo(-0.14, 2.1);
    g.lineTo(0, 1.96);
    g.lineTo(0.14, 2.1);
    g.closePath();
    g.fillStyle = '#e9e5dc';
    g.fill();
  });
  g.lineWidth = 0.012;
  g.strokeStyle = INK;
  g.stroke();
  // mesh fabric: small holes with a dark rim
  for (let x = -0.4; x < 0.42; x += 0.03) {
    for (let y = 1.25; y < 1.95; y += 0.03) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x, y, 0.008, 0.008);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(x + 0.008, y + 0.008, 0.006, 0.006);
    }
  }
  // reflective bands: a sheen gradient, diagonal hatch, a gloss line; they cast onto the vest
  for (const y of [1.5, 1.6]) {
    soft(g, BLUR * 0.7, 'rgba(0,0,0,0.45)', 0, 5, () => {
      g.fillStyle = look.accent;
      g.fillRect(-0.5, y, 1, 0.05);
    });
    const rg = g.createLinearGradient(0, y, 0, y + 0.05);
    rg.addColorStop(0, 'rgba(255,255,255,0.5)');
    rg.addColorStop(0.5, 'rgba(255,255,255,0)');
    rg.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = rg;
    g.fillRect(-0.5, y, 1, 0.05);
    g.strokeStyle = 'rgba(60,60,60,0.5)';
    g.lineWidth = 0.008;
    g.beginPath();
    for (let x = -0.5; x < 0.5; x += 0.035) {
      g.moveTo(x, y);
      g.lineTo(x + 0.025, y + 0.05);
    }
    g.stroke();
  }
  // zip: raised teeth, slider with a shadow, pull tab hanging from it
  g.lineWidth = 0.014;
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.beginPath();
  for (let y = 1.22; y < 2.0; y += 0.022) {
    g.moveTo(-0.014, y);
    g.lineTo(-0.004, y);
    g.moveTo(0.004, y + 0.011);
    g.lineTo(0.014, y + 0.011);
  }
  g.stroke();
  g.lineWidth = 0.01;
  g.strokeStyle = '#d4cfbf';
  g.beginPath();
  for (let y = 1.22; y < 2.0; y += 0.022) {
    g.moveTo(-0.01, y - 0.004);
    g.lineTo(-0.002, y - 0.004);
    g.moveTo(0.006, y + 0.007);
    g.lineTo(0.014, y + 0.007);
  }
  g.stroke();
  soft(g, BLUR * 0.8, 'rgba(0,0,0,0.6)', 4, 6, () => {
    g.fillStyle = '#d9d4c4';
    g.fillRect(-0.025, 1.97, 0.05, 0.045);
  });
  g.lineWidth = 0.01;
  g.strokeStyle = INK;
  g.strokeRect(-0.025, 1.97, 0.05, 0.045);
  soft(g, BLUR * 0.6, 'rgba(0,0,0,0.5)', 3, 4, () => {
    g.beginPath();
    g.moveTo(0, 1.97);
    g.lineTo(0.03, 1.89);
    g.lineTo(0.052, 1.91);
    g.lineTo(0.022, 2.0);
    g.closePath();
    g.fillStyle = shadeHex(look.knit, -0.1);
    g.fill();
  });
  g.stroke();
  // chest pockets, cut into the cloth, with stitching and a pen
  for (const sd of [-1, 1]) {
    const px = sd > 0 ? 0.1 : -0.28;
    pocket(g, px, 1.78, 0.18, 0.15, look.knit, true);
    seam(g, [[px + 0.012, 1.8], [px + 0.012, 1.91]], 'rgba(255,240,200,0.55)');
    seam(g, [[px + 0.168, 1.8], [px + 0.168, 1.91]], 'rgba(255,240,200,0.55)');
    soft(g, 6, 'rgba(0,0,0,0.5)', 2, 3, () => {
      g.beginPath();
      g.moveTo(px + 0.05, 1.93);
      g.lineTo(px + 0.05, 1.99);
      g.lineWidth = 0.016;
      g.strokeStyle = '#2a4aa0';
      g.stroke();
    });
  }
  // shoulder straps, each with a seam and a shadow below
  for (const sd of [-1, 1]) {
    const x = sd > 0 ? 0.14 : -0.2;
    soft(g, BLUR * 0.6, 'rgba(0,0,0,0.5)', 2, 4, () => {
      g.fillStyle = shadeHex(look.knit, -0.15);
      g.fillRect(x, 2.0, 0.07, 0.12);
    });
    g.lineWidth = 0.01;
    g.strokeStyle = INK;
    g.strokeRect(x, 2.0, 0.07, 0.12);
    seam(g, [[x + 0.035, 2.01], [x + 0.035, 2.11]], 'rgba(255,255,255,0.35)');
  }
  // cargo pocket on the left hip with a flap, tool loop on the right hip
  pocket(g, -0.4, 1.3, 0.2, 0.22, look.knit, true);
  soft(g, BLUR * 0.6, 'rgba(0,0,0,0.6)', 3, 4, () => {
    g.beginPath();
    g.arc(0.34, 1.3, 0.035, 0, Math.PI * 2);
    g.lineWidth = 0.016;
    g.strokeStyle = INK;
    g.stroke();
  });
  fold(g, [[0.18, 1.8], [0.14, 1.55], [0.2, 1.32]], 0.024);
  torsoShade(g);
};

// darken or lighten a #rrggbb colour by k in [-1, 1]
const shadeHex = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => {
    const c = k < 0 ? v * (1 + k) : v + (255 - v) * k;
    return Math.round(Math.min(255, Math.max(0, c)));
  };
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};

export const drawStick = (g: CanvasRenderingContext2D, p: Pose, look: StickLook) => {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  // world units, y up, feet at y = 0
  g.setTransform(PPU, 0, 0, -PPU, W / 2, H - BOTTOM * PPU);

  // legs: thin black strokes with joints and rounded shoes
  for (const s of [-1, 1]) {
    const hip: [number, number] = [s * 0.16, HIP];
    const knee: [number, number] = [s * 0.2, 0.52];
    const ankle: [number, number] = [s * 0.17, 0.1];
    stroke(g, [hip, knee, ankle], 0.062);
    disc(g, knee[0], knee[1], 0.034, INK);
    g.beginPath();
    g.ellipse(s * 0.2, 0.05, 0.15, 0.055, 0, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
  }

  // upper body leans around the hip
  g.save();
  g.translate(0, PIVOT);
  g.rotate(-p.lean);
  g.translate(0, -PIVOT);

  // top: base colour, then the garment's own construction
  g.save();
  g.translate(0, UP);
  torsoPath(g);
  g.fillStyle = look.knit;
  g.fill();
  g.save();
  torsoPath(g);
  g.clip();
  if (look.garment === 'jacket') drawJacket(g, look);
  else if (look.garment === 'vest') drawVest(g, look);
  else drawKnit(g, look);
  g.restore();
  torsoPath(g);
  g.lineWidth = 0.04;
  g.strokeStyle = INK;
  g.stroke();

  if (look.chain) {
    for (let i = 0; i < 9; i++) {
      const x = -0.24 + i * 0.06;
      disc(g, x, 2.2 - 0.9 * x * x, 0.022, '#d9b04a', 0.008);
    }
  }
  if (look.badge) {
    g.beginPath();
    g.moveTo(0.18, 1.92);
    g.lineTo(0.24, 1.84);
    g.lineTo(0.18, 1.76);
    g.lineTo(0.12, 1.84);
    g.closePath();
    g.fillStyle = '#d9b04a';
    g.fill();
    g.lineWidth = 0.02;
    g.strokeStyle = INK;
    g.stroke();
  }

  g.restore();

  // arms: thin black strokes, white round gloves
  const arms: [number, [number, number], Hand][] = [
    [-1, p.hands[0], p.fingers[0]],
    [1, p.hands[1], p.fingers[1]],
  ];
  for (const [s, hand, fingers] of arms) {
    const sh: [number, number] = [s * 0.36, SH_Y + UP];
    const {elbow, wrist} = reach(sh[0], sh[1], hand[0], hand[1], 0.42, 0.4, s);
    stroke(g, [sh, elbow, wrist], 0.056);
    drawHand(g, elbow, wrist, fingers);
  }

  // head: circle, no neck, sits on the collar
  g.save();
  g.translate(0, HY + UP);
  g.rotate(-p.tilt);
  g.scale(HS, HS);
  const grad = g.createRadialGradient(-0.12, 0.14, 0.02, 0, 0, HR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#e4dfd7');
  g.beginPath();
  g.arc(0, 0, HR, 0, Math.PI * 2);
  g.fillStyle = grad;
  g.fill();
  if (look.hair && look.hat === 'none') drawHair(g, look.hair);
  g.lineWidth = 0.05;
  g.strokeStyle = INK;
  g.beginPath();
  g.arc(0, 0, HR, 0, Math.PI * 2);
  g.stroke();
  drawHat(g, look);
  drawFace(g, p, look, p.yaw * 0.12);
  drawHeadFx(g, p, p.yaw * 0.12);
  g.restore();

  g.restore();
};

// One character: a flat card for the drawing, plus invisible stand-in volumes (torso, head, legs)
// that only cast shadows. A flat card alone casts a sliver, so the shadow would not read as a figure.
export const StickFigure = ({look, x = 0, pose}: {look: StickLook; x?: number; pose: Pose}) => {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [canvas]);
  const mat = useMemo(() => new MeshBasicMaterial({map: tex, transparent: false, alphaTest: 0.5, toneMapped: false, side: DoubleSide}), [tex]);
  // invisible: writes neither colour nor depth in the main pass, but still casts into the shadow map
  const hidden = useMemo(() => new MeshBasicMaterial({colorWrite: false, depthWrite: false}), []);

  drawStick(canvas.getContext('2d')!, pose, look);
  tex.needsUpdate = true;

  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, CARD_H / 2 - BOTTOM, 0]} material={mat}>
        <planeGeometry args={[CARD_W, CARD_H]} />
      </mesh>
      <mesh position={[0, 1.65 + UP, 0]} castShadow material={hidden}>
        <boxGeometry args={[0.84, 0.9, 0.3]} />
      </mesh>
      <mesh position={[0, HY + UP, 0]} castShadow material={hidden}>
        <sphereGeometry args={[HR * HS, 16, 12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.17, 0.54, 0]} castShadow material={hidden}>
          <boxGeometry args={[0.12, 0.9, 0.12]} />
        </mesh>
      ))}
    </group>
  );
};
