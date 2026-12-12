import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {StickFigure, StickLook} from './Stick';
import {Key, sample, blinkAt, Pose} from './acting';
import {RoomScene} from './Room';

// Three characters in one exchange, 8 seconds at 30 fps. The characters are 2D drawings in a 3D world.
// Gesture and facial acting are keyed, eased and blinked, so motion is continuous frame to frame.

const level = (state: any) => {
  const c = state.camera;
  c.lookAt(c.position.x, c.position.y, c.position.z - 1);
};

export const speakerLook: StickLook ={garment: 'jacket', knit: '#2e4a6a', accent: '#e0b040', hat: 'cap', hatColor: '#1f2a44', moustache: true, badge: true};
export const listenerLook: StickLook ={garment: 'vest', knit: '#e8862a', accent: '#d7dde2', hat: 'beanie', hatColor: '#7a3f22', glasses: true};
export const smugLook: StickLook ={garment: 'knit', pattern: 'fairisle', knit: '#8a2e2e', accent: '#f0e2c0', hat: 'fedora', hatColor: '#2a2420', chain: true};

// hands: [left, right] as [x, y]; x from the body's centre line, y height in figure units.
// speaker: explains with a raised hand, points out, a flat-palm beat, then settles
const SPEAKER: Key[] = [
  {t: 0, p: {}},
  {t: 0.9, p: {brow: [0.4, 0.1], mouth: 0.3, open: 0.35, gaze: [0.2, 0], yaw: 0.2, hands: [[-0.4, 0.86], [0.9, 2.1]]}},
  {t: 2.2, p: {mouth: -0.2, open: 0.6, brow: [-0.1, 0.3], hands: [[-0.4, 0.86], [0.6, 2.35]]}},
  {t: 3.4, p: {brow: [-0.3, 0.9], mouth: -0.7, open: 0.1, gaze: [0.5, 0], hands: [[-0.4, 0.86], [1.0, 1.7]]}},
  {t: 4.4, p: {brow: [0.5, -0.2], mouth: 0.6, open: 0.5, gaze: [-0.3, 0.1], lean: 0.06, hands: [[-0.6, 1.5], [0.6, 1.6]]}},
  {t: 5.8, p: {brow: [0.2, -0.1], mouth: 0.9, open: 0.45, lean: 0.06, hands: [[-0.55, 1.45], [0.75, 1.9]]}},
  {t: 7.2, p: {brow: [0, 0], mouth: 0.4, open: 0.15, lean: 0, yaw: 0.1, hands: [[-0.4, 0.86], [0.4, 0.86]]}},
  {t: 8, p: {}},
];

// listener: startled, laughs, doubts, then shrugs with both palms out
const LISTENER: Key[] = [
  {t: 0, p: {}},
  {t: 1.2, p: {brow: [0.9, -0.2], lid: [-0.4, -0.4], mouth: 0, open: 0.55, hands: [[-0.6, 2.1], [0.6, 2.1]]}},
  {t: 2.6, p: {brow: [0.2, 0], lid: [0.8, 0.8], mouth: 1, open: 0.8, yaw: -0.15, tilt: -0.08, hands: [[-0.7, 2.25], [0.7, 2.25]]}},
  {t: 4.0, p: {brow: [0.3, 0.6], lid: [0.2, 0.5], mouth: -0.4, open: 0, yaw: 0.2, tilt: 0.1, hands: [[-0.4, 0.86], [0.4, 0.86]]}},
  {t: 5.4, p: {brow: [0.7, -0.3], lid: [-0.1, -0.1], mouth: -0.5, open: 0.1, yaw: 0, tilt: 0.12, hands: [[-0.85, 1.75], [0.85, 1.75]]}},
  {t: 6.8, p: {brow: [0, 0], mouth: 0.2, open: 0.1, yaw: 0, tilt: 0, hands: [[-0.4, 0.86], [0.4, 0.86]]}},
  {t: 8, p: {}},
];

// smug: hands on hips, smirks, raises a brow, tips the hat, settles back
const SMUG: Key[] = [
  {t: 0, p: {lid: [0.5, 0.5], mouth: 0.6, hands: [[-0.55, 1.3], [0.55, 1.3]]}},
  {t: 2.5, p: {lid: [0.6, 0.2], mouth: 0.9, open: 0, yaw: -0.2, lean: 0.08}},
  {t: 3.8, p: {brow: [0.6, 0.3], lid: [0.1, 0.1], mouth: 0.5, open: 0, yaw: -0.25, lean: 0.04, hands: [[-0.55, 1.3], [0.3, 2.85]]}},
  {t: 5.4, p: {brow: [0, 0], lid: [0.4, 0.4], mouth: 0.8, open: 0.1, yaw: -0.1, tilt: 0.1, lean: 0.04, hands: [[-0.55, 1.3], [0.4, 2.6]]}},
  {t: 7, p: {lid: [0.5, 0.5], mouth: 0.6, open: 0, yaw: 0, tilt: 0, lean: 0, hands: [[-0.55, 1.3], [0.55, 1.3]]}},
  {t: 8, p: {}},
];

// seed shifts the idle motion per figure, so the three never move in step.
export const poseAt = (keys: Key[], t: number, seed = 0): Pose => {
  const body = sample(keys, t);
  const head = sample(keys, Math.max(0, t - 0.12));
  const b = blinkAt(t);
  // idle life: the gaze drifts slowly and the torso breathes
  const dgx = 0.05 * Math.sin(t * 0.7 + seed);
  const dgy = 0.03 * Math.sin(t * 0.5 + seed * 2);
  const w = 2 * Math.PI;
  // while an emotion holds, it keeps moving: the head bobs, the lip trembles, the eyes jitter
  const bobT = body.bob * 0.09 * Math.sin(w * 2.2 * t + seed);
  const quiverT = body.quiver * 0.1 * Math.sin(w * 6.5 * t + seed);
  const shakeX = body.shake * 0.05 * Math.sin(w * 9 * t + seed);
  const shakeY = body.shake * 0.03 * Math.sin(w * 7 * t + seed * 3);
  // the hands follow the body a moment late, as a real arm does; they also drift a little with the breath
  const hl = sample(keys, Math.max(0, t - 0.1));
  const hw = 0.012 * Math.sin(w * 0.8 * t + seed);
  const hands: [[number, number], [number, number]] = [
    [hl.hands[0][0], hl.hands[0][1] + hw],
    [hl.hands[1][0], hl.hands[1][1] - hw],
  ];
  return {
    ...body,
    lid: [Math.max(body.lid[0], b), Math.max(body.lid[1], b)],
    yaw: head.yaw,
    tilt: head.tilt + bobT,
    gaze: [body.gaze[0] + dgx + shakeX, body.gaze[1] + dgy + shakeY],
    mouth: Math.max(-1, Math.min(1, body.mouth + quiverT)),
    lean: body.lean + 0.01 * Math.sin(t * 2.1 + seed),
    hands,
    fingers: hl.fingers,
    time: t,
  };
};

// Figures stand in the room: drawn at 3.25 units, so scaled to about 1.6 m, a little in front of the back wall.
const FIG_Z = 1.0;
const FIG_S = 0.55;

export const ActingFigures = ({frame}: {frame: number}) => {
  const t = frame / 30;
  return (
    <group position={[0, 0, FIG_Z]} scale={FIG_S}>
      <StickFigure look={speakerLook} x={-1.7} pose={poseAt(SPEAKER, t)} />
      <StickFigure look={listenerLook} x={0} pose={poseAt(LISTENER, t, 1)} />
      <StickFigure look={smugLook} x={1.7} pose={poseAt(SMUG, t, 2)} />
    </group>
  );
};

// Camera as narrator: the whole room first, then a slow dolly in to the three figures so the clothing reads.
// Frames 0-90: whole room. Frames 90-150: dolly in (smootherstep). Then hold on the figures.
const ease = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const lerp3 = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);

const CameraRig = ({frame}: {frame: number}) => {
  const {camera} = useThree();
  const k = ease((frame - 90) / 60);
  const pos = lerp3([0, 1.7, 8.6], [0, 1.5, 5.8], k);
  const target = lerp3([0, 1.5, -1], [0, 1.6, 1.0], k);
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.lookAt(target[0], target[1], target[2]);
  return null;
};

export const StyleActing = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#1e1510'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{position: [0, 1.7, 8.6], fov: 58}}>
        <CameraRig frame={frame} />
        <RoomScene f={frame} />
        <ActingFigures frame={frame} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
