import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Figure, Look} from './Figure';
import {Key, sample, blinkAt, Pose} from './acting';

// Three people in one exchange, 8 seconds at 30 fps. Gesture and facial acting are keyed,
// eased and blinked, so motion is continuous frame to frame.

const level = (state: any) => {
  const c = state.camera;
  c.lookAt(c.position.x, c.position.y, c.position.z - 1);
};

const speakerLook: Look = {coat: '#2e4a6a', trousers: '#1f2430', dark: '#c9a13a', hat: 'cap', hatColor: '#1f2a44', shoe: '#120d0a', badge: true, epaulettes: true};
const listenerLook: Look = {coat: '#f08a20', trousers: '#2a2a33', dark: '#2a2420', hat: 'helmet', hatColor: '#f2c230', hair: '#c26a2a', shoe: '#1a1210'};
const smugLook: Look = {coat: '#6b4a3a', trousers: '#2a241e', dark: '#1a1410', hat: 'fedora', hatColor: '#2a2420', shoe: '#0e0a08', chain: true, lapels: true};

// speaker: explains with a raised hand, points out, a flat-palm beat, then settles
const SPEAKER: Key[] = [
  {t: 0, p: {}},
  {t: 0.9, p: {brow: [0.4, 0.1], mouth: 0.3, open: 0.35, gaze: [0.2, 0], yaw: 0.2, hands: [[0.04, 1.2], [0.3, 1.5]]}},
  {t: 2.2, p: {mouth: -0.2, open: 0.6, brow: [-0.1, 0.3], hands: [[0.04, 1.2], [0.55, 1.6]]}},
  {t: 3.4, p: {brow: [-0.3, 0.9], mouth: -0.7, open: 0.1, gaze: [0.5, 0], hands: [[0.04, 1.2], [0.8, 1.9]]}},
  {t: 4.4, p: {brow: [0.5, -0.2], mouth: 0.6, open: 0.5, gaze: [-0.3, 0.1], lean: 0.06, hands: [[0.35, 1.25], [0.4, 1.4]]}},
  {t: 5.8, p: {brow: [0.2, -0.1], mouth: 0.9, open: 0.45, lean: 0.06, hands: [[0.2, 1.35], [0.45, 1.55]]}},
  {t: 7.2, p: {brow: [0, 0], mouth: 0.4, open: 0.15, lean: 0, yaw: 0.1, hands: [[0.04, 1.2], [0.04, 1.2]]}},
  {t: 8, p: {}},
];

// listener: startled, laughs, doubts, then shrugs with both palms out
const LISTENER: Key[] = [
  {t: 0, p: {}},
  {t: 1.2, p: {brow: [0.9, -0.2], lid: [-0.4, -0.4], mouth: 0, open: 0.55, hands: [[-0.05, 1.35], [0.05, 1.35]]}},
  {t: 2.6, p: {brow: [0.2, 0], lid: [0.8, 0.8], mouth: 1, open: 0.8, yaw: -0.15, tilt: -0.08, hands: [[-0.1, 1.5], [0.1, 1.5]]}},
  {t: 4.0, p: {brow: [0.3, 0.6], lid: [0.2, 0.5], mouth: -0.4, open: 0, yaw: 0.2, tilt: 0.1, hands: [[0.04, 1.2], [0.04, 1.2]]}},
  {t: 5.4, p: {brow: [0.7, -0.3], lid: [-0.1, -0.1], mouth: -0.5, open: 0.1, yaw: 0, tilt: 0.12, hands: [[-0.25, 1.25], [0.25, 1.25]]}},
  {t: 6.8, p: {brow: [0, 0], mouth: 0.2, open: 0.1, yaw: 0, tilt: 0, hands: [[0.04, 1.2], [0.04, 1.2]]}},
  {t: 8, p: {}},
];

// smug: hands on hips, smirks, raises a brow, tips the hat, settles back
const SMUG: Key[] = [
  {t: 0, p: {lid: [0.5, 0.5], mouth: 0.6, hands: [[0.08, 1.02], [0.08, 1.02]]}},
  {t: 2.5, p: {lid: [0.6, 0.2], mouth: 0.9, open: 0, yaw: -0.2, lean: 0.08}},
  {t: 3.8, p: {brow: [0.6, 0.3], lid: [0.1, 0.1], mouth: 0.5, open: 0, yaw: -0.25, lean: 0.04, hands: [[0.08, 1.02], [0.3, 1.45]]}},
  {t: 5.4, p: {brow: [0, 0], lid: [0.4, 0.4], mouth: 0.8, open: 0.1, yaw: -0.1, tilt: 0.1, lean: 0.04, hands: [[0.08, 1.02], [0.12, 1.3]]}},
  {t: 7, p: {lid: [0.5, 0.5], mouth: 0.6, open: 0, yaw: 0, tilt: 0, lean: 0, hands: [[0.08, 1.02], [0.08, 1.02]]}},
  {t: 8, p: {}},
];

const poseAt = (keys: Key[], t: number): Pose => {
  const body = sample(keys, t);
  const head = sample(keys, Math.max(0, t - 0.12));
  const b = blinkAt(t);
  return {...body, lid: [Math.max(body.lid[0], b), Math.max(body.lid[1], b)], yaw: head.yaw, tilt: head.tilt};
};

export const ActingScene = ({frame}: {frame: number}) => {
  const t = frame / 30;
  return (
    <>
      <hemisphereLight args={['#fff4e2', '#5a3d2a', 0.9]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 6, 5]} intensity={1.5} color="#ffd6a0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} shadow-camera-far={30} shadow-bias={-0.0008} shadow-normalBias={0.03} />
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#8a5a36" />
      </mesh>
      <Figure look={speakerLook} x={-1.45} z={0} ry={0.25} pose={poseAt(SPEAKER, t)} />
      <Figure look={listenerLook} x={0} z={0} pose={poseAt(LISTENER, t)} />
      <Figure look={smugLook} x={1.45} z={0} ry={-0.25} pose={poseAt(SMUG, t)} />
    </>
  );
};

export const StyleActing = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#1c1410'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 1.75, 10.8], fov: 40}}>
        <ActingScene frame={frame} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
