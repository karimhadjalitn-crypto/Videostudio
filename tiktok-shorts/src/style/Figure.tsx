import React, {useMemo} from 'react';
import {CanvasTexture} from 'three';
import {faceTex, drawFace, Expr} from './face';
import {Pose, faceOf} from './acting';
import {Inked, Limb, Torso, Head} from "./parts";

// Figure: 3D body with a drawn 2D face. Units: head diameter = 1, feet on y = 0, faces +z.
// Thin limbs, white gloved hands, coat, trousers, shoes. Walk cycle via `walk` (cycles, 0..1 per step pair).

export type Look = {
  coat: string;
  trousers: string;
  dark?: string;
  expr?: Expr;
  hat?: 'none' | 'fedora' | 'cap' | 'helmet';
  hatColor?: string;
  hair?: string;
  shoe?: string;
  tilt?: number;
  // right arm gesture: 'hang' (default) or 'point' (forward, index out)
  arm?: 'hang' | 'point';
  badge?: boolean; // gold badge on the chest
  pose?: 'stand' | 'hips' | 'lean'; // hands on hips, or weight leaning forward
  epaulettes?: boolean; // shoulder boards
  lapels?: boolean; // coat lapels
  chain?: boolean; // hanging chain across the chest
};

// Painted fabric: base colour with brush strokes, lighter and darker, and soft vertical folds.
const fabricTex = (base: string) => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  let seed = 11;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 1100; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const len = 10 + r() * 26;
    const ang = (r() - 0.5) * 0.6 + Math.PI / 2;
    g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const x = (i + 0.5) * (256 / 7) + (r() - 0.5) * 10;
    const grd = g.createLinearGradient(x - 14, 0, x + 14, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(0.5, 'rgba(0,0,0,0.12)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - 14, 0, 28, 256);
  }
  return new CanvasTexture(c);
};

// 2D two-bone IK in (z, y): hip -> ankle/wrist with lengths a, b. Knee/elbow bends forward.
const ik = (hip: [number, number], tgt: [number, number], a: number, b: number): [number, number] => {
  const dx = tgt[0] - hip[0];
  const dy = tgt[1] - hip[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), 0.01), a + b - 0.002);
  const ang = Math.atan2(dy, dx);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const A = Math.acos(Math.min(1, Math.max(-1, cosA)));
  const k = ang + A;
  return [hip[0] + a * Math.cos(k), hip[1] + a * Math.sin(k)];
};

const HIP_Y = 1.05;
const SHOULDER_Y = 1.9;
const TORSO_Y = 1.56;
const HEAD_Y = 2.72;
const HEAD_SCALE = 1.25; // references: big head, short body

export const Figure = ({look, x = 0, z = 0, ry = 0, s = 1, walk, expr, pose}: {
  look: Look; x?: number; z?: number; ry?: number; s?: number; walk?: number; expr?: Expr; pose?: Pose;
}) => {
  const phase = walk === undefined ? 0 : Math.sin(walk * Math.PI * 2);
  const bob = walk === undefined ? 0 : Math.abs(Math.cos(walk * Math.PI * 2)) * 0.035;
  const hipY = HIP_Y + bob;
  const faceKey = pose ? JSON.stringify(faceOf(pose)) : '';
  const poseTex = useMemo(() => (pose ? drawFace(faceOf(pose)) : null), [faceKey]);
  const tex = poseTex ?? faceTex(expr ?? look.expr ?? 'neutral');
  const coatMap = useMemo(() => fabricTex(look.coat), [look.coat]);
  const dark = look.dark ?? '#2a1d18';
  const skin = '#f5f2ea';

  const legs = [-1, 1].map((side) => {
    const sw = phase * side;
    const ankle = [sw * 0.2, 0.12] as [number, number];
    const knee = ik([0, hipY], ankle, 0.5, 0.48);
    return {side, knee, ankle};
  });

  const arms = [-1, 1].map((side) => {
    const sw = -phase * side;
    let target: [number, number] = [0.04 + sw * 0.1, 1.2];
    if (look.pose === 'hips') target = [0.08 + sw * 0.03, 1.02];
    if (side === 1 && look.arm === 'point') target = [0.8, 1.85];
    if (pose) target = pose.hands[side === 1 ? 1 : 0];
    const wrist = ik([0, SHOULDER_Y], target, 0.42, 0.4);
    return {side, elbow: wrist, wrist: target};
  });

  // IK returns the joint (knee/elbow) only; the end point is the target itself.
  return (
    <group position={[x, 0, z]} rotation={[0, ry, 0]} scale={s}>
      {/* legs */}
      {legs.map(({side, knee, ankle}) => (
        <group key={'leg' + side}>
          <Limb a={[side * 0.14, hipY, 0]} b={[side * 0.14, knee[1], knee[0]]} r={0.07} color={look.trousers} ink={1.45} />
          <Limb a={[side * 0.14, knee[1], knee[0]]} b={[side * 0.14, ankle[1], ankle[0]]} r={0.065} color={look.trousers} />
          {/* shoe */}
          <Inked
            geo={<sphereGeometry args={[0.1, 14, 10]} />}
            color={look.shoe ?? dark}
            pos={[side * 0.14, 0.07, ankle[0] + 0.09]}
            scale={[1.0, 0.7, 1.9]}
            ink={1.1}
          />
        </group>
      ))}

      {/* coat and belt */}
      <group position={[0, TORSO_Y, 0]} rotation={[pose ? pose.lean : look.pose === 'lean' ? 0.09 : 0, 0, 0]}>
        <Torso color="#ffffff" dark={look.dark ?? '#2a1d18'} map={coatMap} />
        {look.lapels && [-1, 1].map((side) => (
          <Inked key={'lap' + side} geo={<boxGeometry args={[0.08, 0.36, 0.03]} />} color="#f2ead9" pos={[side * 0.13, 0.22, 0.25]} rot={[0, 0, side * -0.3]} ink={1.05} />
        ))}
        {look.epaulettes && [-1, 1].map((side) => (
          <Inked key={'ep' + side} geo={<boxGeometry args={[0.2, 0.05, 0.2]} />} color="#c9a13a" pos={[side * 0.3, 0.4, 0]} ink={1.08} />
        ))}
        {/* gold belt buckle */}
        <Inked geo={<boxGeometry args={[0.08, 0.06, 0.03]} />} color="#c9a13a" pos={[0, -0.12, 0.27]} ink={1.1} />
      </group>
      {look.badge && (
        <Inked geo={<octahedronGeometry args={[0.06, 0]} />} color="#e8c15a" pos={[0.12, TORSO_Y + 0.24, 0.22]} ink={1.15} />
      )}
      {look.chain && (
        <Inked geo={<torusGeometry args={[0.2, 0.014, 8, 26, Math.PI]} />} color="#c9a13a" pos={[0, TORSO_Y + 0.42, 0.2]} rot={[0, 0, Math.PI]} ink={1.25} />
      )}

      {/* neck */}
      <Inked geo={<cylinderGeometry args={[0.1, 0.11, 0.14, 12]} />} color={skin} pos={[0, 2.1, 0]} ink={1.12} />

      {/* arms: thin, with white gloved hands */}
      {arms.map(({side, elbow, wrist}) => {
        const sh: [number, number, number] = [side * 0.32, SHOULDER_Y, 0];
        const el: [number, number, number] = [side * 0.4, elbow[1], elbow[0]];
        const wr: [number, number, number] = [side * 0.42, wrist[1], wrist[0]];
        return (
          <group key={'arm' + side}>
            <Limb a={sh} b={el} r={0.055} color={look.coat} ink={1.45} />
            <Limb a={el} b={wr} r={0.05} color={look.coat} ink={1.45} />
            <Inked geo={<sphereGeometry args={[0.095, 14, 12]} />} color="#ffffff" pos={[wr[0], wr[1], wr[2]]} ink={1.25} />
          </group>
        );
      })}

      {/* head with drawn face */}
      <group position={[0, HEAD_Y, 0]} rotation={[0, pose ? pose.yaw : 0, pose ? pose.tilt : 0]} scale={HEAD_SCALE}>
        <Head tex={tex} tilt={look.tilt ?? 0} hair={look.hair} hat={look.hat ?? 'none'} hatColor={look.hatColor} />
      </group>

    </group>
  );
};
