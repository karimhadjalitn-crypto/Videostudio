import React, {useMemo} from 'react';
import {BackSide, CanvasTexture, DoubleSide, LatheGeometry, Vector2, Vector3, Quaternion, Euler, MeshToonMaterial, MeshBasicMaterial} from 'three';

// Building blocks for the style sheet (see library/reference/STYLE.md).
// Units: 1 = head diameter. Figures stand on y = 0, face +z (towards the camera).

export const INK = '#120b10';

// One inked mesh: the coloured part plus a slightly larger back-face shell in ink colour.
export const Inked = ({
  geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], ink = 1.07, map, roughness = 0.7,
}: {
  geo: React.ReactElement; color: string; pos?: [number, number, number]; rot?: [number, number, number];
  scale?: [number, number, number]; ink?: number; map?: CanvasTexture; roughness?: number;
}) => (
  <group position={pos} rotation={rot} scale={scale}>
    <mesh castShadow receiveShadow>
      {geo}
      <meshToonMaterial color={color} map={map} />
    </mesh>
    {ink > 0 && (
      <mesh scale={ink}>
        {geo}
        <meshBasicMaterial color={INK} side={BackSide} />
      </mesh>
    )}
  </group>
);

// A thin straight limb between two points (cylinder with a joint ball at the start).
export const Limb = ({a, b, r, color, ink = 1.25}: {a: [number, number, number]; b: [number, number, number]; r: number; color: string; ink?: number}) => {
  const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  const mid: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize());
  const e = new Euler().setFromQuaternion(q);
  return (
    <group>
      <Inked geo={<cylinderGeometry args={[r, r, len, 12]} />} color={color} pos={mid} rot={[e.x, e.y, e.z]} ink={ink} />
      <Inked geo={<sphereGeometry args={[r * 1.25, 12, 10]} />} color={color} pos={a} ink={ink} />
    </group>
  );
};

// Coat-like torso: lathe profile with a narrow waist and flared tails. Coat colour, dark belt.
const torsoProfile = [
  new Vector2(0.0, -0.66), new Vector2(0.36, -0.62), new Vector2(0.27, -0.25), new Vector2(0.24, 0.05),
  new Vector2(0.26, 0.34), new Vector2(0.23, 0.46), new Vector2(0.0, 0.5),
];
export const Torso = ({color, dark, map}: {color: string; dark: string; map?: CanvasTexture}) => {
  const geo = useMemo(() => new LatheGeometry(torsoProfile, 24), []);
  return (
    <group>
      <Inked geo={<primitive object={geo} attach="geometry" />} color={color} map={map} scale={[1, 1, 0.8]} ink={1.12} />
      {/* collar and lapels */}
      <Inked geo={<cylinderGeometry args={[0.15, 0.19, 0.12, 16]} />} color="#f2ead9" pos={[0, 0.56, 0.02]} ink={1.08} />
      <Inked geo={<boxGeometry args={[0.03, 0.42, 0.04]} />} color={dark} pos={[0, 0.18, 0.2]} ink={0} />
      {/* belt */}
      <Inked geo={<cylinderGeometry args={[0.25, 0.25, 0.06, 20]} />} color={dark} pos={[0, -0.12, 0]} ink={1.05} />
      {/* buttons */}
      {[0.1, -0.02, -0.14].map((y, i) => (
        <mesh key={i} position={[0, y + 0.08, 0.205]}>
          <sphereGeometry args={[0.024, 8, 8]} />
          <meshBasicMaterial color="#e8c15a" />
        </mesh>
      ))}
    </group>
  );
};

// Face: a flat disc with the drawn face, placed in front of the white head sphere.
export const Head = ({tex, tilt = 0, hair = '#1f1a22', hat = 'none', hatColor = '#6b4a2b'}: {
  tex: CanvasTexture; tilt?: number; hair?: string; hat?: 'none' | 'fedora' | 'cap' | 'helmet'; hatColor?: string;
}) => (
  <group rotation={[0, 0, tilt]}>
    <Inked geo={<sphereGeometry args={[0.5, 32, 24]} />} color="#f5f2ea" ink={1.12} />
    {/* drawn face wraps the front of the head as a cap on the sphere surface */}
    <mesh>
      <sphereGeometry args={[0.503, 40, 28, Math.PI / 2 - 0.95, 1.9, 0.4, 2.2]} />
      <meshToonMaterial map={tex} alphaTest={0.5} />
    </mesh>
    {/* hair cap on top */}
    {hat === 'none' && (
      <Inked geo={<sphereGeometry args={[0.515, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />} color={hair} pos={[0, 0.02, -0.02]} ink={1.04} />
    )}
    {hat === 'fedora' && (
      <group position={[0, 0.34, 0]}>
        <Inked geo={<cylinderGeometry args={[0.34, 0.36, 0.26, 24]} />} color={hatColor} ink={1.05} />
        <Inked geo={<cylinderGeometry args={[0.6, 0.6, 0.05, 28]} />} color={hatColor} pos={[0, -0.12, 0]} ink={1.06} />
      </group>
    )}
    {hat === 'cap' && (
      <group position={[0, 0.3, 0]}>
        <Inked geo={<sphereGeometry args={[0.36, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />} color={hatColor} ink={1.05} />
        <Inked geo={<boxGeometry args={[0.46, 0.02, 0.26]} />} color={hatColor} pos={[0, 0.0, 0.2]} ink={1.08} />
      </group>
    )}
    {hat === 'helmet' && (
      <group position={[0, 0.26, 0]}>
        <Inked geo={<sphereGeometry args={[0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />} color={hatColor} ink={1.05} />
      </group>
    )}
  </group>
);

// Ground shadow under a figure.
export const Blob = ({x = 0, z = 0, r = 0.5}: {x?: number; z?: number; r?: number}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.005, z]}>
    <circleGeometry args={[r, 24]} />
    <meshBasicMaterial color="#000000" transparent opacity={0.28} />
  </mesh>
);

export const toonBasic = (color: string) => new MeshBasicMaterial({color});
export const toon = (color: string) => new MeshToonMaterial({color});
