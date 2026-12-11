import React from 'react';
import {AbsoluteFill} from 'remotion';
import {drawTurnaround, TURNAROUND_SIZE} from './turnaround';

// Still composition for the three body proposals (Phase 2).
export const TurnaroundSheet: React.FC = () => (
  <AbsoluteFill style={{background: '#e9e6ee'}}>
    <canvas
      width={TURNAROUND_SIZE.width}
      height={TURNAROUND_SIZE.height}
      style={{width: TURNAROUND_SIZE.width, height: TURNAROUND_SIZE.height}}
      ref={(c) => {
        const ctx = c?.getContext('2d');
        if (c && ctx) drawTurnaround(ctx);
      }}
    />
  </AbsoluteFill>
);
