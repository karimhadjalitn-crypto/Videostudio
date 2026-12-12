import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Figure, Look} from './Figure';

// Costume probe: three distinct people in full figure, so the figure look can be judged on its own.
// Same rig, different costume and expression. Units: head = 1.

const level = (state: any) => {
  const c = state.camera;
  c.lookAt(c.position.x, c.position.y, c.position.z - 1);
};

const people: {x: number; look: Look}[] = [
  {x: -1.45, look: {coat: '#2e4a6a', trousers: '#1f2430', dark: '#c9a13a', expr: 'angry', hat: 'cap', hatColor: '#1f2a44', shoe: '#120d0a', badge: true, epaulettes: true, pose: 'stand'}},
  {x: 0, look: {coat: '#f08a20', trousers: '#2a2a33', dark: '#2a2420', expr: 'laugh', hat: 'helmet', hatColor: '#f2c230', hair: '#c26a2a', shoe: '#1a1210', pose: 'hips'}},
  {x: 1.45, look: {coat: '#6b4a3a', trousers: '#2a241e', dark: '#1a1410', expr: 'smug', hat: 'fedora', hatColor: '#2a2420', shoe: '#0e0a08', arm: 'point', chain: true, lapels: true, pose: 'lean'}},
];

export const StyleFigures = () => (
  <AbsoluteFill style={{background: '#1c1410'}}>
    <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 1.75, 10.8], fov: 40}}>
      <hemisphereLight args={['#fff4e2', '#5a3d2a', 0.9]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 6, 5]} intensity={1.5} color="#ffd6a0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} shadow-camera-far={30} shadow-bias={-0.0008} shadow-normalBias={0.03} />
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#8a5a36" />
      </mesh>
      {people.map((p, i) => (
        <Figure key={i} look={p.look} x={p.x} z={0} ry={i === 0 ? 0.2 : i === 2 ? -0.2 : 0} />
      ))}
    </ThreeCanvas>
  </AbsoluteFill>
);
