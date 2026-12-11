import React from 'react';
import {BackSide, DoubleSide, CanvasTexture} from 'three';
import {figTex, stoneTex, skyTex} from './assets';

// ---------- lighting presets (per scene) ----------
const LIGHTS: Record<string, {amb: string; ai: number; key: string; ki: number; kp: [number, number, number]; pt: string; pi: number; pp: [number, number, number]}> = {
  hall: {amb: '#ffd8b0', ai: 0.95, key: '#ffb070', ki: 1.1, kp: [-3, 4, 3], pt: '#ffa050', pi: 8, pp: [-1.2, 1, 1.5]},
  dusk: {amb: '#ffd0a0', ai: 0.6, key: '#ffb070', ki: 1.4, kp: [-4, 5, 3], pt: '#ffa050', pi: 3, pp: [1.4, -0.4, 1.2]},
  day: {amb: '#fff0dc', ai: 0.75, key: '#fff3dc', ki: 1.5, kp: [3, 6, 4], pt: '#ffe0b0', pi: 1.5, pp: [0, 1, 2]},
  night: {amb: '#5a6aa0', ai: 0.45, key: '#9ab0ff', ki: 0.7, kp: [-3, 5, 2], pt: '#8fa6ff', pi: 2.5, pp: [0, 2, 1]},
  gold: {amb: '#ffc890', ai: 0.6, key: '#ffb450', ki: 1.8, kp: [-5, 2, 2], pt: '#ffb060', pi: 4, pp: [0, 0, 2]},
};

export const Lights = ({k, f}: {k: string; f: number}) => {
  const L = LIGHTS[k] ?? LIGHTS.dusk;
  const flick = 0.9 + 0.1 * Math.sin(f / 4);
  return (
    <>
      <ambientLight intensity={L.ai} color={L.amb} />
      <directionalLight position={L.kp} intensity={L.ki} color={L.key} />
      <pointLight position={L.pp} intensity={L.pi * flick} color={L.pt} distance={9} />
    </>
  );
};

// ---------- building blocks ----------
export const Block = ({
  p, s, color = '#ffffff', map, ink = true, inkScale = 1.035,
}: {
  p: [number, number, number]; s: [number, number, number]; color?: string;
  map?: CanvasTexture; ink?: boolean; inkScale?: number;
}) => (
  <group>
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={color} map={map} />
    </mesh>
    {ink && (
      <mesh position={p} scale={inkScale}>
        <boxGeometry args={s} />
        <meshBasicMaterial color="#0b0a0c" side={BackSide} />
      </mesh>
    )}
  </group>
);

export const Ground = ({z = -6, color = '#ffffff', y = -1.45}: {z?: number; color?: string; y?: number}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, z]}>
    <planeGeometry args={[70, 50]} />
    <meshStandardMaterial color={color} map={stoneTex('ground', '#9a8064', 5)} />
  </mesh>
);

export const Backdrop = ({tint = '#ffffff', z = -18}: {tint?: string; z?: number}) => (
  <mesh position={[0, 2, z]}>
    <planeGeometry args={[70, 40]} />
    <meshBasicMaterial map={skyTex()} color={tint} />
  </mesh>
);

export const Column = ({x, z = -2, h = 3.6, y = -0.2, lean = 0}: {x: number; z?: number; h?: number; y?: number; lean?: number}) => (
  <mesh position={[x, y, z]} rotation={[0, 0, lean]}>
    <cylinderGeometry args={[0.22, 0.26, h, 16]} />
    <meshStandardMaterial color="#e8e0cf" />
  </mesh>
);

// 2D character card, billboarded toward the camera. All motion is driven by f (frames).
export const Card = ({
  name, x = 0, y = -0.1, z = 0, s = 1, f = 0, bob = 0.025, ry = 0, rz = 0, tint = '#ffffff',
}: {
  name: string; x?: number; y?: number; z?: number; s?: number; f?: number; bob?: number;
  ry?: number; rz?: number; tint?: string;
}) => (
  <group position={[x, y + Math.sin(f / 7) * bob, z]} rotation={[0, ry, rz]} scale={s}>
    <mesh>
      <planeGeometry args={[1.6, 2.67]} />
      <meshBasicMaterial map={figTex(name)} transparent alphaTest={0.05} side={DoubleSide} color={tint} />
    </mesh>
  </group>
);

export const Crown = ({x, y, z, rotY = 0, s = 1}: {x: number; y: number; z: number; rotY?: number; s?: number}) => (
  <group position={[x, y, z]} rotation={[0, rotY, 0]} scale={s}>
    <mesh>
      <cylinderGeometry args={[0.16, 0.18, 0.08, 16]} />
      <meshStandardMaterial color="#e8b04a" metalness={0.3} roughness={0.4} />
    </mesh>
    {[0, 1, 2, 3, 4].map((i) => (
      <mesh key={i} position={[Math.cos((i / 5) * Math.PI * 2) * 0.13, 0.08, Math.sin((i / 5) * Math.PI * 2) * 0.13]}>
        <coneGeometry args={[0.03, 0.12, 6]} />
        <meshStandardMaterial color="#e8b04a" />
      </mesh>
    ))}
  </group>
);

// Soft puffs that rise and fade (smoke, torch glow, steam).
export const Puffs = ({x, y, z, f, n = 3, color = '#ffffff', op = 0.25, size = 0.12, rise = 2}: {
  x: number; y: number; z: number; f: number; n?: number; color?: string; op?: number; size?: number; rise?: number;
}) => (
  <>
    {Array.from({length: n}).map((_, i) => {
      const u = ((f + i * 22) % 66) / 66;
      return (
        <mesh key={i} position={[x + Math.sin(u * 6 + i) * 0.08, y + u * rise, z]} scale={0.6 + u * 0.9}>
          <sphereGeometry args={[size, 12, 12]} />
          <meshBasicMaterial color={color} transparent opacity={op * (1 - u)} />
        </mesh>
      );
    })}
  </>
);

// Dust motes drifting slowly across a region.
export const Dust = ({x, y, z, f, n = 12, spread = 3, color = '#e6d6b8'}: {
  x: number; y: number; z: number; f: number; n?: number; spread?: number; color?: string;
}) => (
  <>
    {Array.from({length: n}).map((_, i) => {
      const seed = (i * 97.13) % 1;
      const seed2 = (i * 53.7) % 1;
      const px = x + (seed - 0.5) * spread + Math.sin(f / 20 + i) * 0.1;
      const py = y + ((seed2 + f / 240) % 1) * 2.4;
      return (
        <mesh key={i} position={[px, py, z]}>
          <sphereGeometry args={[0.035, 6, 6]} />
          <meshBasicMaterial color={color} transparent opacity={0.6} />
        </mesh>
      );
    })}
  </>
);

// Small dark birds drifting across the sky.
export const Birds = ({f}: {f: number}) => (
  <>
    {[0, 1, 2].map((i) => {
      const x = -6 + ((f * 0.05 + i * 2.5) % 12);
      return (
        <mesh key={i} position={[x, 3.4 + i * 0.4 + Math.sin(f / 9 + i) * 0.05, -8]} rotation={[0, 0, Math.sin(f / 6 + i) * 0.3]}>
          <planeGeometry args={[0.35, 0.08]} />
          <meshBasicMaterial color="#2a2238" side={DoubleSide} />
        </mesh>
      );
    })}
  </>
);

// A simple two-story city block with stone and ink.
export const City = ({tint = '#ffffff'}: {tint?: string}) => {
  const blocks = [
    {x: -3.2, z: -4, h: 4.2, t: 'b1'},
    {x: 3.1, z: -5, h: 5.0, t: 'b2'},
    {x: -4.6, z: -9, h: 6.0, t: 'b3'},
    {x: 4.4, z: -10, h: 5.4, t: 'b1'},
    {x: 0, z: -13, h: 6.5, t: 'b2'},
    {x: -9, z: -12, h: 5.0, t: 'b3'},
    {x: 9, z: -12, h: 4.6, t: 'b1'},
  ];
  const seeds: Record<string, [string, number]> = {b1: ['#c9a27a', 3], b2: ['#b8895f', 7], b3: ['#d8c3a0', 11]};
  return (
    <>
      {blocks.map((b, i) => (
        <group key={i}>
          <Block p={[b.x, b.h / 2 - 1.45, b.z]} s={[2.4, b.h, 2.2]} color={tint} map={stoneTex(b.t, seeds[b.t][0], seeds[b.t][1])} />
        </group>
      ))}
    </>
  );
};
