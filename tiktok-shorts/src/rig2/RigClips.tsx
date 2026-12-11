import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ClipName, sample, BODY} from './pose';
import {drawPose, drawShadow} from './draw';

// Phase 3 test clips for body B: walk (10 s), react (8 s), talk (8 s).
// Plain backdrop on purpose: the room comes in Phase 4.
const UP = 260; // pixels per head height
const CX = 540;
const GROUND = 1500;
const W = 1080;
const H = 1920;

const drawBackdrop = (g: CanvasRenderingContext2D, scrollPx: number) => {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#d9d0c4';
  g.fillRect(0, 0, W, GROUND);
  g.fillStyle = '#8a6a4a';
  g.fillRect(0, GROUND, W, H - GROUND);
  // floorboards scroll with the walk (camera follows the character)
  g.strokeStyle = 'rgba(40,25,15,0.55)';
  g.lineWidth = 3;
  const spacing = 180;
  const off = ((scrollPx % spacing) + spacing) % spacing;
  for (let x = -spacing + off; x < W + spacing; x += spacing) {
    g.beginPath();
    g.moveTo(x, GROUND);
    g.lineTo(x - 40, H);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, GROUND);
  g.lineTo(W, GROUND);
  g.lineWidth = 6;
  g.strokeStyle = '#3a2716';
  g.stroke();
};

const ClipCanvas: React.FC<{clip: ClipName}> = ({clip}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  return (
    <AbsoluteFill style={{background: '#d9d0c4'}}>
      <canvas
        width={W}
        height={H}
        style={{width: W, height: H}}
        ref={(c) => {
          const g = c?.getContext('2d');
          if (!c || !g) return;
          const pose = sample(clip, t);
          drawBackdrop(g, clip === 'walk' ? pose.worldX * UP : 0);
          g.setTransform(UP, 0, 0, -UP, CX, GROUND);
          drawShadow(g);
          drawPose(g, pose);
          g.setTransform(1, 0, 0, 1, 0, 0);
        }}
      />
    </AbsoluteFill>
  );
};

export const RigWalk: React.FC = () => <ClipCanvas clip="walk" />;
export const RigReact: React.FC = () => <ClipCanvas clip="react" />;
export const RigTalk: React.FC = () => <ClipCanvas clip="talk" />;

export const CLIP_FRAMES: Record<ClipName, number> = {walk: 300, react: 240, talk: 240};
export const CLIP_BODY_UNITS = BODY;
