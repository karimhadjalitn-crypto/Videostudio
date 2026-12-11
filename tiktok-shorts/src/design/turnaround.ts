// Phase 2: three new body and head proposals as turnaround sheets.
// Units: 1 = head height. The canvas transform flips y, so y points up in the drawing code.
// Each proposal: stockier than the first rig, with a lower centre of mass and a heavier head.

export type Body = {
  name: string;
  note: string;
  hipY: number; // hip joint height above the ground (includes the shoes)
  torsoH: number;
  shHW: number; // shoulder half width
  hipHW: number; // hip half width
  depth: number; // torso half depth (side view)
  bulge: number; // belly or chest bulge, added to the torso outline
  headH: number;
  headW: number;
  neck: number;
  armL: number; // upper arm length, forearm equal
  armW: number;
  handR: number;
  legW: number;
  legX: number; // leg offset from the centre line (front view)
  coat: string;
  pants: string;
  hair: string;
  skin: string;
  accent: string;
};

export const BODIES: Body[] = [
  {
    name: 'A · Kompakt, tief',
    note: 'Gedrungen, Schultern nah am Kopf, kurze Beine.',
    hipY: 1.0, torsoH: 1.0, shHW: 0.5, hipHW: 0.42, depth: 0.34, bulge: 0.0,
    headH: 0.95, headW: 0.84, neck: 0.12,
    armL: 0.5, armW: 0.22, handR: 0.12, legW: 0.28, legX: 0.2,
    coat: '#2f6f5a', pants: '#3a3f52', hair: '#5a3a22', skin: '#f4d6b8', accent: '#d9b44a',
  },
  {
    name: 'B · Breit, hoch',
    note: 'Breite Brust, großer Kopf, lange Arme, kräftige Beine.',
    hipY: 1.25, torsoH: 1.3, shHW: 0.68, hipHW: 0.5, depth: 0.42, bulge: 0.04,
    headH: 1.1, headW: 1.0, neck: 0.12,
    armL: 0.56, armW: 0.26, handR: 0.14, legW: 0.34, legX: 0.24,
    coat: '#8a3a2c', pants: '#2c3e5a', hair: '#1f1a22', skin: '#e9b98f', accent: '#f0c54a',
  },
  {
    name: 'C · Schwer, tief',
    note: 'Runder Bauch, sehr tiefer Schwerpunkt, breiter Kopf, kurze dicke Beine.',
    hipY: 0.85, torsoH: 1.15, shHW: 0.66, hipHW: 0.62, depth: 0.5, bulge: 0.12,
    headH: 1.02, headW: 0.96, neck: 0.08,
    armL: 0.49, armW: 0.3, handR: 0.16, legW: 0.4, legX: 0.26,
    coat: '#5b5f7a', pants: '#4a3728', hair: '#8c7a5b', skin: '#dcae84', accent: '#c7553f',
  },
];

export type View = 'front' | 'side' | 'back' | 'walk' | 'point';
export const VIEWS: {id: View; label: string}[] = [
  {id: 'front', label: 'Front'},
  {id: 'side', label: 'Seite'},
  {id: 'back', label: 'Rücken'},
  {id: 'walk', label: 'Gehen (Seite)'},
  {id: 'point', label: 'Zeigen (Front)'},
];

const INK = '#1d1420';
const UNIT_PX = 104; // pixels per head height
const GROUND_Y = 430; // pixel y of the ground line inside a cell
const CELL_W = 300;
const CELL_H = 480;
const LABEL_H = 60;

const limb = (g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w1: number, w2: number, fill: string) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.hypot(dx, dy) || 1e-6;
  const nx = -dy / L;
  const ny = dx / L;
  g.beginPath();
  g.moveTo(x1 + (nx * w1) / 2, y1 + (ny * w1) / 2);
  g.lineTo(x2 + (nx * w2) / 2, y2 + (ny * w2) / 2);
  g.lineTo(x2 - (nx * w2) / 2, y2 - (ny * w2) / 2);
  g.lineTo(x1 - (nx * w1) / 2, y1 - (ny * w1) / 2);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(x1, y1, w1 / 2, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(x2, y2, w2 / 2, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.stroke();
};

// A chain of limbs (upper arm, forearm or thigh, calf). Angles are cumulative from the vertical.
// dir = +1 for a limb that reaches toward +x (side view forward, or the right side in the front view).
const chain = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  angles: number[],
  lens: number[],
  widths: number[],
  dir: number,
  fill: string,
) => {
  let px = x;
  let py = y;
  let a = 0;
  let prevW = widths[0];
  for (let i = 0; i < angles.length; i++) {
    a += angles[i];
    const nx = px + dir * Math.sin(a) * lens[i];
    const ny = py - Math.cos(a) * lens[i];
    const w2 = widths[i + 1] ?? widths[i];
    limb(g, px, py, nx, ny, prevW, w2, fill);
    px = nx;
    py = ny;
    prevW = w2;
  }
  return [px, py];
};

const torso = (g: CanvasRenderingContext2D, b: Body, side: boolean, fill: string) => {
  const hip = b.hipY;
  const sh = b.hipY + b.torsoH;
  const sw = side ? b.depth : b.shHW;
  const hw = side ? b.depth * 0.92 : b.hipHW;
  g.beginPath();
  g.moveTo(-hw, hip);
  g.bezierCurveTo(-hw - b.bulge, hip + b.torsoH * 0.4, -sw - b.bulge * 0.5, sh - 0.25, -sw, sh);
  g.lineTo(sw, sh);
  g.bezierCurveTo(sw + b.bulge * 0.5, sh - 0.25, hw + b.bulge, hip + b.torsoH * 0.4, hw, hip);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.stroke();
};

const head = (g: CanvasRenderingContext2D, b: Body, view: View) => {
  const c = b.hipY + b.torsoH + b.neck + b.headH / 2;
  const hw = b.headW / 2;
  const hh = b.headH / 2;
  const sideView = view === 'side' || view === 'walk';
  const back = view === 'back';
  // neck
  g.beginPath();
  g.rect(-0.16, b.hipY + b.torsoH - 0.05, 0.32, b.neck + 0.1);
  g.fillStyle = b.skin;
  g.fill();
  g.stroke();
  // head base
  const cx = sideView ? 0.04 : 0;
  g.beginPath();
  g.ellipse(cx, c, hw, hh, 0, 0, Math.PI * 2);
  g.fillStyle = b.skin;
  g.fill();
  g.stroke();
  // hair cap clipped to the head shape
  g.save();
  g.beginPath();
  g.ellipse(cx, c, hw, hh, 0, 0, Math.PI * 2);
  g.clip();
  g.beginPath();
  if (back) {
    g.rect(cx - hw - 0.1, c - hh - 0.1, hw * 2 + 0.2, hh * 2 + 0.2);
  } else if (sideView) {
    g.moveTo(cx - hw - 0.1, c + hh * 0.1);
    g.bezierCurveTo(cx - hw, c + hh + 0.2, cx + hw * 0.7, c + hh + 0.2, cx + hw * 0.7, c + hh * 0.35);
    g.lineTo(cx + hw * 0.3, c + hh * 0.05);
    g.bezierCurveTo(cx, c + hh * 0.5, cx - hw * 0.6, c + hh * 0.3, cx - hw - 0.1, c - hh * 0.2);
    g.closePath();
    g.rect(cx - hw - 0.2, c - hh - 0.2, hw * 0.5, hh * 2 + 0.4);
  } else {
    g.moveTo(-hw - 0.1, c + hh * 0.1);
    g.bezierCurveTo(-hw, c + hh + 0.2, hw, c + hh + 0.2, hw + 0.1, c + hh * 0.1);
    g.bezierCurveTo(hw * 0.6, c + hh * 0.45, -hw * 0.2, c + hh * 0.3, -hw - 0.1, c + hh * 0.1);
    g.closePath();
  }
  g.fillStyle = b.hair;
  g.fill();
  g.restore();
  g.beginPath();
  g.ellipse(cx, c, hw, hh, 0, 0, Math.PI * 2);
  g.stroke();
  // face details
  if (back) return;
  g.fillStyle = INK;
  if (sideView) {
    g.beginPath();
    g.moveTo(hw * 0.95 + cx, c + 0.02);
    g.lineTo(hw + 0.14 + cx, c - 0.05);
    g.lineTo(hw * 0.95 + cx, c - 0.14);
    g.closePath();
    g.fillStyle = b.skin;
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(0.22 + cx, c + 0.07, 0.045, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0.2 + cx, c - 0.28, 0.1, 1.2, 1.9);
    g.lineWidth = 0.04;
    g.stroke();
    g.lineWidth = 0.05;
  } else {
    g.beginPath();
    g.arc(-0.18, c + 0.02, 0.05, 0, Math.PI * 2);
    g.arc(0.18, c + 0.02, 0.05, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-0.3, c + 0.14);
    g.lineTo(-0.1, c + 0.17);
    g.moveTo(0.1, c + 0.17);
    g.lineTo(0.3, c + 0.14);
    g.lineWidth = 0.04;
    g.stroke();
    g.lineWidth = 0.05;
    g.beginPath();
    g.arc(0, c - 0.2, 0.12, Math.PI + 0.4, Math.PI * 2 - 0.4);
    g.lineWidth = 0.04;
    g.stroke();
    g.lineWidth = 0.05;
  }
};

const drawFigure = (g: CanvasRenderingContext2D, b: Body, view: View) => {
  const shY = b.hipY + b.torsoH;
  const sideView = view === 'side' || view === 'walk';
  const legLen = b.hipY - 0.15;
  const thigh = legLen * 0.52;
  const calf = legLen * 0.48;
  // shadow on the ground
  g.beginPath();
  g.ellipse(0, 0, 0.7, 0.07, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(20,16,24,0.25)';
  g.fill();

  g.lineWidth = 0.05;
  g.strokeStyle = INK;
  g.lineJoin = 'round';

  if (sideView) {
    // legs: a far leg behind, a near leg in front
    const walking = view === 'walk';
    const legs: [number, number][] = walking ? [[0.38, -0.12], [-0.34, 0.18]] : [[0.03, 0], [-0.02, 0]];
    legs.forEach(([t, k], i) => {
      const hx = 0;
      const hy = b.hipY;
      const kx = hx + Math.sin(t) * thigh;
      const ky = hy - Math.cos(t) * thigh;
      const ax = kx + Math.sin(t + k) * calf;
      const ay = ky - Math.cos(t + k) * calf;
      limb(g, hx, hy, kx, ky, b.legW, b.legW * 0.85, i === 0 ? b.pants : shade(b.pants));
      limb(g, kx, ky, ax, ay, b.legW * 0.85, b.legW * 0.7, i === 0 ? b.pants : shade(b.pants));
      g.beginPath();
      g.ellipse(ax + 0.1, 0.07, 0.2, 0.09, 0, 0, Math.PI * 2);
      g.fillStyle = '#2a2230';
      g.fill();
      g.stroke();
    });
    // far arm behind the torso
    const armAng: [number, number][] = walking ? [[-0.45, -0.3], [0.5, 0.2]] : [[0.1, 0.08], [0.1, 0.08]];
    chain(g, 0, shY - 0.12, [armAng[0][0], armAng[0][1]], [b.armL, b.armL], [b.armW, b.armW * 0.85, b.armW * 0.7], 1, shade(b.coat));
    torso(g, b, true, b.coat);
    chain(g, 0, shY - 0.12, [armAng[1][0], armAng[1][1]], [b.armL, b.armL], [b.armW, b.armW * 0.85, b.armW * 0.7], 1, b.coat);
    head(g, b, view);
    return;
  }

  // front, back and point views: two legs, two arms
  [-1, 1].forEach((s) => {
    const hx = s * b.legX;
    const hy = b.hipY;
    limb(g, hx, hy, hx, 0.17, b.legW, b.legW * 0.85, b.pants);
    g.beginPath();
    g.ellipse(hx + s * 0.03, 0.09, b.legW * 0.7, 0.1, 0, 0, Math.PI * 2);
    g.fillStyle = '#2a2230';
    g.fill();
    g.stroke();
  });
  torso(g, b, false, b.coat);
  // accent stripe on the coat, drawn on the front only
  if (view !== 'back') {
    g.beginPath();
    g.moveTo(-0.03, b.hipY + 0.05);
    g.lineTo(0.03, b.hipY + 0.05);
    g.lineTo(0.02, b.hipY + b.torsoH - 0.05);
    g.lineTo(-0.02, b.hipY + b.torsoH - 0.05);
    g.closePath();
    g.fillStyle = b.accent;
    g.fill();
    g.stroke();
  }
  // arms
  const armA = view === 'point' ? [0.85, 0.3] : [0.1, 0.1];
  const rightArm = view === 'point' ? armA : [0.1, 0.1];
  const leftArm = [0.1, 0.1];
  const ax = b.shHW * 0.92;
  const ay = shY - 0.12;
  chain(g, -ax, ay, leftArm, [b.armL, b.armL], [b.armW, b.armW * 0.85, b.armW * 0.7], -1, b.coat);
  chain(g, ax, ay, rightArm, [b.armL, b.armL], [b.armW, b.armW * 0.85, b.armW * 0.7], 1, b.coat);
  head(g, b, view);
};

// Darker tone for the far limbs.
const shade = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * 0.72);
  const g = Math.round(((n >> 8) & 255) * 0.72);
  const b = Math.round((n & 255) * 0.72);
  return `rgb(${r},${g},${b})`;
};

export const drawTurnaround = (ctx: CanvasRenderingContext2D) => {
  const width = VIEWS.length * CELL_W + 40;
  const height = BODIES.length * (CELL_H + LABEL_H) + 40;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#e9e6ee';
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'alphabetic';

  BODIES.forEach((b, row) => {
    const rowTop = 20 + row * (CELL_H + LABEL_H);
    // row title
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d1420';
    ctx.font = 'bold 24px Arial';
    ctx.fillText(b.name, 24, rowTop + 26);
    const titleW = ctx.measureText(b.name).width;
    ctx.font = '18px Arial';
    ctx.fillStyle = '#4a4252';
    ctx.fillText(`   ${b.note}`, 24 + titleW, rowTop + 26);

    VIEWS.forEach((v, col) => {
      const cx = 20 + col * CELL_W + CELL_W / 2;
      const gy = rowTop + LABEL_H + GROUND_Y;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#f7f5fa';
      ctx.fillRect(20 + col * CELL_W + 6, rowTop + LABEL_H, CELL_W - 12, CELL_H - 20);
      ctx.fillStyle = '#4a4252';
      ctx.font = '16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(v.label, cx, rowTop + LABEL_H - 10);
      ctx.textAlign = 'left';
      // figure: units to pixels, y flipped so that up is +y
      ctx.setTransform(UNIT_PX, 0, 0, -UNIT_PX, cx, gy);
      drawFigure(ctx, b, v.id);
    });
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
};

export const TURNAROUND_SIZE = {
  width: VIEWS.length * CELL_W + 40,
  height: BODIES.length * (CELL_H + LABEL_H) + 40,
};
