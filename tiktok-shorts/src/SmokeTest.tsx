import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';

export const SmokeTest: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#3e7fd2'}}>
      <ThreeCanvas width={1080} height={1920} camera={{position: [0, 0, 5], fov: 50}}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[2, 3, 4]} intensity={1.2} />
        <mesh rotation={[frame * 0.05, frame * 0.08, 0]}>
          <boxGeometry args={[1.5, 1.5, 1.5]} />
          <meshStandardMaterial color="#e8b04a" />
        </mesh>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
