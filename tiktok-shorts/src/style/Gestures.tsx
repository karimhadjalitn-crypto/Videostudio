import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {StickFigure} from './Stick';
import {HANDS, Pose, sequence} from './acting';
import {RoomScene} from './Room';
import {speakerLook, listenerLook, smugLook, poseAt} from './Acting';

// Gesture reel: eight gestures per figure, 2.5 s each. Arms travel with easing and the hands follow a
// moment late. Face cues go with the gesture, so the body and the face say the same thing.
// Camera: wide shot of the three, a slow push-in, then a close-up on the speaker's hands.

const HOLD = 2.5;

const G: Record<string, Partial<Pose>> = {
  rest: {},
  // explains: open palm raised in front of the chest, slight lean, a listening face
  explain: {mouth: 0.3, brow: [0.3, 0], hands: [[-0.42, 0.98], [0.45, 1.95]], fingers: [HANDS.relaxed, HANDS.open]},
  // points to the side: arm out and up, index finger extended, head turns towards the point
  point: {brow: [0.4, 0.2], mouth: 0, yaw: 0.25, gaze: [0.6, 0], hands: [[-0.42, 0.98], [1.0, 1.55]], fingers: [HANDS.relaxed, HANDS.point]},
  // fist pump: effort, flushed, brows down
  fist: {brow: [-0.3, 0.6], mouth: -0.2, flush: 0.3, lean: 0.06, hands: [[-0.42, 0.98], [0.55, 2.3]], fingers: [HANDS.relaxed, HANDS.fist]},
  // shrug: both hands out at chest height, open, head tilts
  shrug: {brow: [0.5, 0], mouth: -0.1, tilt: 0.1, hands: [[-0.6, 1.25], [0.6, 1.25]], fingers: [HANDS.open, HANDS.open]},
  // peace sign: relaxed smile, squinting
  peace: {mouth: 0.8, squint: 0.5, open: 0.1, hands: [[-0.42, 0.98], [0.5, 2.0]], fingers: [HANDS.relaxed, HANDS.peace]},
  // thumbs up: a bobbing, pleased nod
  thumbsUp: {mouth: 0.9, open: 0.2, squint: 0.5, bob: 0.5, hands: [[-0.42, 0.98], [0.45, 1.9]], fingers: [HANDS.relaxed, HANDS.thumbsUp]},
  // hands on hips, smug
  hips: {mouth: 0.5, lid: [0.3, 0.3], asym: 0.5, hands: [[-0.55, 1.3], [0.55, 1.3]], fingers: [HANDS.relaxed, HANDS.relaxed]},
  // facepalm: open hand to the forehead, embarrassed
  facepalm: {brow: [0.2, -0.9], mouth: -0.6, lid: [0.5, 0.5], tilt: -0.15, lean: 0.1, sweat: 0.5, hands: [[-0.42, 0.98], [0.2, 2.5]], fingers: [HANDS.relaxed, HANDS.open]},
};

const SPEAKER_KEYS = sequence([G.rest, G.explain, G.point, G.fist, G.shrug, G.peace, G.thumbsUp, G.hips], HOLD);
const LISTENER_KEYS = sequence([G.shrug, G.facepalm, G.thumbsUp, G.explain, G.point, G.rest, G.fist, G.peace], HOLD);
const SMUG_KEYS = sequence([G.hips, G.peace, G.point, G.shrug, G.explain, G.facepalm, G.fist, G.thumbsUp], HOLD);

// Same placement as the emotion reel.
const FIG_Z = 1.0;
const FIG_S = 0.55;
const SPEAKER_X = -1.45;

const GestureFigures = ({frame}: {frame: number}) => {
  const t = frame / 30;
  return (
    <group position={[0, 0, FIG_Z]} scale={FIG_S}>
      <StickFigure look={speakerLook} x={SPEAKER_X} pose={poseAt(SPEAKER_KEYS, t, 0)} />
      <StickFigure look={listenerLook} x={0} pose={poseAt(LISTENER_KEYS, t, 1)} />
      <StickFigure look={smugLook} x={1.45} pose={poseAt(SMUG_KEYS, t, 2)} />
    </group>
  );
};

const ease = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// Camera as narrator. 0-6 s: wide, the three of them. 6-14 s: slow push-in. 14-20 s: close-up on the speaker.
const GestureCam = ({frame}: {frame: number}) => {
  const {camera} = useThree();
  const t = frame / 30;
  const k1 = ease((t - 6) / 8);
  const k2 = ease((t - 14) / 6);
  // the close-up is framed on the upper body, so the hands stay in the picture
  const zWide = lerp(6.3, 5.6, k1);
  const x = lerp(0, SPEAKER_X * FIG_S, k2);
  const y = lerp(1.6, 1.45, k2);
  const z = lerp(zWide, 3.0, k2);
  camera.position.set(x, y, z);
  camera.lookAt(x, lerp(1.6, 1.35, k2), 1.0);
  return null;
};

export const StyleGestures = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#1e1510'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{position: [0, 1.6, 6.3], fov: 50}}>
        <GestureCam frame={frame} />
        <RoomScene f={frame} />
        <GestureFigures frame={frame} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
