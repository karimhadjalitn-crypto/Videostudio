import React from 'react';
import {DoubleSide} from 'three';
import {Block, Ground, Backdrop, City, Column, Card, Crown, Puffs, Dust, Birds, Lights} from './stage';
import {stoneTex} from './assets';

// Each scene gets: a light preset, a camera displacement function (t: 0..1 through the scene,
// returns [dx, dy, dz, yaw] of the camera relative to its base position), and its contents.
export type SceneDef = {
  light: string;
  cam: (t: number) => [number, number, number, number];
  Comp: React.FC<{f: number; t: number}>;
};

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// 0 — hook: Romulus alone in the hall
const S0: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="hall" f={f} />
    <Block p={[0, 1.5, -4]} s={[14, 6.5, 0.3]} map={stoneTex('hall', '#7d6a58', 21)} />
    <Block p={[-6.5, 1.5, -1]} s={[0.3, 6.5, 10]} map={stoneTex('hall2', '#6d5a48', 23)} />
    <Block p={[6.5, 1.5, -1]} s={[0.3, 6.5, 10]} map={stoneTex('hall2', '#6d5a48', 23)} />
    <Ground z={-1} color="#8a7258" />
    {/* throne */}
    <Block p={[0, -0.7, -3.2]} s={[1.7, 1.5, 0.9]} color="#c9a050" />
    <Block p={[0, 0.65, -3.5]} s={[1.7, 2.5, 0.35]} color="#c9a050" />
    <Puffs x={-2.4} y={0.4} z={-2} f={f} n={3} color="#ffb060" op={0.35} size={0.16} rise={1.6} />
    <Card name="romulus" x={0} z={0.6} f={f} bob={0.02} tint="#ffe2c0" />
  </>
);

// 1 — Ravenna at dusk
const S1: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="dusk" f={f} />
    <Backdrop tint="#ffe0c0" />
    <Ground z={-6} color="#9a8064" />
    <City />
    <Birds f={f} />
    <Dust x={0} y={-1.4} z={0} f={f} n={8} spread={6} />
  </>
);

// 2 — five centuries: colonnade and an arch
const S2: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="day" f={f} />
    <Backdrop tint="#fff0dc" />
    <Ground z={-6} color="#b8a88a" />
    {[-3, -2.2, -1.4].map((x, i) => (
      <Column key={'l' + i} x={x - 1.5} z={-2 - i * 0.6} h={3.8} />
    ))}
    {[1.4, 2.2, 3].map((x, i) => (
      <Column key={'r' + i} x={x + 1.5} z={-2 - i * 0.6} h={3.8} />
    ))}
    <Block p={[0, 1.6, -5]} s={[4.5, 0.5, 0.6]} color="#e8e0cf" />
    <Block p={[0, 0.8, -5]} s={[0.5, 2.6, 0.6]} color="#e8e0cf" />
  </>
);

// 3 — Germanic soldiers march in
const S3: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="dusk" f={f} />
    <Backdrop tint="#ffd0a8" />
    <Ground z={-6} color="#a48a64" />
    <City />
    {[-1.2, -0.4, 0.4, 1.2].map((x, i) => (
      <Card key={i} name={i % 2 ? 'soldierB' : 'soldierA'} x={x} y={-0.1} z={0.2 - (i % 2) * 0.4} f={f + i * 6} bob={0.05} s={0.8} />
    ))}
    <Dust x={0} y={-1.3} z={0.5} f={f} n={14} spread={6} color="#d8c0a0" />
  </>
);

// 4 — the promised land: Odoacer and the gold fields
const S4: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="gold" f={f} />
    <Backdrop tint="#ffc890" />
    {[0, 1, 2, 3].map((i) => (
      <mesh key={i} position={[0, -1.4, -6 - i * 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 1.2]} />
        <meshStandardMaterial color={i % 2 ? '#c99a40' : '#a8782c'} />
      </mesh>
    ))}
    <Card name="odoacer" x={0} y={-0.05} z={0.4} s={1.15} f={f} bob={0.035} tint="#ffe0b8" />
  </>
);

// 5 — Odoacer marches on the city
const S5: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="dusk" f={f} />
    <Backdrop tint="#ffb890" />
    <Ground z={-6} color="#9a8064" />
    {/* city gate, far back */}
    <Block p={[0, 0.8, -9]} s={[4.5, 4, 0.6]} map={stoneTex('gate', '#c9a27a', 31)} />
    <Block p={[0, 0.6, -8.8]} s={[1.6, 2.6, 0.5]} color="#3a2a22" ink={false} />
    {[-1.4, 0, 1.4].map((x, i) => (
      <Card key={i} name={i === 1 ? 'odoacer' : 'soldierA'} x={x + Math.sin(f / 9 + i) * 0.05} z={lerp(-6, 0.6, ease(t)) + i * 0.2} s={0.6 + ease(t) * 0.5} f={f + i * 4} bob={0.06} />
    ))}
    <Dust x={0} y={-1.3} z={-1} f={f} n={16} spread={7} color="#d8c0a0" />
  </>
);

// 6 — Orestes says no: he shakes his head
const S6: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="gold" f={f} />
    <Block p={[0, 1.5, -4]} s={[14, 6.5, 0.3]} map={stoneTex('hall', '#7d6a58', 21)} />
    <Ground z={-1} color="#8a7258" />
    <Puffs x={1.8} y={0} z={-1.5} f={f} n={3} color="#ffc070" op={0.35} size={0.14} rise={1.8} />
    <Card name="orestes" x={0} y={-0.1} z={0.6} f={f} bob={0.02} ry={Math.sin(f / 4) * 0.25} tint="#ffe0c0" />
  </>
);

// 7 — 4 September 476: the gate opens, fire behind
const S7: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="dusk" f={f} />
    <Backdrop tint="#ff9a6a" />
    <Ground z={-6} color="#8a6a4a" />
    <City tint="#ffb890" />
    {/* fire glow */}
    <mesh position={[0, 0.6, -10]}>
      <planeGeometry args={[14, 6]} />
      <meshBasicMaterial color="#ff7a30" transparent opacity={0.35 + Math.sin(f / 3) * 0.1} side={DoubleSide} />
    </mesh>
    <Puffs x={-3} y={0.5} z={-7} f={f} n={4} color="#4a3a3a" op={0.5} size={0.5} rise={3} />
    <Puffs x={3} y={0.5} z={-8} f={f + 9} n={4} color="#4a3a3a" op={0.5} size={0.5} rise={3} />
    {/* gate door swings open */}
    <Block p={[-0.7 + ease(t) * -0.5, 0.2, -4.5]} s={[1.4 * (1 - ease(t) * 0.8), 3, 0.25]} color="#5a3a22" ink={false} />
    <Block p={[0, 0.2, -4.6]} s={[2.4, 3.2, 0.3]} color="#c9a27a" />
  </>
);

// 8 — the teenager gives up his crown
const S8: SceneDef['Comp'] = ({f}) => {
  const drop = Math.min(1, f / 24);
  const y = 1.0 - ease(drop) * 2.3 - Math.max(0, Math.sin((f - 24) / 3)) * Math.max(0, 1 - (f - 24) / 25) * 0.25;
  return (
    <>
      <Lights k="hall" f={f} />
      <Block p={[0, 1.5, -4]} s={[14, 6.5, 0.3]} map={stoneTex('hall', '#7d6a58', 21)} />
      <Ground z={-1} color="#8a7258" />
      <Card name="romulusBare" x={0} z={0.6} f={f} bob={0.02} tint="#ffe2c0" />
      <Crown x={0.55} y={y} z={0.95} rotY={f * 0.2} />
    </>
  );
};

// 9 — Odoacer spares him
const S9: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="gold" f={f} />
    <Block p={[0, 1.5, -4]} s={[14, 6.5, 0.3]} map={stoneTex('hall', '#7d6a58', 21)} />
    <Ground z={-1} color="#8a7258" />
    <Card name="romulusBare" x={-0.9} z={0.6} f={f} bob={0.02} rz={0.05} tint="#ffe2c0" />
    <Card name="odoacer" x={0.9} z={0.4} f={f} bob={0.05} tint="#ffd8a8" />
    <Puffs x={0} y={0.5} z={-1} f={f} n={3} color="#ffe0a0" op={0.25} size={0.1} rise={1.5} />
  </>
);

// 10 — Unluckily: the empty throne
const S10: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="hall" f={f} />
    <Block p={[0, 1.5, -4]} s={[14, 6.5, 0.3]} map={stoneTex('hall', '#7d6a58', 21)} />
    <Ground z={-1} color="#8a7258" />
    <Block p={[-0.6, -0.7, -3.2]} s={[1.7, 1.5, 0.9]} color="#c9a050" />
    <Block p={[-0.6, 0.65, -3.5]} s={[1.7, 2.5, 0.35]} color="#c9a050" />
    <Card name="odoacer" x={1.1 + ease(t) * 0.1} z={0.5} f={f} bob={0.03} tint="#ffe0b8" />
    <Dust x={0} y={-1.2} z={0} f={f} n={6} spread={4} />
  </>
);

// 11 — the crown jewels roll east
const S11: SceneDef['Comp'] = ({f, t}) => {
  const x = lerp(-5, 5, t);
  const spin = f * 0.25;
  return (
    <>
      <Lights k="day" f={f} />
      <Backdrop tint="#fff0dc" />
      <Ground z={-3} color="#b8a88a" />
      {/* road arrow pointing east */}
      <mesh position={[0, -1.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 0.5]} />
        <meshStandardMaterial color="#8a7050" />
      </mesh>
      <group position={[x, -1.1, 0.4]}>
        <Block p={[0, 0.25, 0]} s={[1.6, 0.35, 0.9]} color="#7a5a34" />
        <Block p={[0, 0.7, 0]} s={[1.2, 0.45, 0.7]} color="#c9a050" />
        {[-0.6, 0.6].map((wx, i) => (
          <mesh key={i} position={[wx, -0.02, 0.5]} rotation={[Math.PI / 2, 0, spin]}>
            <cylinderGeometry args={[0.28, 0.28, 0.08, 16]} />
            <meshStandardMaterial color="#3a2a1a" />
          </mesh>
        ))}
      </group>
      <Dust x={x} y={-1.2} z={0.5} f={f} n={8} spread={3} color="#d8c0a0" />
    </>
  );
};

// 12 — the company analogy: manager at his desk, staff walk out
const S12: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="day" f={f} />
    <Backdrop tint="#fff0dc" />
    <Block p={[0, 1.5, -4]} s={[14, 6.5, 0.3]} map={stoneTex('office', '#b8a88a', 41)} />
    <Ground z={-1} color="#a89878" />
    <Block p={[0, -0.7, -0.8]} s={[2.4, 0.15, 1]} color="#6a4a2a" />
    <Block p={[0, -1.1, -0.8]} s={[0.15, 0.7, 0.9]} color="#6a4a2a" ink={false} />
    <Card name="manager" x={0} y={-0.05} z={-0.4} f={f} bob={0.02} s={0.9} />
    <Card name="staff" x={-1.6 - ease(t) * 3} z={0.5} f={f + 4} bob={0.05} />
    <Card name="staffB" x={1.6 + ease(t) * 3} z={0.5} f={f + 8} bob={0.05} />
    {/* papers falling */}
    {[0, 1, 2, 3].map((i) => {
      const u = ((f + i * 14) % 60) / 60;
      return (
        <mesh key={i} position={[(i - 1.5) * 0.4, -0.5 - u * 1.2, -0.3]} rotation={[0, 0, u * 3 + i]}>
          <planeGeometry args={[0.22, 0.16]} />
          <meshBasicMaterial color="#f4efe2" side={DoubleSide} />
        </mesh>
      );
    })}
  </>
);

// 13 — an empire does not fall in one day: cracks, small debris
const S13: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="gold" f={f} />
    <Backdrop tint="#ffc890" />
    <Ground z={-6} color="#b8a88a" />
    {[-2.4, -0.8, 0.8, 2.4].map((x, i) => (
      <group key={i}>
        <Column x={x} z={-2.5} h={3.8} lean={(i % 2 ? 1 : -1) * t * 0.04} />
        <mesh position={[x + 0.05, 0.6, -2.3]} rotation={[0, 0, 0.4]}>
          <boxGeometry args={[0.03, 0.9, 0.05]} />
          <meshBasicMaterial color="#2a1a14" />
        </mesh>
      </group>
    ))}
    {[0, 1, 2, 3, 4].map((i) => {
      const u = ((f + i * 13) % 50) / 50;
      return (
        <mesh key={i} position={[-2 + i * 1, 1.4 - u * 2.8, -1.8]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#e8e0cf" />
        </mesh>
      );
    })}
  </>
);

// 14 — it falls when the people holding it up are gone
const S14: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="dusk" f={f} />
    <Backdrop tint="#ffb890" />
    <Ground z={-6} color="#9a8064" />
    {[-2.4, -0.8, 0.8].map((x, i) => (
      <Column key={i} x={x} z={-2.5} h={3.8} lean={ease(t) * (i === 0 ? 1.2 : i === 1 ? -1.1 : 1.3) * (i === 0 ? 1 : 1)} y={-0.2 - ease(t) * (i === 1 ? 0.8 : 0)} />
    ))}
    <Column x={2.2} z={-2.5} h={3.8} />
    <Dust x={0} y={-1.3} z={0} f={f} n={12} spread={6} color="#d8c0a0" />
  </>
);

// 15 — no emperor in the West: night, moon, empty throne
const S15: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="night" f={f} />
    <Backdrop tint="#5a6aa0" />
    <Ground z={-6} color="#4a4a6a" />
    <mesh position={[2.4, 3.2, -12]}>
      <sphereGeometry args={[0.7, 24, 24]} />
      <meshStandardMaterial color="#f2f0e0" emissive="#f2f0e0" emissiveIntensity={1.2} />
    </mesh>
    <Block p={[0, -0.6, -3.2]} s={[1.7, 1.5, 0.9]} color="#2a2a40" />
    <Block p={[0, 0.65, -3.5]} s={[1.7, 2.5, 0.35]} color="#2a2a40" />
    <Birds f={f} />
  </>
);

// 16 — the Eastern half lives on: a map split, Constantinople glows
const S16: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="day" f={f} />
    <Backdrop tint="#fff0dc" />
    <mesh position={[-1.2, 0.2, -4]}>
      <planeGeometry args={[6, 5]} />
      <meshStandardMaterial color="#5a5a7a" />
    </mesh>
    <mesh position={[2.8, 0.2, -3.98]}>
      <planeGeometry args={[6, 5]} />
      <meshStandardMaterial color="#c9a050" emissive="#7a5a20" emissiveIntensity={0.4} />
    </mesh>
    <Block p={[3.2, -0.3, -3.6]} s={[0.5, 2.4, 0.5]} color="#e8d8b0" />
    <Block p={[2.4, -0.7, -3.6]} s={[0.4, 1.6, 0.4]} color="#e8d8b0" />
    <Card name="orestes" x={-1.1 + ease(t) * 0.2} z={0.6} f={f} bob={0.02} s={0.9} tint="#ffe0c0" />
  </>
);

// 17 — And Romulus? Close-up
const S17: SceneDef['Comp'] = ({f}) => (
  <>
    <Lights k="hall" f={f} />
    <Block p={[0, 1.5, -4]} s={[14, 6.5, 0.3]} map={stoneTex('hall', '#7d6a58', 21)} />
    <Ground z={-1} color="#8a7258" />
    <Card name="romulusBare" x={0} y={0.25} z={0.6} s={1.5} f={f} bob={0.015} rz={Math.sin(f / 10) * 0.04} tint="#ffe2c0" />
  </>
);

// 18 — he gets his villa in Campania: he walks toward it at sunset
const S18: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="gold" f={f} />
    <Backdrop tint="#ffc890" />
    <Ground z={-6} color="#9a8a5a" />
    {/* villa on the hill */}
    <Block p={[1.3, -0.2, -6]} s={[3.6, 2.2, 2]} color="#e8d8b0" />
    <Block p={[1.3, 1.1, -6]} s={[3.8, 0.4, 2.2]} color="#b8583a" />
    {[0.2, 0.7, 1.2, 1.7, 2.2].map((x, i) => (
      <Column key={i} x={x} z={-4.8} h={2.2} y={-0.6} />
    ))}
    <Card name="romulusBare" x={lerp(-1.3, 0.1, ease(t))} z={0.6} f={f} bob={0.03} s={0.85} tint="#ffe2c0" />
    <Dust x={0} y={-1.2} z={0} f={f} n={8} spread={6} color="#ffd8a0" />
  </>
);

// 19 — nobody knows for sure: mist settles over the villa
const S19: SceneDef['Comp'] = ({f, t}) => (
  <>
    <Lights k="dusk" f={f} />
    <Backdrop tint="#e8b8a0" />
    <Block p={[2.6, -0.2, -6]} s={[3.6, 2.2, 2]} color="#d8c8a0" />
    <Block p={[2.6, 1.1, -6]} s={[3.8, 0.4, 2.2]} color="#a8482a" />
    <mesh position={[0, 0.2, 0.5]}>
      <planeGeometry args={[12, 6]} />
      <meshBasicMaterial color="#f4e8e0" transparent opacity={0.15 + ease(t) * 0.7} side={DoubleSide} />
    </mesh>
    <Card name="romulusBare" x={0.6} z={0.8} f={f} bob={0.02} s={0.8} tint="#ffe2c0" />
  </>
);

// Scene list. The cut points come from data.ts (one scene per sentence).
export const SCENES: SceneDef[] = [
  {light: 'hall', cam: (t) => [0, 0, -1.2 * t, 0], Comp: S0},
  {light: 'dusk', cam: (t) => [-1 + 2 * t, 0, 0, 0], Comp: S1},
  {light: 'day', cam: (t) => [0, 0.4 * t, -1 * t, 0], Comp: S2},
  {light: 'dusk', cam: (t) => [-0.6 + 1.2 * t, 0, 0, 0], Comp: S3},
  {light: 'gold', cam: (t) => [0, 0, -0.8 * t, 0], Comp: S4},
  {light: 'dusk', cam: (t) => [0, 0, -0.6 * t, 0], Comp: S5},
  {light: 'gold', cam: (t) => [0, 0, -0.2 * t, 0.03 * Math.sin(t * 3)], Comp: S6},
  {light: 'dusk', cam: (t) => [0, 0, -0.5 * t, 0], Comp: S7},
  {light: 'hall', cam: (t) => [0, 0, -0.6 * t, 0], Comp: S8},
  {light: 'gold', cam: (t) => [0, 0, -0.4 * t, 0], Comp: S9},
  {light: 'hall', cam: (t) => [0.5 * t, 0, 0, 0], Comp: S10},
  {light: 'day', cam: (t) => [-5 + 10 * t, 0, 0, 0], Comp: S11},
  {light: 'day', cam: (t) => [0.4 * Math.sin(t * 3), 0, 0, 0], Comp: S12},
  {light: 'gold', cam: (t) => [0, 0, -1 * t, 0], Comp: S13},
  {light: 'dusk', cam: (t) => [0, 0, -0.8 * t, 0], Comp: S14},
  {light: 'night', cam: (t) => [0, 0, -0.9 * t, 0], Comp: S15},
  {light: 'day', cam: (t) => [-0.5 + 1 * t, 0, 0, 0], Comp: S16},
  {light: 'hall', cam: (t) => [0, 0, -1.8 * t, 0], Comp: S17},
  {light: 'gold', cam: (t) => [-1 + 1.5 * t, 0, 0, 0], Comp: S18},
  {light: 'dusk', cam: (t) => [0, 0, -0.6 * t, 0], Comp: S19},
];
