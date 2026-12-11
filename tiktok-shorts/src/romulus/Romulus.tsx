import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {SCENES} from './scenes';
import {SCENE_FRAMES, CHUNKS, FPS} from './data';

const Subtitles = ({frame}: {frame: number}) => {
  const t = frame / FPS;
  const ch = CHUNKS.find((c) => t >= c.start - 0.05 && t < c.end + 0.3);
  if (!ch) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 60,
        right: 60,
        bottom: 300,
        textAlign: 'center',
        fontFamily: '"Inter Display", Arial, sans-serif',
        fontWeight: 900,
        fontSize: 92,
        lineHeight: 1.12,
        textTransform: 'uppercase',
        letterSpacing: 1,
      }}
    >
      {ch.words.map((w, i) => {
        const active = t >= w.start && t < w.end + 0.05;
        return (
          <span
            key={i}
            style={{
              color: active ? '#ffd23a' : '#ffffff',
              WebkitTextStroke: '14px #0b0a0c',
              paintOrder: 'stroke fill',
              marginRight: 22,
              display: 'inline-block',
            }}
          >
            {w.word.replace(/[.?!,]$/, '')}
          </span>
        );
      })}
    </div>
  );
};

export const Romulus: React.FC = () => {
  const frame = useCurrentFrame();
  let idx = SCENE_FRAMES.findIndex(([a, b]) => frame >= a && frame < b);
  if (idx < 0) idx = SCENES.length - 1;
  const [a, b] = SCENE_FRAMES[idx];
  const f = frame - a;
  const d = Math.max(1, b - a);
  const t = Math.min(1, f / d);
  const scene = SCENES[idx];
  const [dx, dy, dz, yaw] = scene.cam(t);
  const Comp = scene.Comp;

  // fade to black at the very end
  const fade = interpolate(frame, [2280, 2330], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <AbsoluteFill style={{background: '#0b0a0c'}}>
      <ThreeCanvas width={1080} height={1920} camera={{position: [0, 0.6, 7], fov: 45}}>
        {/* the camera moves relative to the world, so the world moves the opposite way */}
        <group position={[-dx, -dy, -dz]} rotation={[0, -yaw, 0]}>
          <Comp f={f} t={t} />
        </group>
      </ThreeCanvas>
      <Subtitles frame={frame} />
      <AbsoluteFill style={{background: '#0b0a0c', opacity: fade}} />
      <Audio src={staticFile('romulus/voice.mp3')} />
      <Audio src={staticFile('romulus/ambient.wav')} volume={0.45} />
    </AbsoluteFill>
  );
};
