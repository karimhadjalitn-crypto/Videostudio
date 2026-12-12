import {CanvasTexture} from 'three';

// Parametric drawn face: continuous values for brows, lids, mouth, gaze. Drawn per pose, not per key.
export type FaceP = {brow: [number, number]; lid: [number, number]; mouth: number; open: number; gaze: [number, number]};

// Drawn 2D face for the white head. The face sits on a flat disc in front of the head sphere,
// the way the reference figures carry hand-drawn faces on rounded heads.
export type Expr = 'neutral' | 'smug' | 'laugh' | 'shock' | 'angry' | 'doubt' | 'sad';

const INK = '#140c12';
const cache = new Map<Expr, CanvasTexture>();

export const faceTex = (expr: Expr): CanvasTexture => {
  const hit = cache.get(expr);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineCap = 'round';
  g.lineWidth = 9;
  const L = {x: 92, y: 116};
  const R = {x: 164, y: 116};

  // eyes
  if (expr === 'laugh') {
    for (const e of [L, R]) {
      g.beginPath();
      g.arc(e.x, e.y + 6, 15, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    }
  } else if (expr === 'shock') {
    for (const e of [L, R]) {
      g.beginPath();
      g.arc(e.x, e.y, 17, 0, Math.PI * 2);
      g.lineWidth = 6;
      g.stroke();
      g.beginPath();
      g.arc(e.x, e.y + 2, 6, 0, Math.PI * 2);
      g.fill();
    }
  } else if (expr === 'smug' || expr === 'sad' || expr === 'doubt') {
    for (const e of [L, R]) {
      g.beginPath();
      g.arc(e.x, e.y + 4, 9, 0, Math.PI * 2);
      g.fill();
    }
    // heavy lids
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(L.x - 20, L.y - 4);
    g.lineTo(L.x + 16, L.y - (expr === 'sad' ? 4 : 10));
    g.moveTo(R.x - 16, R.y - (expr === 'sad' ? 4 : 10));
    g.lineTo(R.x + 20, R.y - 4);
    g.stroke();
  } else {
    for (const e of [L, R]) {
      g.beginPath();
      g.arc(e.x, e.y, 10, 0, Math.PI * 2);
      g.fill();
    }
  }

  // brows
  g.lineWidth = 9;
  if (expr === 'angry') {
    g.beginPath();
    g.moveTo(L.x - 24, L.y - 34);
    g.lineTo(L.x + 20, L.y - 20);
    g.moveTo(R.x + 24, R.y - 34);
    g.lineTo(R.x - 20, R.y - 20);
    g.stroke();
  } else if (expr === 'doubt') {
    g.beginPath();
    g.moveTo(L.x - 20, L.y - 26);
    g.lineTo(L.x + 18, L.y - 34);
    g.moveTo(R.x - 18, R.y - 40);
    g.lineTo(R.x + 20, R.y - 30);
    g.stroke();
  } else if (expr === 'shock') {
    g.beginPath();
    g.moveTo(L.x - 18, L.y - 40);
    g.lineTo(L.x + 18, L.y - 42);
    g.moveTo(R.x - 18, R.y - 42);
    g.lineTo(R.x + 18, R.y - 40);
    g.stroke();
  } else if (expr !== 'laugh') {
    g.beginPath();
    g.moveTo(L.x - 20, L.y - 30);
    g.lineTo(L.x + 16, L.y - 26);
    g.moveTo(R.x - 16, R.y - 26);
    g.lineTo(R.x + 20, R.y - 30);
    g.stroke();
  }

  // mouth
  g.lineWidth = 9;
  if (expr === 'laugh') {
    g.beginPath();
    g.moveTo(96, 166);
    g.quadraticCurveTo(128, 214, 160, 166);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(108, 168, 40, 8);
    g.fillStyle = INK;
  } else if (expr === 'shock') {
    g.beginPath();
    g.ellipse(128, 180, 12, 16, 0, 0, Math.PI * 2);
    g.fill();
  } else if (expr === 'smug') {
    g.beginPath();
    g.moveTo(104, 180);
    g.quadraticCurveTo(138, 192, 160, 166);
    g.stroke();
  } else if (expr === 'angry') {
    g.beginPath();
    g.moveTo(104, 182);
    g.lineTo(152, 182);
    g.stroke();
  } else if (expr === 'sad' || expr === 'doubt') {
    g.beginPath();
    g.moveTo(104, 186);
    g.quadraticCurveTo(128, 170, 152, 186);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(104, 176);
    g.quadraticCurveTo(128, 190, 152, 176);
    g.stroke();
  }

  const t = new CanvasTexture(c);
  cache.set(expr, t);
  return t;
};

export const drawFace = (p: FaceP): CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineCap = 'round';
  const eyes = [{x: 92, y: 118, i: 0}, {x: 164, y: 118, i: 1}];
  for (const e of eyes) {
    const lid = p.lid[e.i];
    const ry = Math.max(1.5, 10 * (1 - lid * 0.9));
    g.beginPath();
    g.ellipse(e.x + p.gaze[0] * 4, e.y + p.gaze[1] * 3, 10, ry, 0, 0, Math.PI * 2);
    g.fill();
    // heavy lid line, sinks as the lid closes
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(e.x - 17, e.y - 12 + lid * 17);
    g.lineTo(e.x + 17, e.y - 12 + lid * 17);
    g.stroke();
  }
  // brows (both share lift and slant): lift raises both ends, slant pulls the inner end down
  for (const e of eyes) {
    const lift = p.brow[0];
    const slant = p.brow[1];
    const inner = e.i === 0 ? e.x + 20 : e.x - 20;
    const outer = e.i === 0 ? e.x - 20 : e.x + 20;
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(outer, 78 - lift * 6 - slant * 4);
    g.lineTo(inner, 84 - lift * 6 + slant * 10);
    g.stroke();
  }
  // mouth: corners follow mouth value, open mouth is a filled shape
  const corner = 178 - p.mouth * 10;
  const ctrl = corner + 24 * p.mouth;
  g.lineWidth = 8;
  if (p.open > 0.05) {
    g.beginPath();
    g.moveTo(96, corner);
    g.quadraticCurveTo(128, ctrl, 160, corner);
    g.quadraticCurveTo(128, ctrl + p.open * 60, 96, corner);
    g.closePath();
    g.fill();
    if (p.open > 0.5) {
      g.fillStyle = '#ffffff';
      g.fillRect(110, corner + 4, 36, 6);
      g.fillStyle = INK;
    }
  } else {
    g.beginPath();
    g.moveTo(96, corner);
    g.quadraticCurveTo(128, ctrl, 160, corner);
    g.stroke();
  }
  return new CanvasTexture(c);
};
