import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {StickFigure} from './Stick';
import {Emotion, emotionTimeline} from './acting';
import {RoomScene} from './Room';
import {speakerLook, listenerLook, smugLook, poseAt} from './Acting';

// Emotion reel: all 16 emotions, each held for 1.5 s, on all three figures.
// The figures are offset in the list, so at any moment the three show three different emotions.
// Close camera on the faces, so the brows, lids, mouth and the added cues (sweat, vein, tears) read.

const ORDER: Emotion[] = [
  'neutral', 'happy', 'laugh', 'smug', 'contempt', 'proud', 'angry', 'sad',
  'worried', 'shame', 'embarrassed', 'disgust', 'confused', 'bored', 'scared', 'surprised',
];
const HOLD = 1.5;
const rotate = (list: Emotion[], by: number) => list.slice(by).concat(list.slice(0, by));

const SPEAKER_KEYS = emotionTimeline(rotate(ORDER, 0), HOLD);
const LISTENER_KEYS = emotionTimeline(rotate(ORDER, 5), HOLD);
const SMUG_KEYS = emotionTimeline(rotate(ORDER, 10), HOLD);

// Same figure placement as the acting scene, so the room and the figures stay consistent.
const FIG_Z = 1.0;
const FIG_S = 0.55;

const FaceCam = () => {
  const {camera} = useThree();
  camera.position.set(0, 1.5, 6.3);
  camera.lookAt(0, 1.6, 1.0);
  return null;
};

const EmotionFigures = ({frame}: {frame: number}) => {
  const t = frame / 30;
  return (
    <group position={[0, 0, FIG_Z]} scale={FIG_S}>
      <StickFigure look={speakerLook} x={-1.45} pose={poseAt(SPEAKER_KEYS, t, 0)} />
      <StickFigure look={listenerLook} x={0} pose={poseAt(LISTENER_KEYS, t, 1)} />
      <StickFigure look={smugLook} x={1.45} pose={poseAt(SMUG_KEYS, t, 2)} />
    </group>
  );
};

export const StyleEmotions = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#1e1510'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{position: [0, 1.5, 6.3], fov: 50}}>
        <FaceCam />
        <RoomScene f={frame} />
        <EmotionFigures frame={frame} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
