import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CanvasTexture} from 'three';
import {makeFigureCanvas, FigureOpts} from '../prep/characters';
import {Block, Lights} from '../romulus/stage';

// Phase 0 test shot (5 s). Checks: 3D room with depth, one warm light source,
// camera dolly, one character with an expression change, dust lit by the lantern.

const BASE: FigureOpts = {robe: '#3a3f5c', hair: '#2a1d1a', hairStyle: 'short', age: 'adult'};

let TEX: {neutral: CanvasTexture; grin: CanvasTexture} | null = null;
const textures = () => {
  if (!TEX) {
    TEX = {
      neutral: new CanvasTexture(makeFigureCanvas({...BASE, expr: 'neutral'})),
      grin: new CanvasTexture(makeFigureCanvas({...BASE, expr: 'grin'})),
    };
  }
  return TEX;
};

const DUST_N = 40;
const dustPositions = (f: number) => {
  const arr = new Float32Array(DUST_N * 3);
  for (let i = 0; i < DUST_N; i++) {
    const s = i * 12.9898;
    const x = 0.6 + ((Math.sin(s) * 43758.5453) % 1 + 1) % 1 * 1.6;
    const y = -0.8 + ((Math.sin(s * 2.1) * 9301.7) % 1 + 1) % 1 * 2.2 + Math.sin(f / 25 + i) * 0.05;
    const z = -0.5 + ((Math.sin(s * 3.7) * 1234.5) % 1 + 1) % 1 * 2.0;
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  }
  return arr;
};

const Scene = ({f, dz, dx, k}: {f: number; dz: number; dx: number; k: number}) => {
  const T = textures();
  const lantern: [number, number, number] = [1.3, 0.4, 0.6];
  const flick = 0.85 + 0.15 * Math.sin(f / 3) + 0.05 * Math.sin(f / 1.7);
  return (
    <group position={[dx, 0, dz]}>
      <Lights k="night" f={f} />
      <pointLight position={lantern} intensity={7 * flick} color="#ffa050" distance={7} />

      {/* room: floor, back wall, side walls, wood planks on the back wall */}
      <Block p={[0, -1.6, -1.5]} s={[9, 0.2, 7]} color="#6e4f36" />
      <Block p={[0, 1.8, -4.4]} s={[9, 7, 0.2]} color="#3c3a4c" />
      <Block p={[-3.4, 0.2, -1.5]} s={[0.2, 7, 6]} color="#3a3450" />
      <Block p={[3.4, 0.2, -1.5]} s={[0.2, 7, 6]} color="#3a3450" />
      {Array.from({length: 9}).map((_, i) => (
        <Block key={i} p={[0, -1.2 + i * 0.5, -4.3]} s={[9, 0.06, 0.05]} color="#2a2640" ink={false} />
      ))}

      {/* lantern: bulb plus soft halo */}
      <mesh position={lantern}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshBasicMaterial color="#ffd08a" />
      </mesh>
      <mesh position={lantern}>
        <sphereGeometry args={[0.45, 16, 16]} />
        <meshBasicMaterial color="#ffa050" transparent opacity={0.12} depthWrite={false} />
      </mesh>

      {/* dust motes lit by the lantern */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions(f), 3]} count={DUST_N} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.035} color="#ffd6a0" transparent opacity={0.85} depthWrite={false} />
      </points>

      {/* character card: two poses, crossfaded for the expression change */}
      <group position={[0, -0.3 + Math.sin(f / 7) * 0.02, 0]}>
        <mesh>
          <planeGeometry args={[1.5, 2.5]} />
          <meshBasicMaterial map={T.neutral} transparent opacity={1 - k} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0, 0.001]}>
          <planeGeometry args={[1.5, 2.5]} />
          <meshBasicMaterial map={T.grin} transparent opacity={k} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};

export const Shot5: React.FC = () => {
  const f = useCurrentFrame();
  const dz = interpolate(f, [0, 149], [0, 1.5], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const dx = interpolate(f, [0, 149], [0, 0.35], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const k = interpolate(f, [70, 80], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: '#0b0a0c'}}>
      <ThreeCanvas width={1080} height={1920} camera={{position: [0, 0.6, 7], fov: 45}}>
        <Scene f={f} dz={dz} dx={dx} k={k} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
