// Own 2D puppet rig (Phase 2). The figure is drawn from a pose every frame, so
// brows, lids, mouth, arms, legs and head tilt are separate parameters.
// Canvas coordinates: 300 x 500, head centre (150, 128), neck (150, 190).

export type Design = {
  name: string;
  coat: string;
  pants: string;
  hair: string;
  hairStyle: 'short' | 'bun' | 'long' | 'bald';
  hat?: 'cap' | 'beanie';
  glasses?: boolean;
  mustache?: boolean;
  scarf?: string;
  bag?: boolean;
  notebook?: boolean;
};

export type Expr = 'neutral' | 'joy' | 'sad' | 'angry' | 'surprised' | 'worried' | 'smug' | 'bored';

export type Pose = {
  bob: number; // body height offset in px (negative = up)
  tilt: number; // head tilt, radians
  headDx: number; // head shift in px (head shake)
  armL: [number, number]; // [upper arm angle, forearm extra angle], radians from straight down
  armR: [number, number];
  legL: number; // hip angle, radians
  legR: number;
  brow: number; // brow raise: -1 down .. 1 up
  inner: number; // inner brow: +1 up (worried) .. -1 down (angry)
  lid: number; // 0 open .. 1 closed
  mouth: 'smile' | 'grin' | 'frown' | 'open' | 'flat' | 'smirk' | 'wave';
};

export const EXPR: Record<Expr, Pose> = {
  neutral: {bob: 0, tilt: 0, headDx: 0, armL: [0.25, 0], armR: [-0.25, 0], legL: 0.08, legR: -0.08, brow: 0, inner: 0, lid: 0, mouth: 'smile'},
  joy: {bob: 0, tilt: 0.05, headDx: 0, armL: [0.3, 0], armR: [-0.3, 0], legL: 0.08, legR: -0.08, brow: 0.5, inner: 0.2, lid: 0, mouth: 'grin'},
  sad: {bob: 4, tilt: -0.08, headDx: 0, armL: [0.15, 0], armR: [-0.15, 0], legL: 0.04, legR: -0.04, brow: 0, inner: 1, lid: 0.25, mouth: 'frown'},
  angry: {bob: 0, tilt: 0, headDx: 0, armL: [0.5, 0.3], armR: [-0.5, -0.3], legL: 0.15, legR: -0.15, brow: -0.2, inner: -1, lid: 0, mouth: 'flat'},
  surprised: {bob: -4, tilt: 0, headDx: 0, armL: [0.8, 0.2], armR: [-0.8, -0.2], legL: 0.1, legR: -0.1, brow: 1, inner: 0.3, lid: 0, mouth: 'open'},
  worried: {bob: 0, tilt: -0.04, headDx: 0, armL: [0.2, 0.2], armR: [-0.2, -0.2], legL: 0.08, legR: -0.08, brow: 0.2, inner: 1, lid: 0, mouth: 'wave'},
  smug: {bob: 0, tilt: 0.1, headDx: 0, armL: [0.3, 0], armR: [-0.3, 0], legL: 0.06, legR: -0.06, brow: 0.3, inner: 0, lid: 0.45, mouth: 'smirk'},
  bored: {bob: 3, tilt: 0.04, headDx: 0, armL: [0.2, 0], armR: [-0.2, 0], legL: 0.05, legR: -0.05, brow: -0.1, inner: 0, lid: 0.5, mouth: 'flat'},
};

// Eight basic animations. Each returns offsets for a base pose at time t (seconds).
export type Anim = 'idle' | 'walk' | 'nod' | 'shake' | 'point' | 'laugh' | 'startle' | 'think';
export const ANIMS: Anim[] = ['idle', 'walk', 'nod', 'shake', 'point', 'laugh', 'startle', 'think'];

export const animate = (name: Anim, base: Pose, t: number): Pose => {
  const p: Pose = {...base, armL: [...base.armL] as [number, number], armR: [...base.armR] as [number, number]};
  switch (name) {
    case 'idle':
      p.bob += Math.sin(t * 2) * 3;
      p.lid = Math.max(p.lid, (t * 0.4) % 1 > 0.94 ? 1 : 0); // blink
      break;
    case 'walk': {
      const s = Math.sin(t * 6);
      p.legL = 0.5 * s;
      p.legR = -0.5 * s;
      p.armL = [-0.4 * s, 0];
      p.armR = [0.4 * s, 0];
      p.bob += Math.abs(Math.sin(t * 6)) * -5;
      break;
    }
    case 'nod':
      p.tilt = Math.sin(t * 4) * 0.25;
      break;
    case 'shake':
      p.headDx = Math.sin(t * 9) * 10;
      break;
    case 'point':
      p.armR = [0.9, 0]; // kept short enough to stay inside the 300 px canvas
      break;
    case 'laugh':
      p.bob += Math.abs(Math.sin(t * 10)) * -6;
      p.mouth = 'grin';
      p.lid = 0.1;
      break;
    case 'startle':
      p.bob += t < 0.3 ? -14 * t : -4;
      p.mouth = 'open';
      p.brow = 1;
      break;
    case 'think':
      p.armR = [1.9, -1.5];
      p.tilt = 0.15;
      p.mouth = 'flat';
      break;
  }
  return p;
};

const INK = '#1a1020';
const SKIN = '#ece7f4';
const CX = 150;
const CY = 128;

export const DESIGNS: Design[] = [
  {name: 'Lehrer', coat: '#3f6b4a', pants: '#2c3440', hair: '#5a3a22', hairStyle: 'short', glasses: true, bag: true},
  {name: 'Wärter', coat: '#1f2f5a', pants: '#171f36', hair: '#202020', hairStyle: 'bald', hat: 'cap'},
  {name: 'Schülerin', coat: '#c8642d', pants: '#3a3a44', hair: '#1c1412', hairStyle: 'long', scarf: '#e8c040'},
  {name: 'Professor', coat: '#7a5a34', pants: '#4a3c2c', hair: '#9a9a9a', hairStyle: 'bald', glasses: true, mustache: true},
  {name: 'Psychologin', coat: '#2d6d6a', pants: '#24302f', hair: '#8a8a8a', hairStyle: 'bun', notebook: true},
  {name: 'Passant', coat: '#6b2c91', pants: '#2a2a2a', hair: '#3a2a20', hairStyle: 'short', hat: 'beanie', scarf: '#a82424', bag: true},
];

const limb = (ctx: CanvasRenderingContext2D, x0: number, y0: number, a: number, len: number, side: number) => {
  const x = x0 + side * Math.sin(a) * len;
  const y = y0 + Math.cos(a) * len;
  ctx.moveTo(x0, y0);
  ctx.lineTo(x, y);
  return [x, y] as const;
};

export function drawRig(ctx: CanvasRenderingContext2D, d: Design, p: Pose) {
  ctx.clearRect(0, 0, 300, 500);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.save();
  ctx.translate(0, p.bob);

  // legs
  ctx.lineWidth = 9;
  ctx.beginPath();
  const hipL = [CX - 22, 300] as const;
  const hipR = [CX + 22, 300] as const;
  const kneeL = limb(ctx, hipL[0], hipL[1], p.legL, 92, -1);
  const kneeR = limb(ctx, hipR[0], hipR[1], p.legR, 92, 1);
  ctx.stroke();
  // shoes
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(kneeL[0] - 6, kneeL[1] + 12, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(kneeR[0] + 6, kneeR[1] + 12, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.pants;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(hipL[0] - 8, 296); ctx.lineTo(kneeL[0] - 6, kneeL[1]); ctx.lineTo(kneeL[0] + 6, kneeL[1]); ctx.lineTo(hipL[0] + 8, 296); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipR[0] - 8, 296); ctx.lineTo(kneeR[0] - 6, kneeR[1]); ctx.lineTo(kneeR[0] + 6, kneeR[1]); ctx.lineTo(hipR[0] + 8, 296); ctx.closePath(); ctx.fill(); ctx.stroke();

  // bag (behind the body on the right side)
  if (d.bag) {
    ctx.fillStyle = '#6a4a2e';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(CX + 40, 240, 44, 52, 6); ctx.fill(); ctx.stroke();
  }

  // torso (coat)
  ctx.fillStyle = d.coat;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(CX - 42, 204);
  ctx.quadraticCurveTo(CX - 46, 262, CX - 36, 306);
  ctx.lineTo(CX + 36, 306);
  ctx.quadraticCurveTo(CX + 46, 262, CX + 42, 204);
  ctx.quadraticCurveTo(CX, 190, CX - 42, 204);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // arms (sleeves)
  ctx.lineWidth = 12;
  ctx.strokeStyle = d.coat;
  ctx.beginPath();
  const elbowL = limb(ctx, CX - 40, 214, p.armL[0], 66, -1);
  const handL = limb(ctx, elbowL[0], elbowL[1], p.armL[0] + p.armL[1], 62, -1);
  ctx.stroke();
  ctx.beginPath();
  const elbowR = limb(ctx, CX + 40, 214, p.armR[0], 66, 1);
  const handR = limb(ctx, elbowR[0], elbowR[1], p.armR[0] + p.armR[1], 62, 1);
  ctx.stroke();
  ctx.strokeStyle = INK;
  // hands: ink dots
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(handL[0], handL[1], 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(handR[0], handR[1], 7, 0, Math.PI * 2); ctx.fill();

  // notebook in the left hand
  if (d.notebook) {
    ctx.fillStyle = '#f2ead8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.rect(handL[0] - 14, handL[1] - 22, 26, 30); ctx.fill(); ctx.stroke();
  }

  // scarf
  if (d.scarf) {
    ctx.fillStyle = d.scarf;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(CX - 34, 196, 68, 16, 8); ctx.fill(); ctx.stroke();
  }

  // head: tilt around the neck, shift for head shake
  ctx.save();
  ctx.translate(CX + p.headDx, 190);
  ctx.rotate(p.tilt);
  ctx.translate(-CX, -190);
  const hr = 62;
  // back hair (long / bun)
  if (d.hairStyle === 'long') {
    ctx.fillStyle = d.hair;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(CX, CY + 40, hr + 14, hr + 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (d.hairStyle === 'bun') {
    ctx.fillStyle = d.hair;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(CX, CY - hr - 14, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // head
  ctx.fillStyle = SKIN;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(CX, CY, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // hair on top
  if (d.hairStyle === 'short' || d.hairStyle === 'long') {
    ctx.fillStyle = d.hair;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(CX - hr - 2, CY + 2);
    ctx.quadraticCurveTo(CX - hr, CY - hr - 16, CX, CY - hr - 6);
    ctx.quadraticCurveTo(CX + hr, CY - hr - 16, CX + hr + 2, CY + 2);
    ctx.quadraticCurveTo(CX + 20, CY - 22, CX - 10, CY - 26);
    ctx.quadraticCurveTo(CX - 30, CY - 18, CX - hr - 2, CY + 2);
    ctx.fill();
    ctx.stroke();
  }
  // cap or beanie
  if (d.hat === 'cap') {
    ctx.fillStyle = d.coat;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(CX, CY - 12, hr + 2, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(CX - 36, CY - 26, 90, 10, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8c040';
    ctx.beginPath(); ctx.arc(CX + 10, CY - 46, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (d.hat === 'beanie') {
    ctx.fillStyle = d.coat;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(CX, CY - 8, hr + 3, Math.PI * 1.0, Math.PI * 2.0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // face
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(CX - 22, CY - 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(CX + 22, CY - 2, 6, 0, Math.PI * 2); ctx.fill();
  // lids (skin coloured, close the eye from the top)
  if (p.lid > 0) {
    ctx.fillStyle = SKIN;
    ctx.lineWidth = 3;
    for (const sx of [-22, 22]) {
      const ex = CX + sx;
      ctx.beginPath();
      ctx.rect(ex - 8, CY - 10, 16, 8 + p.lid * 8);
      ctx.fill();
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const sx of [-22, 22]) {
      const ex = CX + sx;
      ctx.moveTo(ex - 8, CY - 2 + p.lid * 6);
      ctx.lineTo(ex + 8, CY - 2 + p.lid * 6);
    }
    ctx.stroke();
  }
  // brows
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    const outerX = CX + s * 32;
    const innerX = CX + s * 12;
    const base = CY - 16 - p.brow * 6;
    ctx.moveTo(outerX, base);
    ctx.lineTo(innerX, base - p.inner * 6 + (p.inner < 0 ? 0 : 0));
  }
  ctx.stroke();
  // mouth
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  switch (p.mouth) {
    case 'smile':
      ctx.beginPath(); ctx.arc(CX, CY + 26, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      break;
    case 'grin':
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.moveTo(CX - 18, CY + 20); ctx.quadraticCurveTo(CX, CY + 50, CX + 18, CY + 20); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'frown':
      ctx.beginPath(); ctx.arc(CX, CY + 40, 10, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
      break;
    case 'open':
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(CX, CY + 30, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'flat':
      ctx.beginPath(); ctx.moveTo(CX - 10, CY + 30); ctx.lineTo(CX + 10, CY + 30); ctx.stroke();
      break;
    case 'smirk':
      ctx.beginPath(); ctx.moveTo(CX - 10, CY + 30); ctx.quadraticCurveTo(CX + 4, CY + 34, CX + 14, CY + 24); ctx.stroke();
      break;
    case 'wave':
      ctx.beginPath(); ctx.moveTo(CX - 12, CY + 32); ctx.lineTo(CX - 6, CY + 27); ctx.lineTo(CX, CY + 32); ctx.lineTo(CX + 6, CY + 27); ctx.lineTo(CX + 12, CY + 32); ctx.stroke();
      break;
  }
  // glasses
  if (d.glasses) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CX - 22, CY - 2, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(CX + 22, CY - 2, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX - 9, CY - 2); ctx.lineTo(CX + 9, CY - 2); ctx.stroke();
  }
  // mustache
  if (d.mustache) {
    ctx.fillStyle = d.hair;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(CX - 20, CY + 18); ctx.quadraticCurveTo(CX, CY + 12, CX + 20, CY + 18); ctx.quadraticCurveTo(CX, CY + 22, CX - 20, CY + 18); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}
