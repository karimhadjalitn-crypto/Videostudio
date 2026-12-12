import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {Object3D} from 'three';
import {Inked} from './parts';
import {StickFigure, StickLook} from './Stick';
import {poseAt, speakerLook, smugLook} from './Acting';
import {Key} from './acting';

// Throne hall for the council and the crown scenes: a Roman palace room, not an office.
// Units: metres. Stone floor, two rows of columns, a back wall with a window and red drapes,
// a gold throne. Nothing in the room is text.

// The young emperor: a plain purple tunic and gold trim. No hi-vis vest, no cap.
export const romulusLook: StickLook = {garment: 'knit', knit: '#6a3a8a', accent: '#e0b040', hat: 'none', hatColor: '#000000'};

const B = ({p, s, c, r = [0, 0, 0]}: {p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number]}) => (
  <Inked geo={<boxGeometry args={s} />} color={c} pos={p} rot={r} ink={1.03} />
);
const Col = ({x, z}: {x: number; z: number}) => (
  <group>
    <Inked geo={<cylinderGeometry args={[0.3, 0.34, 5.6, 18]} />} color="#e8dcc0" pos={[x, 2.8, z]} ink={1.03} />
    <B p={[x, 0.12, z]} s={[0.86, 0.24, 0.86]} c="#d8c9a6" />
    <B p={[x, 5.7, z]} s={[0.86, 0.3, 0.86]} c="#d8c9a6" />
  </group>
);

const SunLight = () => {
  const tgt = useMemo(() => new Object3D(), []);
  return (
    <>
      <primitive object={tgt} position={[0, 1.2, -2]} />
      <directionalLight
        position={[-4, 9, 5]}
        intensity={2.0}
        color="#fff0d6"
        target={tgt}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-far={40}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
      />
      <hemisphereLight args={['#f4e6d0', '#5a4a3a']} intensity={0.7} />
    </>
  );
};

const HallCam = () => {
  const {camera} = useThree();
  camera.position.set(0, 2.0, 8.6);
  camera.lookAt(0, 2.2, -2.0);
  return null;
};

const HallRoom = () => (
  <group>
    {/* stone floor in large slabs, alternating tones */}
    {[-2, -1, 0, 1, 2].map((ix) =>
      [-2, -1, 0, 1, 2, 3].map((iz) => (
        <B key={`${ix}-${iz}`} p={[ix * 2.2, -0.05, iz * 2.2 - 1]} s={[2.2, 0.1, 2.2]} c={(ix + iz) % 2 ? '#bfae90' : '#a99a7e'} />
      )),
    )}
    {/* back wall, side walls, ceiling */}
    <B p={[0, 3.5, -6]} s={[16, 7, 0.4]} c="#e2d3b4" />
    <B p={[-7, 3.5, 0]} s={[0.4, 7, 22]} c="#dccdab" />
    <B p={[7, 3.5, 0]} s={[0.4, 7, 22]} c="#dccdab" />
    {/* ceiling: unlit colour, so the shadow map cannot speckle it */}
    <mesh position={[0, 7.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[14, 22]} />
      <meshBasicMaterial color="#b8a382" />
    </mesh>
    {/* window in the back wall, light comes in from here */}
    <B p={[0, 3.2, -5.78]} s={[1.6, 2.6, 0.1]} c="#a9c8d8" />
    <B p={[0, 3.2, -5.7]} s={[1.9, 2.9, 0.05]} c="#6a5a48" />
    {/* red drapes either side of the window */}
    <B p={[-2.4, 3.2, -5.6]} s={[1.0, 4.8, 0.12]} c="#9e2a36" />
    <B p={[2.4, 3.2, -5.6]} s={[1.0, 4.8, 0.12]} c="#9e2a36" />
    {/* columns in two rows */}
    {[-4.2, -2.4].map((z) => (
      <React.Fragment key={z}>
        <Col x={-2.1} z={z} />
        <Col x={2.1} z={z} />
      </React.Fragment>
    ))}
    {/* throne on a low dais */}
    <B p={[0, 0.12, -4.4]} s={[3.2, 0.24, 2.4]} c="#8a6a4a" />
    <B p={[0, 0.5, -4.6]} s={[1.3, 0.5, 1.1]} c="#c9a040" />
    <B p={[0, 1.7, -5.05]} s={[1.3, 2.0, 0.22]} c="#c9a040" />
    {/* wall hangings: plain colour, no text */}
    <B p={[-6.78, 3.4, -1.5]} s={[0.06, 2.6, 1.2]} c="#2e4a6a" />
    <B p={[6.78, 3.4, -1.5]} s={[0.06, 2.6, 1.2]} c="#2e4a6a" />
  </group>
);

const Actors = () => {
  const stand = (x: number, _z: number): Key[] => [{t: 0, p: {lean: 0.02, hands: [[-0.42, 0.98], [0.42, 0.98]]}}];
  return (
    <>
      <group position={[-1.5, 0, 0.6]} scale={0.55}>
        <StickFigure look={speakerLook} x={0} pose={poseAt(stand(0, 0), 0, 0)} />
      </group>
      <group position={[1.5, 0, 0.6]} scale={0.5}>
        <StickFigure look={romulusLook} x={0} pose={poseAt(stand(0, 0), 0, 1)} />
      </group>
      <group position={[0, 0, -1.8]} scale={0.55}>
        <StickFigure look={smugLook} x={0} pose={poseAt(stand(0, 0), 0, 2)} />
      </group>
    </>
  );
};

export const HallScene = () => (
  <>
    <HallCam />
    <SunLight />
    <HallRoom />
    <Actors />
  </>
);

// Still-only composition for review. Not in the film timeline.
export const StyleHallPreview = () => {
  useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#1e1510'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{position: [0, 2.0, 8.6], fov: 50}}>
        <HallScene />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
