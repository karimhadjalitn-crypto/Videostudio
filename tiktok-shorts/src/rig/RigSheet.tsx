import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Anim, ANIMS, DESIGNS, Expr, EXPR, Design, animate, drawRig} from './rig';

// Contact sheet for the rig check: 6 designs x 8 expressions, then 8 animations of one design.
const EXPRS: Expr[] = ['neutral', 'joy', 'sad', 'angry', 'surprised', 'worried', 'smug', 'bored'];

const Cell = ({design, draw, label}: {design: Design; draw: (c: HTMLCanvasElement) => void; label: string}) => (
  <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
    <canvas
      width={300}
      height={500}
      style={{width: 150, height: 250, background: '#ece9f2'}}
      ref={(c) => c && draw(c)}
    />
    <div style={{fontFamily: 'Arial', fontSize: 14, color: '#ddd', marginTop: 4}}>
      {design.name} · {label}
    </div>
  </div>
);

const drawAt = (d: Design, p: ReturnType<typeof animate>) => (c: HTMLCanvasElement) => {
  const ctx = c.getContext('2d');
  if (ctx) drawRig(ctx, d, p);
};

export const RigSheet: React.FC = () => {
  const A = DESIGNS[0];
  return (
    <AbsoluteFill style={{background: '#1b1b22', padding: 16}}>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(8, 190px)', gap: 8}}>
        {DESIGNS.flatMap((d) =>
          EXPRS.map((e) => (
            <Cell key={d.name + e} design={d} label={e} draw={drawAt(d, animate('idle', EXPR[e], 0))} />
          )),
        )}
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(8, 190px)', gap: 8, marginTop: 18}}>
        {ANIMS.map((a: Anim) => (
          <Cell key={a} design={A} label={a} draw={drawAt(A, animate(a, EXPR.neutral, 0.45))} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
