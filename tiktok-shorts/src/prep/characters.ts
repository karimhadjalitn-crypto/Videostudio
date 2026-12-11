// 2D bean-head characters drawn on a canvas. Each figure is a 300x500 texture.
// Look: round bean head, dark ink outline, stick limbs, ink-dot hands.

export type FigureOpts = {
  robe: string;
  skin?: string;
  hair: string;
  hairStyle?: 'short' | 'bald' | 'long';
  beard?: string;
  crown?: boolean;
  armor?: string;
  age?: 'young' | 'adult';
  expr?: 'neutral' | 'grin';
};

const INK = '#1a1020';

export function drawFigure(ctx: CanvasRenderingContext2D, o: FigureOpts) {
  const skin = o.skin ?? '#ece7f4';
  const headR = o.age === 'young' ? 58 : 64;
  const cx = 150;
  const cy = 128;

  ctx.clearRect(0, 0, 300, 500);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;

  // legs (stick)
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(138, 320); ctx.lineTo(122, 468);
  ctx.moveTo(162, 320); ctx.lineTo(178, 468);
  ctx.stroke();
  // sandals
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(116, 472, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(184, 472, 14, 6, 0, 0, Math.PI * 2); ctx.fill();

  // arms (stick) with ink-dot hands
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(116, 208); ctx.lineTo(84, 292);
  ctx.moveTo(184, 208); ctx.lineTo(218, 280);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(82, 296, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(220, 284, 7, 0, Math.PI * 2); ctx.fill();

  // armour or robe (trapezoid tunic)
  ctx.fillStyle = o.armor ?? o.robe;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(112, 196);
  ctx.quadraticCurveTo(150, 186, 188, 196);
  ctx.lineTo(206, 330);
  ctx.quadraticCurveTo(150, 344, 94, 330);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // neck
  ctx.fillStyle = skin;
  ctx.fillRect(138, 178, 24, 22);

  // bean head: wider crown, narrower chin
  ctx.fillStyle = skin;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx, cy - headR - 8);
  ctx.bezierCurveTo(cx + headR * 1.1, cy - headR - 6, cx + headR * 1.05, cy + headR * 0.4, cx + headR * 0.55, cy + headR * 0.95);
  ctx.quadraticCurveTo(cx, cy + headR * 1.12, cx - headR * 0.55, cy + headR * 0.95);
  ctx.bezierCurveTo(cx - headR * 1.05, cy + headR * 0.4, cx - headR * 1.1, cy - headR - 6, cx, cy - headR - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // hair
  ctx.fillStyle = o.hair;
  if (o.hairStyle !== 'bald') {
    ctx.beginPath();
    ctx.moveTo(cx - headR * 1.02, cy - 4);
    ctx.bezierCurveTo(cx - headR * 1.1, cy - headR - 22, cx + headR * 1.1, cy - headR - 22, cx + headR * 1.02, cy - 4);
    ctx.quadraticCurveTo(cx + headR * 0.6, cy - headR * 0.45, cx, cy - headR * 0.55);
    ctx.quadraticCurveTo(cx - headR * 0.6, cy - headR * 0.45, cx - headR * 1.02, cy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // crown (gold)
  if (o.crown) {
    ctx.fillStyle = '#e8b04a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy - headR + 8);
    ctx.lineTo(cx - 36, cy - headR - 22);
    ctx.lineTo(cx - 16, cy - headR - 6);
    ctx.lineTo(cx, cy - headR - 30);
    ctx.lineTo(cx + 16, cy - headR - 6);
    ctx.lineTo(cx + 36, cy - headR - 22);
    ctx.lineTo(cx + 34, cy - headR + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // beard
  if (o.beard) {
    ctx.fillStyle = o.beard;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 36, cy + 22);
    ctx.quadraticCurveTo(cx, cy + headR * 1.35, cx + 36, cy + 22);
    ctx.quadraticCurveTo(cx, cy + 40, cx - 36, cy + 22);
    ctx.fill();
    ctx.stroke();
  }

  // face: eyes, brows, mouth. expr picks a pose; default 'neutral' is the original face.
  const expr = o.expr ?? 'neutral';
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(cx - 22, cy - 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 22, cy - 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (expr === 'grin') {
    // raised brows
    ctx.moveTo(cx - 32, cy - 19); ctx.lineTo(cx - 12, cy - 16);
    ctx.moveTo(cx + 32, cy - 19); ctx.lineTo(cx + 12, cy - 16);
  } else {
    ctx.moveTo(cx - 32, cy - 16); ctx.lineTo(cx - 12, cy - 12);
    ctx.moveTo(cx + 32, cy - 16); ctx.lineTo(cx + 12, cy - 12);
  }
  ctx.stroke();
  if (expr === 'grin') {
    // open grin: filled half-moon
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 20);
    ctx.quadraticCurveTo(cx, cy + 50, cx + 18, cy + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy + 26, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

export function makeFigureCanvas(o: FigureOpts): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 300;
  c.height = 500;
  drawFigure(c.getContext('2d')!, o);
  return c;
}
