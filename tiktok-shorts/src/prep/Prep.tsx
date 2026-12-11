import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, interpolate} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CanvasTexture, DoubleSide, BackSide} from 'three';
import {makeFigureCanvas} from './characters';
import {stoneTexture, skyTexture} from './textures';

const useFigure = (o: Parameters<typeof makeFigureCanvas>[0]) =>
  useMemo(() => new CanvasTexture(makeFigureCanvas(o)), [JSON.stringify(o)]);

export const Prep: React.FC = () => {
  const frame = useCurrentFrame();
  const dolly = interpolate(frame, [0, 90], [0, -1.2], {extrapolateRight: 'clamp'});
  const bob = Math.sin(frame / 7) * 0.025;

  const romulus = useFigure({robe: '#6b2c91', hair: '#2a1d1a', crown: true, age: 'young'});
  const odoacer = useFigure({robe: '#6b4a2b', armor: '#7a5a34', hair: '#5a3a22', beard: '#4a3020', hairStyle: 'short'});
  const orestes = useFigure({robe: '#2d6d6a', hair: '#b9b4c4', hairStyle: 'short'});

  const stoneA = useMemo(() => stoneTexture('#c9a27a', 3), []);
  const stoneB = useMemo(() => stoneTexture('#b8895f', 7), []);
  const stoneC = useMemo(() => stoneTexture('#d8c3a0', 11), []);
  const sky = useMemo(() => skyTexture(), []);
  const stones = [stoneA, stoneB, stoneC];

  const buildings = [
    {x: -3.2, z: -4, h: 4.2, c: '#c9a27a'},
    {x: 3.1, z: -5, h: 5.0, c: '#b8895f'},
    {x: -4.6, z: -9, h: 6.0, c: '#d8c3a0'},
    {x: 4.4, z: -10, h: 5.4, c: '#c9a27a'},
    {x: 0, z: -13, h: 6.5, c: '#b8895f'},
  ];

  return (
    <AbsoluteFill style={{background: 'linear-gradient(#f0a868 0%, #d9826a 40%, #6d5b8a 100%)'}}>
      <ThreeCanvas width={1080} height={1920} camera={{position: [0, 0.8, 7], fov: 45}}>
        <ambientLight intensity={0.55} color="#ffd9b0" />
        <directionalLight position={[-4, 5, 3]} intensity={1.3} color="#ffb070" />
        <pointLight position={[1.4, -0.4, 1.2]} intensity={6} color="#ffa050" distance={6} />

        <group position={[0, 0, dolly * 4]}>
          {/* painted sky backdrop */}
          <mesh position={[0, 2, -18]}>
            <planeGeometry args={[60, 40]} />
            <meshBasicMaterial map={sky} />
          </mesh>

          {/* ground */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, -6]}>
            <planeGeometry args={[40, 40]} />
            <meshStandardMaterial color="#a08a6e" map={stoneC} />
          </mesh>

          {/* buildings */}
          {buildings.map((b, i) => (
            <group key={i}>
              <mesh position={[b.x, b.h / 2 - 1.6, b.z]}>
                <boxGeometry args={[2.4, b.h, 2.2]} />
                <meshStandardMaterial map={stones[i % 3]} color={b.c} />
              </mesh>
              {/* ink outline: slightly larger back-face hull in near-black */}
              <mesh position={[b.x, b.h / 2 - 1.6, b.z]} scale={1.035}>
                <boxGeometry args={[2.4, b.h, 2.2]} />
                <meshBasicMaterial color="#0b0a0c" side={BackSide} />
              </mesh>
              {/* lit window with flicker */}
              <mesh position={[b.x, b.h * 0.35 - 1.2, b.z + 1.11]}>
                <boxGeometry args={[0.5, 0.7, 0.05]} />
                <meshStandardMaterial
                  color="#2b2a3a"
                  emissive="#ffb060"
                  emissiveIntensity={0.7 + Math.sin(frame / 5 + i) * 0.25}
                />
              </mesh>
            </group>
          ))}

          {/* columns */}
          {[-1.9, 1.9].map((x, i) => (
            <mesh key={i} position={[x, -0.2, -2.2]}>
              <cylinderGeometry args={[0.22, 0.26, 3.6, 16]} />
              <meshStandardMaterial color="#e8e0cf" />
            </mesh>
          ))}

          {/* lantern glow + drifting smoke */}
          <mesh position={[1.4, -0.4, 1.2]}>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshStandardMaterial color="#ffd080" emissive="#ffb060" emissiveIntensity={2} />
          </mesh>
          {[0, 1, 2].map((i) => {
            const t = ((frame + i * 25) % 75) / 75;
            return (
              <mesh key={i} position={[1.4 + Math.sin(t * 6) * 0.08, -0.3 + t * 2.2, 1.2]} scale={0.6 + t * 0.6}>
                <sphereGeometry args={[0.12, 12, 12]} />
                <meshStandardMaterial color="#ffffff" transparent opacity={0.25 * (1 - t)} />
              </mesh>
            );
          })}

          {/* characters: billboarded 2D cards */}
          <mesh position={[-0.7, -0.1 + bob, 0.6]}>
            <planeGeometry args={[1.6, 2.67]} />
            <meshBasicMaterial map={romulus} transparent alphaTest={0.05} side={DoubleSide} />
          </mesh>
          <mesh position={[1.1, -0.05 + bob, 0.2]}>
            <planeGeometry args={[1.6, 2.67]} />
            <meshBasicMaterial map={odoacer} transparent alphaTest={0.05} side={DoubleSide} />
          </mesh>
          <mesh position={[2.6, -0.05 + bob, 0.9]}>
            <planeGeometry args={[1.6, 2.67]} />
            <meshBasicMaterial map={orestes} transparent alphaTest={0.05} side={DoubleSide} />
          </mesh>
        </group>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
