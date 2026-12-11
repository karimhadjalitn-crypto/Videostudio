import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {sample, ik2, BODY, Pose, V2} from '../rig2/pose';
import {drawPose, drawShadow, COL} from '../rig2/draw';
import WORDS from './words.json';

// The Asch conformity video (1951). Voiceover from ElevenLabs (Valerius), 66.7 s, starts at 0.3 s.
// 1080x1920, 30 fps. Units: 1 head height (HH). World y up, ground at y = 0.
// Each frame is drawn on a canvas; the camera is a keyed transform. Subtitles are word by word.

export const FPS = 30;
export const ASCH_FRAMES = 2025; // 67.5 s
const W = 1080;
const H = 1920;
const OFFSET = 0.3; // seconds before the voice starts
const WALK_V = 0.89; // HH per second, matches the rig2 stride and cycle

// ---------- helpers ----------
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sm = (u: number) => {
  const q = clamp(u, 0, 1);
  return q * q * q * (q * (q * 6 - 15) + 10);
};
// keys: [t, ...values], smootherstep between keys, held outside the range.
const keysAt = (keys: number[][], t: number): number[] => {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t <= b[0]) {
      const u = sm((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u);
    }
  }
  return keys[keys.length - 1].slice(1);
};
// 0..1 envelope: up between t0 and t1, 0.25 s fades.
const env01 = (t: number, t0: number, t1: number) => clamp(Math.min((t - t0) / 0.25, (t1 - t) / 0.25), 0, 1);
const dark = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
};

// ---------- segments and camera ----------
type Env = 'room' | 'building' | 'corridor' | 'card' | 'street';
type Seg = {id: string; env: Env; from: number; to: number; cam: number[][]};
// cam keys: [voice time, cx, cy, pixels per HH]
const SEGS: Seg[] = [
  {id: 'room1', env: 'room', from: 0, to: 16.6, cam: [[0, 5.4, 2.4, 105], [16.6, 7.6, 3.0, 128]]},
  {id: 'building', env: 'building', from: 16.6, to: 21.2, cam: [[16.6, 5.0, 2.0, 80], [21.2, 5.0, 5.6, 92]]},
  {id: 'corridor1', env: 'corridor', from: 21.2, to: 27.5, cam: [[21.2, 2.6, 2.6, 105], [27.5, 7.4, 2.6, 110]]},
  {id: 'room2', env: 'room', from: 27.5, to: 38.0, cam: [[27.5, 6.2, 2.5, 118], [38.0, 7.0, 2.6, 132]]},
  {id: 'card1', env: 'card', from: 38.0, to: 44.4, cam: [[38.0, 9.6, 3.0, 175], [44.4, 9.6, 3.2, 195]]},
  {id: 'room3', env: 'room', from: 44.4, to: 59.7, cam: [[44.4, 6.8, 2.6, 125], [52.0, 6.2, 2.7, 136], [59.7, 6.6, 2.8, 146]]},
  {id: 'card2', env: 'card', from: 59.7, to: 63.7, cam: [[59.7, 9.2, 3.2, 150], [63.7, 9.4, 3.4, 170]]},
  {id: 'street', env: 'street', from: 63.7, to: 67.5, cam: [[63.7, 2.6, 2.2, 110], [67.5, 4.6, 2.4, 120]]},
];

const segAt = (t: number) => {
  let s = SEGS[0];
  for (const x of SEGS) if (t >= x.from) s = x;
  return s;
};

// ---------- figures ----------
type Pal = {coat: string; dark: string; pants: string};
type Fig = {
  x: number;
  mode: 'sit' | 'stand' | 'walk';
  pal: Pal;
  raise?: number; // 0 hanging .. 1 hand up
  chin?: number; // 0 .. 1 hand at the chin
  point?: V2; // world point the arm points at (overrides raise)
  gaze?: V2; // world point the eyes and head turn to
  brow?: number;
  browTilt?: number;
  walkT?: number; // time into the walk cycle
};

const PAL: Pal[] = [
  {coat: '#7a3b2e', dark: '#5a2a20', pants: '#2c3e5a'},
  {coat: '#3f5a6e', dark: '#2e4352', pants: '#3a3340'},
  {coat: '#8a6d2f', dark: '#66501f', pants: '#2a2f3a'},
  {coat: '#5e3a5a', dark: '#452a42', pants: '#262a3a'},
  {coat: '#2f5c4a', dark: '#223f33', pants: '#3a3026'},
  {coat: '#7a4a2a', dark: '#5a3520', pants: '#2e3440'},
  {coat: '#4a4f7a', dark: '#363a5a', pants: '#2b2b33'},
];
const REAL_PAL: Pal = {coat: '#b06a3a', dark: '#7f4a26', pants: '#3b3a2e'};

const shoulderOf = (p: Pose): V2 => {
  const d = {x: Math.sin(p.lean), y: Math.cos(p.lean)};
  const n = {x: Math.cos(p.lean), y: -Math.sin(p.lean)};
  return {x: p.pelvis.x + d.x * BODY.torsoH + n.x * 0.07, y: p.pelvis.y + d.y * BODY.torsoH + n.y * 0.07};
};

// Upper arm and forearm angles that put the hand toward a target (local coordinates).
const armTo = (sh: V2, target: V2): [number, number] => {
  const dx = target.x - sh.x;
  const dy = target.y - sh.y;
  const len = Math.hypot(dx, dy) || 1e-6;
  const dist = clamp(len, 0.05, BODY.armUp + BODY.armFore - 0.02);
  const reach = {x: sh.x + (dx / len) * dist, y: sh.y + (dy / len) * dist};
  const elbow = ik2(sh, reach, BODY.armUp, BODY.armFore);
  const up = Math.atan2(elbow.x - sh.x, -(elbow.y - sh.y));
  const fore = Math.atan2(target.x - elbow.x, -(target.y - elbow.y));
  return [up, fore];
};

const HANG: [number, number] = [0.1, 0.2];

const buildPose = (f: Fig, t: number): Pose => {
  const base = sample(f.mode === 'walk' ? 'walk' : 'talk', f.mode === 'walk' ? f.walkT ?? t : t);
  const p: Pose = {...base};
  if (f.mode === 'sit') {
    p.pelvis = {x: 0, y: 0.75};
    p.lean = 0.07;
    p.nearHip = {...p.pelvis};
    p.farHip = {x: 0.05, y: 0.74};
    p.nearAnkle = {x: 0.55, y: 0.12};
    p.farAnkle = {x: 0.62, y: 0.12};
  } else if (f.mode === 'stand') {
    p.pelvis = {x: 0, y: 1.15 + 0.012 * Math.sin(t * 2.1 + f.x)};
    p.lean = 0.03;
    p.nearHip = {...p.pelvis};
    p.farHip = {x: 0.02, y: p.pelvis.y};
    p.nearAnkle = {x: 0.05, y: 0.1};
    p.farAnkle = {x: -0.12, y: 0.1};
  }
  if (f.mode !== 'walk') {
    p.nearKnee = ik2(p.nearHip, p.nearAnkle, BODY.thigh, BODY.calf);
    p.farKnee = ik2(p.farHip, p.farAnkle, BODY.thigh, BODY.calf);
  }
  // arms: blend hanging -> raised, then -> chin
  if (f.mode !== 'walk' || f.raise !== undefined || f.chin !== undefined || f.point) {
    const sh = shoulderOf(p);
    let arm: [number, number] = HANG;
    if (f.point) arm = armTo(sh, {x: f.point.x - f.x, y: f.point.y});
    else {
      const up = armTo(sh, {x: sh.x + 0.25, y: sh.y + 1.0});
      const r = f.raise ?? 0;
      arm = [HANG[0] + (up[0] - HANG[0]) * r, HANG[1] + (up[1] - HANG[1]) * r];
    }
    const c = f.chin ?? 0;
    if (c > 0) {
      const ch = armTo(sh, {x: sh.x + 0.32, y: sh.y - 0.42});
      arm = [arm[0] + (ch[0] - arm[0]) * c, arm[1] + (ch[1] - arm[1]) * c];
    }
    p.nearUp = arm[0];
    p.nearFore = arm[1];
    p.farUp = arm[0] * 0.7 - 0.05;
    p.farFore = arm[1] * 0.8 + 0.1;
  }
  // gaze: the head turns toward the point; eyes lead it a little
  if (f.gaze) {
    const hx = p.pelvis.x + Math.sin(p.lean) * 1.3;
    const hy = p.pelvis.y + Math.cos(p.lean) * 1.3 + 0.75;
    const ang = Math.atan2(f.gaze.y - hy, f.gaze.x - f.x - hx);
    p.headPitch = clamp(ang, -0.45, 0.45);
    p.eye = {x: Math.cos(ang) * 0.05, y: Math.sin(ang) * 0.05};
  } else {
    p.headPitch = 0;
    p.eye = {x: 0.03, y: 0};
  }
  p.brow = f.brow ?? 0;
  p.browTilt = f.browTilt ?? 0;
  p.smile = 0;
  p.mouth = 0;
  return p;
};

const drawFig = (g: CanvasRenderingContext2D, f: Fig, t: number) => {
  const p = buildPose(f, t);
  const keep = {coat: COL.coat, coatDark: COL.coatDark, coatFar: COL.coatFar, pants: COL.pants};
  g.save();
  g.translate(f.x, 0);
  if (f.mode !== 'sit') drawShadow(g);
  COL.coat = f.pal.coat;
  COL.coatDark = f.pal.dark;
  COL.coatFar = dark(f.pal.coat, 0.72);
  COL.pants = f.pal.pants;
  drawPose(g, p);
  Object.assign(COL, keep);
  g.restore();
};

const drawChair = (g: CanvasRenderingContext2D, x: number) => {
  g.fillStyle = '#4a2f1d';
  g.fillRect(x - 0.62, 0.7, 0.1, 1.55);
  g.fillRect(x - 0.62, 1.95, 0.5, 0.12);
  g.fillStyle = '#6b4530';
  g.fillRect(x - 0.52, 0.6, 1.1, 0.12);
  g.fillStyle = '#3b2518';
  g.fillRect(x - 0.45, 0, 0.07, 0.6);
  g.fillRect(x + 0.48, 0, 0.07, 0.6);
};

// ---------- drawing helpers ----------
const rect = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, fill: string | CanvasGradient) => {
  g.fillStyle = fill;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
};
// colour strings carry an "A" where the alpha goes
const glow = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) => {
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, color.replace('A', String(clamp(a, 0, 1))));
  grd.addColorStop(1, color.replace('A', '0'));
  g.fillStyle = grd;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};
const LIGHT_WARM = 'rgba(255,190,110,A)';
const LIGHT_DAY = 'rgba(255,236,190,A)';
const LIGHT_STREET = 'rgba(255,205,120,A)';

const beam = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a: number) => {
  const grd = g.createLinearGradient(x0, y0, x1, y1);
  grd.addColorStop(0, `rgba(255,240,200,${a})`);
  grd.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x0 - 0.9, y0);
  g.lineTo(x0 + 0.9, y0);
  g.lineTo(x1 + 1.8, y1);
  g.lineTo(x1 - 1.8, y1);
  g.closePath();
  g.fill();
};

const dust = (g: CanvasRenderingContext2D, t: number, x0: number, x1: number, y0: number, y1: number, n: number) => {
  for (let i = 0; i < n; i++) {
    const s = Math.sin(i * 12.9898) * 43758.5453;
    const r = s - Math.floor(s);
    const s2 = Math.sin(i * 78.233) * 43758.5453;
    const r2 = s2 - Math.floor(s2);
    const x = x0 + ((r + t * 0.02 * (0.5 + r2)) % 1) * (x1 - x0);
    const y = y0 + ((r2 + t * 0.03) % 1) * (y1 - y0);
    g.fillStyle = `rgba(255,246,220,${0.25 + 0.25 * Math.sin(t * 1.3 + i)})`;
    g.beginPath();
    g.arc(x, y, 0.025 + 0.02 * r, 0, Math.PI * 2);
    g.fill();
  }
};

const floorBand = (g: CanvasRenderingContext2D, x0: number, x1: number, col: string, plank: string) => {
  rect(g, x0, -1.4, x1, 0, col);
  g.strokeStyle = plank;
  g.lineWidth = 0.025;
  for (let x = Math.floor(x0); x < x1; x += 0.9) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x - 0.5, -1.4);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(x0, 0);
  g.lineTo(x1, 0);
  g.lineWidth = 0.05;
  g.strokeStyle = '#2b1c12';
  g.stroke();
};

// ---------- the Asch card ----------
const CARD = {x0: 9.3, x1: 11.9, y0: 1.9, y1: 4.7};
const ROWS = {
  std: {y: 4.3, len: 1.1, label: ''},
  A: {y: 3.6, len: 1.1, label: 'A'},
  B: {y: 3.0, len: 1.6, label: 'B'},
  C: {y: 2.4, len: 0.7, label: 'C'},
};
const drawCard = (g: CanvasRenderingContext2D, hl: 'A' | 'B' | null, pulse: number) => {
  g.strokeStyle = '#3b2a1c';
  g.lineWidth = 0.08;
  g.beginPath();
  g.moveTo(CARD.x0 + 0.3, CARD.y0);
  g.lineTo(CARD.x0 - 0.2, 0);
  g.moveTo(CARD.x1 - 0.3, CARD.y0);
  g.lineTo(CARD.x1 + 0.2, 0);
  g.stroke();
  rect(g, CARD.x0, CARD.y0, CARD.x1, CARD.y1, '#f4eee2');
  g.strokeStyle = '#6a5240';
  g.lineWidth = 0.05;
  g.strokeRect(CARD.x0, CARD.y0, CARD.x1 - CARD.x0, CARD.y1 - CARD.y0);
  g.fillStyle = '#c0392b';
  g.beginPath();
  g.arc(CARD.x0 + 0.12, CARD.y1 - 0.12, 0.045, 0, Math.PI * 2);
  g.arc(CARD.x1 - 0.12, CARD.y1 - 0.12, 0.045, 0, Math.PI * 2);
  g.fill();
  if (hl) {
    const row = ROWS[hl];
    glow(g, 9.75 + row.len / 2, row.y, 1.2, hl === 'A' ? 'rgba(255,210,58,A)' : 'rgba(240,120,60,A)', 0.4 + 0.25 * pulse);
  }
  for (const k of Object.values(ROWS)) {
    rect(g, 9.75, k.y - 0.045, 9.75 + k.len, k.y + 0.045, '#1d1420');
    if (k.label) {
      g.save();
      g.translate(9.42, k.y - 0.08);
      g.scale(1, -1);
      g.fillStyle = '#1d1420';
      g.font = '0.24px Arial';
      g.fillText(k.label, 0, 0);
      g.restore();
    }
  }
};

// ---------- backdrops ----------
const roomBackdrop = (g: CanvasRenderingContext2D, t: number) => {
  const wallGrd = g.createLinearGradient(0, 6.5, 0, 0);
  wallGrd.addColorStop(0, '#7e8f7a');
  wallGrd.addColorStop(1, '#a2a88a');
  rect(g, -6, -1.5, 18, 6.5, wallGrd);
  g.fillStyle = 'rgba(40,60,40,0.10)';
  for (let x = -6; x < 18; x += 0.55) g.fillRect(x, 1.6, 0.12, 4.9);
  rect(g, -6, 0, 18, 1.6, '#5e4330');
  g.strokeStyle = 'rgba(20,12,6,0.6)';
  g.lineWidth = 0.03;
  for (let x = -6; x < 18; x += 1.1) g.strokeRect(x + 0.1, 0.15, 0.85, 1.25);
  rect(g, -6, 6.1, 18, 6.6, '#dcd3bf');
  // bookcase
  rect(g, -1.6, 0, 0.4, 4.6, '#4a2f1d');
  const bookCols = ['#8a3b2e', '#2f4f6e', '#c89a3a', '#3e6b4a', '#6b3f6e', '#d9c9a0'];
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 9; i++) {
      g.fillStyle = bookCols[(i * 3 + row) % bookCols.length];
      g.fillRect(-1.5 + i * 0.12, 0.2 + row * 0.85, 0.09, 0.6 + ((i + row) % 3) * 0.05);
    }
    g.fillStyle = '#4a2f1d';
    g.fillRect(-1.6, 0.05 + row * 0.85, 2.0, 0.05);
  }
  // window, curtains and the daylight beam with dust
  rect(g, 1.2, 3.4, 2.9, 5.7, '#bcd3e3');
  g.strokeStyle = '#3b2a1c';
  g.lineWidth = 0.07;
  g.strokeRect(1.2, 3.4, 1.7, 2.3);
  g.beginPath();
  g.moveTo(2.05, 3.4);
  g.lineTo(2.05, 5.7);
  g.moveTo(1.2, 4.55);
  g.lineTo(2.9, 4.55);
  g.stroke();
  const sway = Math.sin(t * 0.9) * 0.05;
  g.fillStyle = '#8c3f36';
  g.beginPath();
  g.moveTo(0.85, 6.1);
  g.quadraticCurveTo(0.9 + sway, 4.5, 0.95, 3.0);
  g.lineTo(1.35, 3.0);
  g.quadraticCurveTo(1.3 + sway, 4.5, 1.25, 6.1);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(3.25, 6.1);
  g.quadraticCurveTo(3.2 - sway, 4.5, 3.15, 3.0);
  g.lineTo(2.75, 3.0);
  g.quadraticCurveTo(2.8 - sway, 4.5, 2.85, 6.1);
  g.closePath();
  g.fill();
  beam(g, 2.05, 3.4, 4.2, 0, 0.22);
  dust(g, t, 2.0, 4.2, 0, 5.2, 26);
  // coat rack with a coat
  g.strokeStyle = '#2b1c12';
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(12.9, 0);
  g.lineTo(12.9, 4.1);
  g.stroke();
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.moveTo(12.9, 3.6 + k * 0.1);
    g.lineTo(12.9 + (k % 2 ? 0.3 : -0.3), 3.7 + k * 0.1);
    g.stroke();
  }
  rect(g, 12.7, 3.9, 13.1, 4.2, '#7b4b2a');
  // radiator
  rect(g, 4.7, 0, 6.1, 0.9, '#d7d0bd');
  g.strokeStyle = '#9f9887';
  g.lineWidth = 0.025;
  for (let x = 4.8; x < 6.1; x += 0.11) {
    g.beginPath();
    g.moveTo(x, 0.05);
    g.lineTo(x, 0.85);
    g.stroke();
  }
  // wall clock: the second hand ticks
  g.fillStyle = '#f7f1df';
  g.beginPath();
  g.arc(7.6, 5.2, 0.36, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2b1c12';
  g.lineWidth = 0.05;
  g.stroke();
  const sec = (Math.floor(t) % 60) / 60;
  g.lineWidth = 0.035;
  g.beginPath();
  g.moveTo(7.6, 5.2);
  g.lineTo(7.6 + Math.sin(sec * Math.PI * 2) * 0.28, 5.2 + Math.cos(sec * Math.PI * 2) * 0.28);
  g.stroke();
  // pendant lamp with a small flicker, and its light pool
  const flick = 0.9 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
  g.strokeStyle = '#2b1c12';
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(8.2, 6.1);
  g.lineTo(8.2, 5.0);
  g.stroke();
  g.fillStyle = '#e9c48a';
  g.beginPath();
  g.ellipse(8.2, 4.95, 0.42, 0.18, 0, 0, Math.PI * 2);
  g.fill();
  glow(g, 8.2, 4.8, 3.2, LIGHT_WARM, 0.22 * flick);
  floorBand(g, -6, 18, '#6d4a2e', '#4a3020');
};

const roomScene = (g: CanvasRenderingContext2D, t: number, pulse: number) => {
  roomBackdrop(g, t);
  // highlight: the first voice line matches A (3.3-5.4 s), the group picks B (11.6-14.2 s)
  const hl: 'A' | 'B' | null = t >= 3.3 && t < 5.4 ? 'A' : t >= 11.6 && t < 14.2 ? 'B' : null;
  drawCard(g, hl, pulse);
  const planted = [0.9, 2.0, 3.1, 4.2, 5.3, 6.4, 7.5];
  const REAL_X = 8.7;
  planted.forEach((x) => drawChair(g, x));
  drawChair(g, REAL_X);
  // first person (0) raises a hand 7.6-9.6 s, second (1) 10.1-11.1 s, all of them 11.6-14.2 s
  const raise = planted.map((_, i) => {
    if (i === 0) return env01(t, 7.6, 9.6);
    if (i === 1) return env01(t, 10.1, 11.1);
    return env01(t, 11.6, 14.2);
  });
  const sitting = (x: number, i: number): Fig => ({
    x,
    mode: 'sit',
    pal: PAL[i],
    raise: raise[i],
    gaze: {x: 10.6, y: 3.2},
  });
  const figs: Fig[] = planted.map((x, i) => sitting(x, i));
  // the real participant: looks at the card; 40 s+ doubt is in card1
  figs.push({x: REAL_X, mode: 'sit', pal: REAL_PAL, gaze: {x: 10.6, y: 3.2}});
  figs.forEach((f) => drawFig(g, f, t));
};

const buildingScene = (g: CanvasRenderingContext2D, t: number) => {
  const sky = g.createLinearGradient(0, 14, 0, -2);
  sky.addColorStop(0, '#3a4a78');
  sky.addColorStop(0.6, '#c07a6a');
  sky.addColorStop(1, '#f0b07a');
  rect(g, -6, -2, 20, 14, sky);
  rect(g, -2, 0, 12, 8.4, '#8c5b44');
  g.fillStyle = 'rgba(40,20,10,0.25)';
  for (let x = -2; x < 12; x += 0.6) g.fillRect(x, 0, 0.04, 8.4);
  rect(g, -2.2, 8.2, 12.2, 8.6, '#d9c7a8');
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 2.7;
      const y = 5.8 - row * 2.4;
      rect(g, x, y, x + 1.1, y + 1.5, '#2a2430');
      g.strokeStyle = '#d9c7a8';
      g.lineWidth = 0.05;
      g.strokeRect(x, y, 1.1, 1.5);
    }
  }
  // the lit lab window with the silhouette of the experimenter
  const flick = 0.92 + 0.08 * Math.sin(t * 5.7);
  rect(g, 4.4, 5.1, 5.5, 6.6, `rgba(255,214,150,${flick})`);
  glow(g, 4.95, 5.85, 3.0, LIGHT_WARM, 0.35 * flick);
  g.fillStyle = '#2a1f1a';
  g.beginPath();
  g.arc(5.2, 5.95, 0.13, 0, Math.PI * 2);
  g.fill();
  rect(g, 5.0, 5.0, 5.4, 5.6, '#2a1f1a');
  rect(g, 0.3, 0, 1.7, 2.6, '#3b2415');
  glow(g, 1.0, 2.8, 1.6, LIGHT_WARM, 0.18);
  g.strokeStyle = '#1d1420';
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(-1.3, 0);
  g.lineTo(-1.3, 3.6);
  g.stroke();
  glow(g, -1.3, 3.7, 1.6, LIGHT_STREET, 0.4);
  floorBand(g, -6, 16, '#4b4a52', '#3a393f');
  dust(g, t, -1, 8, 2, 7, 10);
};

const corridorScene = (g: CanvasRenderingContext2D, t: number, seg: Seg) => {
  const u = t - seg.from;
  rect(g, -6, -1.5, 18, 6.5, '#4e5b5a');
  rect(g, -6, 5.9, 18, 6.6, '#a7b0a6');
  rect(g, -6, 0, 18, 1.2, '#37403f');
  g.strokeStyle = 'rgba(0,0,0,0.4)';
  g.lineWidth = 0.03;
  for (let x = -6; x < 18; x += 0.9) g.strokeRect(x + 0.07, 0.1, 0.75, 0.95);
  for (let i = 0; i < 4; i++) {
    const x = 1.5 + i * 3.4;
    rect(g, x, 0, x + 1.1, 3.4, '#5a3a24');
    rect(g, x + 0.15, 2.2, x + 0.95, 3.1, '#c9d6d2');
    g.strokeStyle = '#2b1c12';
    g.lineWidth = 0.03;
    g.strokeRect(x + 0.15, 2.2, 0.8, 0.9);
    g.strokeRect(x, 0, 1.1, 3.4);
    g.fillStyle = '#c4a24a';
    g.fillRect(x + 0.8, 1.6, 0.06, 0.06);
  }
  for (const x of [4.0, 10.5]) {
    rect(g, x - 0.06, 2.5, x + 0.06, 2.9, '#c9a24a');
    glow(g, x, 2.8, 2.0, LIGHT_DAY, 0.3 + 0.03 * Math.sin(t * 9 + x));
  }
  for (let x = -4; x < 16; x += 3.2) {
    rect(g, x, 5.7, x + 1.9, 5.85, '#fff4d8');
    glow(g, x + 0.95, 5.2, 2.6, LIGHT_DAY, 0.22);
  }
  floorBand(g, -6, 18, '#55443a', '#3e3129');
  rect(g, -6, -0.2, 18, 0.02, '#7a2e2e');
  const walkers: Fig[] = [
    {x: 1.2 + WALK_V * u, mode: 'walk', pal: PAL[0], walkT: u},
    {x: 0.1 + WALK_V * u, mode: 'walk', pal: PAL[2], walkT: u + 0.45},
    {x: -0.4 + WALK_V * u, mode: 'walk', pal: REAL_PAL, walkT: u + 0.9},
  ];
  walkers.forEach((f) => drawFig(g, f, t));
};

// Card close-up: the real participant seated at the table (card1) or standing and looking at line A (card2).
const cardScene = (g: CanvasRenderingContext2D, t: number, seg: Seg, pulse: number) => {
  const u = t - seg.from;
  rect(g, -2, -1.5, 16, 7, '#3a2f2a');
  const wall = g.createLinearGradient(0, 6, 0, 0);
  wall.addColorStop(0, 'rgba(0,0,0,0.05)');
  wall.addColorStop(1, 'rgba(0,0,0,0.35)');
  rect(g, -2, -1.5, 16, 7, wall);
  glow(g, 9.2, 4.8, 4.2, LIGHT_WARM, 0.35);
  for (let x = 4; x < 16; x += 0.6) {
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(x, 0.6, 0.06, 5.5);
  }
  if (seg.id === 'card1') {
    // doubt sequence: card (0-2.2 s), group (2.7-3.4), card (3.9-4.7), table and hand (5.0-6.4)
    const gx = keysAt(
      [[0, 10.6], [2.2, 10.6], [2.7, 4.8], [3.4, 4.8], [3.9, 10.6], [4.7, 10.6], [5.2, 8.6], [6.4, 10.6]],
      u,
    );
    const gy = keysAt(
      [[0, 3.2], [2.2, 3.2], [2.7, 2.2], [3.4, 2.2], [3.9, 3.2], [4.7, 3.2], [5.2, 1.0], [6.4, 3.2]],
      u,
    );
    const doubt = env01(u, 4.9, 6.6);
    drawCard(g, null, pulse);
    const fig: Fig = {
      x: 8.7,
      mode: 'sit',
      pal: REAL_PAL,
      chin: doubt,
      gaze: {x: gx[0], y: gy[0]},
      brow: 0.12 * doubt,
      browTilt: 0.3 * doubt,
    };
    drawChair(g, 8.7);
    drawFig(g, fig, t);
    // table top, papers, cup with steam, pencil
    rect(g, 6.6, -1.5, 12.8, 1.25, '#4a3020');
    rect(g, 6.6, 1.25, 12.8, 1.4, '#7c5234');
    g.strokeStyle = '#2b1c12';
    g.lineWidth = 0.02;
    for (let x = 6.9; x < 12.8; x += 0.7) {
      g.beginPath();
      g.moveTo(x, 1.25);
      g.lineTo(x + 0.2, -1.5);
      g.stroke();
    }
    rect(g, 7.2, 1.4, 8.1, 1.48, '#f1ead8');
    rect(g, 7.1, 1.48, 8.0, 1.54, '#e4dbc4');
    g.fillStyle = '#e8e0c8';
    g.beginPath();
    g.arc(11.7, 1.55, 0.14, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = 0.02;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let s = 0; s <= 10; s++) {
        const yy = 1.7 + s * 0.06;
        const xx = 11.7 + Math.sin(s * 0.9 + t * 2.2 + k) * 0.05;
        if (s === 0) g.moveTo(xx, yy);
        else g.lineTo(xx, yy);
      }
      g.stroke();
    }
    g.strokeStyle = '#d8a93a';
    g.lineWidth = 0.05;
    g.beginPath();
    g.moveTo(7.8, 1.3 + 0.02 * Math.sin(t * 1.5));
    g.lineTo(9.0, 1.4 + 0.02 * Math.sin(t * 1.5));
    g.stroke();
  } else {
    // card2: he stands up and points at line A (62.4 s on)
    const hl: 'A' | null = u >= 2.7 ? 'A' : null;
    drawCard(g, hl, pulse);
    const fig: Fig = {
      x: 8.7,
      mode: 'stand',
      pal: REAL_PAL,
      point: u >= 2.7 ? {x: 9.9, y: 3.6} : undefined,
      raise: u < 2.7 ? 0.15 : undefined,
      gaze: {x: 10.6, y: 3.4},
    };
    drawFig(g, fig, t);
  }
};

const streetScene = (g: CanvasRenderingContext2D, t: number, seg: Seg) => {
  const u = t - seg.from;
  const sky = g.createLinearGradient(0, 9, 0, 0);
  sky.addColorStop(0, '#0d1630');
  sky.addColorStop(1, '#2d3f66');
  rect(g, -6, -2, 16, 10, sky);
  for (let i = 0; i < 9; i++) {
    const x = -6 + i * 1.8;
    const h = 4.5 + ((i * 37) % 5) * 0.7;
    rect(g, x, 0, x + 1.7, h, '#1b2238');
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        if ((i + r * 2 + c) % 3 === 0) {
          const wy = h - 0.8 - r * 0.95;
          if (wy > 0.3) rect(g, x + 0.3 + c * 0.7, wy, x + 0.65 + c * 0.7, wy + 0.5, 'rgba(255,205,120,0.85)');
        }
      }
    }
  }
  g.strokeStyle = '#11151f';
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(3.6, 0);
  g.lineTo(3.6, 3.8);
  g.stroke();
  const flick = 0.95 + 0.05 * Math.sin(t * 11.1);
  glow(g, 3.6, 3.9, 2.6, LIGHT_STREET, 0.45 * flick);
  glow(g, 3.6, 0.2, 2.8, LIGHT_STREET, 0.18 * flick);
  floorBand(g, -6, 10, '#1c1f2b', '#141722');
  g.fillStyle = 'rgba(255,205,120,0.12)';
  g.beginPath();
  g.ellipse(3.6, -0.5, 1.2, 0.18, 0, 0, Math.PI * 2);
  g.fill();
  const x = -1.0 + WALK_V * Math.min(u, 3.6);
  drawFig(g, {x, mode: 'walk', pal: REAL_PAL, walkT: u}, t);
};

// ---------- the composition ----------
export const AschLines: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const tv = Math.max(0, t - OFFSET); // voice clock
  const seg = segAt(tv);
  const cam = {
    cx: keysAt(seg.cam.map((k) => k.slice(0, 4)), tv)[0],
    cy: keysAt(seg.cam.map((k) => k.slice(0, 4)), tv)[1],
    S: keysAt(seg.cam.map((k) => k.slice(0, 4)), tv)[2],
  };
  const pulse = 0.5 + 0.5 * Math.sin(tv * 3.1);
  const words = WORDS.words as {w: string; s: number; e: number}[];
  let cur: {w: string; s: number; e: number} | null = null;
  for (const w of words) {
    if (t >= w.s + OFFSET && t < w.e + OFFSET + 0.12) cur = w;
  }
  return (
    <AbsoluteFill style={{background: '#0a0a0c'}}>
      <canvas
        width={W}
        height={H}
        style={{width: W, height: H}}
        ref={(c) => {
          const g = c?.getContext('2d');
          if (!c || !g) return;
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.fillStyle = '#0a0a0c';
          g.fillRect(0, 0, W, H);
          g.setTransform(cam.S, 0, 0, -cam.S, W / 2 - cam.cx * cam.S, H / 2 + cam.cy * cam.S);
          if (seg.env === 'room') roomScene(g, tv, pulse);
          else if (seg.env === 'building') buildingScene(g, tv);
          else if (seg.env === 'corridor') corridorScene(g, tv, seg);
          else if (seg.env === 'card') cardScene(g, tv, seg, pulse);
          else streetScene(g, tv, seg);
          g.setTransform(1, 0, 0, 1, 0, 0);
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)',
          pointerEvents: 'none',
        }}
      />
      {cur ? (
        <div
          style={{
            position: 'absolute',
            left: 60,
            right: 60,
            bottom: 300,
            textAlign: 'center',
            fontFamily: '"Inter Display", Arial, sans-serif',
            fontWeight: 900,
            fontSize: 104,
            lineHeight: 1.1,
            textTransform: 'uppercase',
            color: '#ffffff',
            WebkitTextStroke: '14px #0b0a0c',
            paintOrder: 'stroke fill',
          }}
        >
          {cur.w.replace(/[.,?!]$/, '')}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
