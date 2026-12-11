import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CanvasTexture} from 'three';
import {Room, useRoomItems} from '../env/Lesezimmer';
import {Anim, DESIGNS, EXPR, Expr, animate, drawRig} from '../rig/rig';

// Phase 5 test video, 18 s, no voice, no music, no captions.
// Topic: confirmation bias (Nickerson 1998, Review of General Psychology, 2(2), 175-220).
// Story, visual only: the teacher reads only the paper that agrees with him.
// The guard notices the other paper and is startled. The teacher ignores it.

const CL: [number, number, number] = [0.4, 0.3, 3.4]; // close (kept small in x so the teacher stays in frame)
const ML: [number, number, number] = [0.7, 0.2, 2.2]; // medium
const WD: [number, number, number] = [0, 0, 0]; // wide

type Beat = {
  from: number;
  to: number;
  camA: [number, number, number];
  camB: [number, number, number];
  lit: 'evening' | 'day';
  teacher: {anim: Anim; expr: Expr};
  guard: {x0: number; x1: number; anim: Anim; expr: Expr} | null;
};

// Frames at 30 fps. 540 frames = 18 s.
export const BEATS: Beat[] = [
  {from: 0, to: 90, camA: CL, camB: [0.5, 0.3, 3.6], lit: 'evening', teacher: {anim: 'idle', expr: 'smug'}, guard: null},
  {from: 90, to: 180, camA: ML, camB: ML, lit: 'day', teacher: {anim: 'think', expr: 'neutral'}, guard: {x0: -2.6, x1: 1.0, anim: 'walk', expr: 'neutral'}},
  {from: 180, to: 270, camA: CL, camB: CL, lit: 'day', teacher: {anim: 'point', expr: 'smug'}, guard: {x0: 1.0, x1: 1.0, anim: 'think', expr: 'neutral'}},
  {from: 270, to: 360, camA: WD, camB: WD, lit: 'evening', teacher: {anim: 'shake', expr: 'bored'}, guard: {x0: 1.0, x1: 1.0, anim: 'startle', expr: 'surprised'}},
  {from: 360, to: 450, camA: ML, camB: ML, lit: 'day', teacher: {anim: 'laugh', expr: 'joy'}, guard: {x0: 1.0, x1: 1.0, anim: 'idle', expr: 'sad'}},
  {from: 450, to: 540, camA: CL, camB: [0.6, 0.4, 4.0], lit: 'evening', teacher: {anim: 'nod', expr: 'smug'}, guard: {x0: 1.0, x1: 1.0, anim: 'shake', expr: 'angry'}},
];

// Slow push-in in every beat (z of the camera offset grows, ~0.12 % per frame), so no hold is a freeze.
const CREEP = 0.004;

const TEACHER_X = 0.0;
const TEACHER_Z = -2.2;
const GUARD_Z = -1.2; // in front of the armchair so the two cards never overlap

const canvasOf = () => {
  const c = document.createElement('canvas');
  c.width = 300;
  c.height = 500;
  return c;
};

// Paper texture: A agrees with the teacher (check mark), B does not (crossed out).
const paperCanvas = (mark: 'check' | 'cross') => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f0e6';
  g.fillRect(0, 0, 128, 160);
  g.strokeStyle = '#7a8aa0';
  g.lineWidth = 3;
  for (let y = 30; y < 150; y += 16) {
    g.beginPath();
    g.moveTo(12, y);
    g.lineTo(116, y);
    g.stroke();
  }
  g.strokeStyle = mark === 'check' ? '#2e8b57' : '#b03a2e';
  g.lineWidth = 10;
  g.beginPath();
  if (mark === 'check') {
    g.moveTo(30, 80); g.lineTo(54, 110); g.lineTo(100, 50);
  } else {
    g.moveTo(34, 52); g.lineTo(96, 118); g.moveTo(96, 52); g.lineTo(34, 118);
  }
  g.stroke();
  return c;
};

export const Test15: React.FC = () => {
  const f = useCurrentFrame();
  const items = useRoomItems();

  // persistent canvases and textures (one set per composition instance)
  const parts = useMemo(() => {
    const t = canvasOf();
    const g = canvasOf();
    return {
      tCanvas: t,
      gCanvas: g,
      tTex: new CanvasTexture(t),
      gTex: new CanvasTexture(g),
      paperA: new CanvasTexture(paperCanvas('check')),
      paperB: new CanvasTexture(paperCanvas('cross')),
    };
  }, []);

  const beat = BEATS.find((b) => f >= b.from && f < b.to) ?? BEATS[BEATS.length - 1];
  const p = Math.min(1, Math.max(0, (f - beat.from) / (beat.to - beat.from)));
  const ease = p * p * (3 - 2 * p);
  const cam = beat.camA.map((a, i) => a + (beat.camB[i] - a) * ease) as [number, number, number];
  cam[2] += (f - beat.from) * CREEP;
  const tl = (f - beat.from) / 30;

  // draw the figures for this frame and mark the textures for upload
  drawRig(parts.tCanvas.getContext('2d')!, DESIGNS[0], animate(beat.teacher.anim, EXPR[beat.teacher.expr], tl));
  parts.tTex.needsUpdate = true;
  let gx = 0;
  if (beat.guard) {
    gx = beat.guard.x0 + (beat.guard.x1 - beat.guard.x0) * ease;
    drawRig(parts.gCanvas.getContext('2d')!, DESIGNS[1], animate(beat.guard.anim, EXPR[beat.guard.expr], tl));
    parts.gTex.needsUpdate = true;
  }

  return (
    <AbsoluteFill style={{background: '#0b0a0c'}}>
      {items && (
        <ThreeCanvas width={1080} height={1920} camera={{position: [0, 1.2, 7], fov: 50}}>
          <Room items={items} cam={{name: 'shot', off: cam}} lit={beat.lit}>
            {/* teacher: 1.2 x 2.0 m card, feet on the floor */}
            <mesh position={[TEACHER_X, 1.0, TEACHER_Z]}>
              <planeGeometry args={[1.2, 2.0]} />
              <meshBasicMaterial map={parts.tTex} transparent depthWrite={false} />
            </mesh>
            {beat.guard && (
              <mesh position={[gx, 1.0, GUARD_Z]}>
                <planeGeometry args={[1.2, 2.0]} />
                <meshBasicMaterial map={parts.gTex} transparent depthWrite={false} />
              </mesh>
            )}
            {/* two papers on the coffee table: A agrees with the teacher, B does not */}
            <mesh position={[0.2, 0.43, -1.5]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.3, 0.38]} />
              <meshBasicMaterial map={parts.paperA} />
            </mesh>
            <mesh position={[0.8, 0.44, -1.9]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.3, 0.38]} />
              <meshBasicMaterial map={parts.paperB} />
            </mesh>
          </Room>
        </ThreeCanvas>
      )}
    </AbsoluteFill>
  );
};
