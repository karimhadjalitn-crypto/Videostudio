import {CanvasTexture, RepeatWrapping} from 'three';

// Procedural painted stone: warm base, seeded stones with dark seams.
export function stoneTexture(base: string, seed = 1, cols = 6, rows = 10): CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? cw / 2 : 0;
    for (let k = -1; k < cols + 1; k++) {
      const x = k * cw + off;
      const y = r * ch;
      const tone = 0.9 + rnd() * 0.18;
      g.fillStyle = `rgba(${Math.round(255 * tone)},${Math.round(240 * tone)},${Math.round(220 * tone)},0.10)`;
      g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      g.strokeStyle = 'rgba(40,25,15,0.55)';
      g.lineWidth = 4;
      g.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

// Painted sky: vertical gradient with soft clouds.
export function skyTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 1024);
  grd.addColorStop(0, '#f6c08a');
  grd.addColorStop(0.45, '#e58f7a');
  grd.addColorStop(0.8, '#7f6c95');
  grd.addColorStop(1, '#3f3d63');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 1024);
  const clouds: [number, number, number][] = [[120, 260, 90], [380, 330, 70], [260, 520, 110], [90, 700, 80]];
  for (const [x, y, r] of clouds) {
    g.fillStyle = 'rgba(255,220,190,0.35)';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(x + (i - 3) * r * 0.35, y + Math.sin(i) * r * 0.15, r * (0.5 + i * 0.05), 0, Math.PI * 2);
      g.fill();
    }
  }
  return new CanvasTexture(c);
}
