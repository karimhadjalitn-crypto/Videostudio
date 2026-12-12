import React from 'react';
import {faceTex, Expr} from './face';
import {Inked, Limb, Torso, Head, Blob} from './parts';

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

const HIP_Y = 1.3;
const SHOULDER_Y = 2.1;
const TORSO_Y = 1.76;
const HEAD_Y = 2.78;

export const Figure = ({look, x = 0, z = 0, ry = 0, s = 1, walk, expr}: {
  look: Look; x?: number; z?: number; ry?: number; s?: number; walk?: number; expr?: Expr;
}) => {
  const phase = walk === undefined ? 0 : Math.sin(walk * Math.PI * 2);
  const bob = walk === undefined ? 0 : Math.abs(Math.cos(walk * Math.PI * 2)) * 0.035;
  const hipY = HIP_Y + bob;
  const tex = faceTex(expr ?? look.expr ?? 'neutral');
  const dark = look.dark ?? '#2a1d18';
  const skin = '#f5f2ea';

  const legs = [-1, 1].map((side) => {
    const sw = phase * side;
    const ankle = [sw * 0.2, 0.12] as [number, number];
    const knee = ik([0, hipY], ankle, 0.62, 0.6);
    return {side, knee, ankle};
  });

  const arms = [-1, 1].map((side) => {
    const sw = -phase * side;
    let target: [number, number] = [0.04 + sw * 0.1, 1.32];
    if (side === 1 && look.arm === 'point') target = [0.95, 2.06];
    const wrist = ik([0, SHOULDER_Y], target, 0.5, 0.46);
    return {side, elbow: wrist, wrist: target};
  });

  // IK returns the joint (knee/elbow) only; the end point is the target itself.
  return (
    <group position={[x, 0, z]} rotation={[0, ry, 0]} scale={s}>
      {/* legs */}
      {legs.map(({side, knee, ankle}) => (
        <group key={'leg' + side}>
          <Limb a={[side * 0.14, hipY, 0]} b={[side * 0.14, knee[1], knee[0]]} r={0.07} color={look.trousers} />
          <Limb a={[side * 0.14, knee[1], knee[0]]} b={[side * 0.14, ankle[1], ankle[0]]} r={0.065} color={look.trousers} />
          {/* shoe */}
          <Inked
            geo={<boxGeometry args={[0.2, 0.14, 0.38]} />}
            color={look.shoe ?? dark}
            pos={[side * 0.14, 0.07, ankle[0] + 0.08]}
            ink={1.08}
          />
        </group>
      ))}

      {/* coat and belt */}
      <group position={[0, TORSO_Y, 0]}>
        <Torso color={look.coat} dark={look.dark ?? '#2a1d18'} />
      </group>

      {/* neck */}
      <Inked geo={<cylinderGeometry args={[0.1, 0.11, 0.14, 12]} />} color={skin} pos={[0, 2.3, 0]} ink={1.12} />

      {/* arms: thin, with white gloved hands */}
      {arms.map(({side, elbow, wrist}) => {
        const sh: [number, number, number] = [side * 0.32, SHOULDER_Y, 0];
        const el: [number, number, number] = [side * 0.4, elbow[1], elbow[0]];
        const wr: [number, number, number] = [side * 0.42, wrist[1], wrist[0]];
        return (
          <group key={'arm' + side}>
            <Limb a={sh} b={el} r={0.055} color={look.coat} />
            <Limb a={el} b={wr} r={0.05} color={look.coat} />
            <Inked geo={<sphereGeometry args={[0.095, 14, 12]} />} color="#ffffff" pos={[wr[0], wr[1], wr[2]]} ink={1.25} />
          </group>
        );
      })}

      {/* head with drawn face */}
      <group position={[0, HEAD_Y, 0]}>
        <Head tex={tex} tilt={look.tilt ?? 0} hair={look.hair} hat={look.hat ?? 'none'} hatColor={look.hatColor} />
      </group>

      <Blob r={0.55} />
    </group>
  );
};
