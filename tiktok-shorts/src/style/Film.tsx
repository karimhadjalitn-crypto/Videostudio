import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {BackSide, CanvasTexture, Object3D} from 'three';
import {Inked, INK} from './parts';
import {StickFigure, StickLook} from './Stick';
import {Key, Pose} from './acting';
import {RoomScene} from './Room';
import {poseAt, speakerLook, listenerLook, smugLook} from './Acting';
import {WORDS} from './filmWords';

// The full short: "The Teenager Who Ended Rome" (SCRIPT.md), voice voice/voice.mp3, word timings voice/words.json.
// Ten scenes cut on the story beats. Inside each scene the camera keeps moving (keyframes, smootherstep),
// so no scene is a still hold. Units: metres. Figures stand on y = 0 and face the camera.
// Rule: no music. The only sound is the narration.

export const FILM_FPS = 30;
export const FILM_SECONDS = 78.0;
export const FILM_FRAMES = Math.round(FILM_SECONDS * FILM_FPS);

const FIG_Z = 1.0;
const FIG_S = 0.55;

// ---------- helpers ----------

type CK = [number, number, number, number, number, number, number]; // t, camera x y z, look x y z
const ease = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const ramp = (lt: number, a: number, b: number) => ease((lt - a) / (b - a));
const kf = (t: number, p: Partial<Pose>): Key => ({t, p});

const camAt = (keys: CK[], t: number) => {
  if (t <= keys[0][0]) return {p: keys[0].slice(1, 4), l: keys[0].slice(4, 7)};
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t <= b[0]) {
      const k = ease((t - a[0]) / (b[0] - a[0]));
      return {
        p: [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k),
        l: [4, 5, 6].map((j) => a[j] + (b[j] - a[j]) * k),
      };
    }
  }
  const last = keys[keys.length - 1];
  return {p: last.slice(1, 4), l: last.slice(4, 7)};
};

const CamRig = ({keys, t, shake = 0}: {keys: CK[]; t: number; shake?: number}) => {
  const {camera} = useThree();
  const c = camAt(keys, t);
  // Deterministic shake: the same frame always gives the same picture.
  const sx = shake * Math.sin(t * 57.0) * 0.5;
  const sy = shake * Math.sin(t * 43.0 + 1.3) * 0.5;
  camera.position.set(c.p[0] + sx, c.p[1] + sy, c.p[2]);
  camera.lookAt(c.l[0], c.l[1], c.l[2]);
  return null;
};

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  return new CanvasTexture(cv);
};

const B = ({p, s, c, r = [0, 0, 0]}: {p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number]}) => (
  <Inked geo={<boxGeometry args={s} />} color={c} pos={p} rot={r} ink={1.03} />
);
const Cyl = ({p, r, h, c, rot = [0, 0, 0], seg = 16}: {p: [number, number, number]; r: number; h: number; c: string; rot?: [number, number, number]; seg?: number}) => (
  <Inked geo={<cylinderGeometry args={[r, r, h, seg]} />} color={c} pos={p} rot={rot} ink={1.03} />
);
const Cone = ({p, r, h, c, seg = 10, rot = [0, 0, 0]}: {p: [number, number, number]; r: number; h: number; c: string; seg?: number; rot?: [number, number, number]}) => (
  <Inked geo={<coneGeometry args={[r, h, seg]} />} color={c} pos={p} rot={rot} ink={1.03} />
);
const Sph = ({p, r, c, half = false}: {p: [number, number, number]; r: number; c: string; half?: boolean}) => (
  <Inked geo={<sphereGeometry args={[r, 18, 10, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI]} />} color={c} pos={p} ink={1.03} />
);

// ---------- cast ----------

type Actor = {
  look: StickLook;
  x: number;
  keys: Key[];
  s?: number;
  z?: number;
  seed?: number;
  mx?: (lt: number) => number;
  extra?: (lt: number) => React.ReactNode;
};

const Cast = ({actors, lt}: {actors: Actor[]; lt: number}) => (
  <>
    {actors.map((a, i) => (
      <group key={i} position={[a.mx ? a.mx(lt) : 0, 0, a.z ?? FIG_Z]} scale={a.s ?? FIG_S}>
        <StickFigure look={a.look} x={a.x} pose={poseAt(a.keys, lt, a.seed ?? i)} />
        {a.extra ? a.extra(lt) : null}
      </group>
    ))}
  </>
);

// Soldiers in step: arms swing in alternation.
const MARCH = (phase: number): Key[] =>
  Array.from({length: 30}, (_, k): Key => {
    const even = k % 2 === phase;
    return {
      t: k * 0.5,
      p: {bob: 0.8, hands: even ? [[-0.5, 1.2], [0.45, 0.9]] : [[-0.45, 0.9], [0.5, 1.2]]},
    };
  });

// ---------- environments ----------

const skyTex = (top: string, bottom: string) =>
  tex(4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
  });

const Sky = ({top, bottom}: {top: string; bottom: string}) => {
  const map = useMemo(() => skyTex(top, bottom), [top, bottom]);
  return (
    <mesh>
      <sphereGeometry args={[70, 24, 12]} />
      <meshBasicMaterial map={map} side={BackSide} depthWrite={false} />
    </mesh>
  );
};

// Sun with real shadows. The light aims at an object that is in the scene (see Room.tsx for why).
const SunLight = ({pos, color = '#fff2dc', k = 2.0, span = 14}: {pos: [number, number, number]; color?: string; k?: number; span?: number}) => {
  const tgt = useMemo(() => new Object3D(), []);
  return (
    <>
      <primitive object={tgt} />
      <directionalLight
        position={pos}
        color={color}
        intensity={k}
        target={tgt}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-far={60}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
      />
      <hemisphereLight args={['#dfe8ff', '#6a5a48']} intensity={0.75} />
    </>
  );
};

const Hill = ({x, z, r, c, sy = 0.3}: {x: number; z: number; r: number; c: string; sy?: number}) => (
  <group position={[x, 0, z]} scale={[1, sy, 1]}>
    <Sph p={[0, 0, 0]} r={r} c={c} />
  </group>
);

const Cypress = ({x, z, h = 2.8}: {x: number; z: number; h?: number}) => (
  <group>
    <Cyl p={[x, 0.18, z]} r={0.06} h={0.36} c="#6a4a30" />
    <Cone p={[x, 0.36 + h / 2, z]} r={0.34} h={h} c="#2f5a3a" seg={10} />
  </group>
);

const House = ({x, z, w, h, d, c, roof}: {x: number; z: number; w: number; h: number; d: number; c: string; roof: string}) => (
  <group>
    <B p={[x, h / 2, z]} s={[w, h, d]} c={c} />
    <B p={[x, h + 0.1, z]} s={[w + 0.22, 0.2, d + 0.22]} c={roof} />
    <B p={[x, 0.7, z + d / 2 + 0.01]} s={[0.3, 0.5, 0.04]} c="#4a2f1e" />
  </group>
);

const HOUSES: {x: number; z: number; w: number; h: number; d: number; c: string; roof: string}[] = [
  {x: -7.2, z: -3.6, w: 1.6, h: 1.8, d: 1.6, c: '#e8b98a', roof: '#8c4a36'},
  {x: -5.2, z: -4.2, w: 1.4, h: 2.4, d: 1.5, c: '#efe3cc', roof: '#a14a33'},
  {x: -3.2, z: -3.8, w: 1.8, h: 1.6, d: 1.6, c: '#d9a676', roof: '#7a4130'},
  {x: -1.1, z: -4.6, w: 1.5, h: 2.1, d: 1.4, c: '#efe3cc', roof: '#8c4a36'},
  {x: 1.1, z: -4.0, w: 1.6, h: 1.7, d: 1.5, c: '#e0c49c', roof: '#a14a33'},
  {x: 3.2, z: -4.4, w: 1.4, h: 2.6, d: 1.4, c: '#e8b98a', roof: '#7a4130'},
  {x: 5.4, z: -3.7, w: 1.8, h: 1.9, d: 1.6, c: '#efe3cc', roof: '#8c4a36'},
  {x: 7.6, z: -4.1, w: 1.5, h: 1.5, d: 1.5, c: '#d9a676', roof: '#a14a33'},
  {x: -6.0, z: -1.2, w: 1.3, h: 1.4, d: 1.3, c: '#efe3cc', roof: '#8c4a36'},
  {x: 6.2, z: -1.4, w: 1.4, h: 1.6, d: 1.3, c: '#e8b98a', roof: '#7a4130'},
];

// Landscape: sky dome, dusty ground, distant hills, one warm sun with real shadows.
const Landscape = ({top, bottom, ground, sunPos, sunColor, sunK, children}: {
  top: string; bottom: string; ground: string; sunPos: [number, number, number]; sunColor: string; sunK: number; children?: React.ReactNode;
}) => (
  <>
    <Sky top={top} bottom={bottom} />
    <SunLight pos={sunPos} color={sunColor} k={sunK} />
    <B p={[0, -0.1, 0]} s={[90, 0.2, 90]} c={ground} />
    <Hill x={-12} z={-22} r={7} c="#8f9a6a" sy={0.32} />
    <Hill x={2} z={-26} r={9} c="#7f8c64" sy={0.28} />
    <Hill x={14} z={-20} r={7} c="#9aa173" sy={0.3} />
    {children}
  </>
);

const Road = ({z = 2.6, w = 3.2}: {z?: number; w?: number}) => (
  <B p={[0, 0.005, z]} s={[60, 0.02, w]} c="#b59b74" />
);

const City = () => (
  <group>
    {/* town wall behind the houses */}
    <B p={[0, 0.9, -6.2]} s={[30, 1.8, 0.5]} c="#b8a58a" />
    {HOUSES.map((h, i) => <House key={i} {...h} />)}
    {/* basilica: long block with a half-dome */}
    <group position={[0, 0, -2.2]}>
      <B p={[0, 1.1, 0]} s={[2.6, 2.2, 1.9]} c="#ece1c8" />
      <Sph p={[0, 2.2, 0]} r={0.95} c="#d6c7a4" half />
      <B p={[0, 2.45, 0.95]} s={[0.4, 0.9, 0.06]} c="#9a7a54" />
    </group>
    {/* bell tower */}
    <B p={[-2.9, 2.6, -3.6]} s={[0.8, 5.2, 0.8]} c="#d9c8a4" />
    <Cone p={[-2.9, 5.95, -3.6]} r={0.6} h={1.3} c="#8c4a36" seg={4} />
    {[-8.4, -6.6, -4.6, -2.4, 0.2, 2.6, 4.8, 6.9, 8.6].map((x, i) => (
      <Cypress key={i} x={x} z={-2.0 + (i % 2) * 0.5} h={2.4 + (i % 3) * 0.3} />
    ))}
  </group>
);

// ---------- scene: room, hook ----------

const HookScene = ({lt, f}: {lt: number; f: number}) => {
  const cam: CK[] = [
    [0, 0, 1.7, 8.6, 0, 1.5, -1],
    [3.2, 0, 1.6, 6.4, 0, 1.5, 0.6],
    [6.85, 0.2, 1.55, 4.8, 0.1, 1.5, 1.0],
  ];
  const actors: Actor[] = [
    {
      look: listenerLook, x: 0, s: 0.47,
      keys: [kf(0, {lid: [0.3, 0.3], mouth: 0.4, lean: 0}), kf(3, {lid: [0.5, 0.5], mouth: 0.8, lean: 0.05, yaw: -0.1}), kf(6.85, {mouth: 0.5, lean: 0.02, yaw: 0})],
    },
    {
      look: speakerLook, x: -1.9,
      keys: [kf(0, {brow: [0.2, 0.2], mouth: 0.2, gaze: [0.5, 0]}), kf(6.85, {})],
    },
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      <RoomScene f={f} />
      <Cast actors={actors} lt={lt} />
    </>
  );
};

// ---------- scene: Ravenna exterior ----------

const RavennaScene = ({lt}: {lt: number}) => {
  const cam: CK[] = [
    [0, 0, 4.2, 12, 0, 0.8, -3],
    [5.5, -2, 3.4, 8, 0, 1.0, -4],
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      <Landscape top="#5e93d9" bottom="#f2dcb0" ground="#b7a275" sunPos={[-6, 9, 5]} sunColor="#fff0d6" sunK={2.2}>
        <City />
      </Landscape>
    </>
  );
};

// ---------- scene: map (Rome rules the West) ----------

const MAP_LAND = [
  [[40, 120], [180, 70], [300, 110], [290, 200], [210, 240], [120, 250], [60, 200]],
  [[300, 200], [340, 190], [360, 230], [395, 300], [420, 350], [400, 360], [370, 320], [345, 270], [320, 240]],
  [[40, 330], [300, 350], [420, 380], [470, 420], [400, 470], [200, 470], [60, 440]],
  [[520, 160], [600, 140], [640, 200], [600, 260], [560, 300], [530, 260]],
  [[640, 180], [760, 160], [860, 200], [820, 260], [700, 270], [650, 240]],
  [[560, 380], [700, 380], [740, 470], [560, 470]],
];

const mapTexture = (split: boolean) =>
  tex(1024, 512, (g) => {
    g.fillStyle = split ? '#7b8f96' : '#6e95a2';
    g.fillRect(0, 0, 1024, 512);
    MAP_LAND.forEach((poly, i) => {
      const west = i < 3; // the first three shapes are the Western provinces
      g.beginPath();
      poly.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = split ? (west ? '#8f8a80' : '#e0b040') : (west ? '#b0503a' : '#b89462');
      g.fill();
      g.strokeStyle = '#3a2a1a';
      g.lineWidth = 4;
      g.stroke();
    });
    // the dividing line between West and East
    g.setLineDash([18, 12]);
    g.strokeStyle = '#7a1f1f';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(512, 0);
    g.lineTo(512, 512);
    g.stroke();
    g.setLineDash([]);
  });

// Table, map, study props. 'split' is the same map after 476: the West goes grey, the East gold.
// The second map is faded in over the first, so the change happens on the parchment itself.
const MapScene = ({lt, split}: {lt: number; split: boolean}) => {
  const empireMap = useMemo(() => mapTexture(false), []);
  const splitMap = useMemo(() => mapTexture(true), []);
  const fade = split ? ramp(lt, 1.5, 4.8) : 0;
  const cam: CK[] = split
    ? [[0, 0.2, 6.4, 4.6, 0, 0.9, 0], [9, 0.8, 6.2, 4.2, 0, 0.9, 0.1]]
    : [[0, 0, 6.8, 3.6, 0, 0.9, 0], [4, -0.4, 6.2, 4.2, 0, 0.9, 0.2], [8, 0.4, 6.0, 4.6, 0.1, 0.9, -0.1]];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      {/* study wall, floor and props, so the frame is filled */}
      <B p={[0, 1.6, -1.6]} s={[12, 6, 0.2]} c="#4b3426" />
      <B p={[0, -0.1, 0]} s={[12, 0.2, 8]} c="#3a2a1e" />
      <B p={[0, 2.8, -1.45]} s={[4.2, 0.12, 0.5]} c="#5a3a24" />
      <B p={[0, 2.5, -1.45]} s={[3.6, 0.1, 0.45]} c="#5a3a24" />
      {[-1.4, -1.0, -0.6].map((x, i) => (
        <B key={i} p={[x, 3.07, -1.45]} s={[0.22, 0.45, 0.3]} c={['#7a2e2e', '#2e4a6a', '#c9a040'][i]} />
      ))}
      <Sph p={[1.6, 3.2, -1.4]} r={0.42} c="#5a7a52" />
      <SunLight pos={[-3, 5, 4]} color="#ffe2b8" k={1.9} span={6} />
      {/* table */}
      <B p={[0, 0.84, 0]} s={[3.8, 0.12, 2.2]} c="#6b4a2b" />
      {[[-1.7, -0.9], [1.7, -0.9], [-1.7, 0.9], [1.7, 0.9]].map(([x, z], i) => (
        <B key={i} p={[x, 0.42, z]} s={[0.14, 0.84, 0.14]} c="#4a3220" />
      ))}
      {/* map: the Empire version, and the split version faded over it */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.91, 0]} receiveShadow>
        <planeGeometry args={[3.4, 1.7]} />
        <meshBasicMaterial map={empireMap} />
      </mesh>
      {split && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.915, 0]}>
          <planeGeometry args={[3.4, 1.7]} />
          <meshBasicMaterial map={splitMap} transparent opacity={fade} depthWrite={false} />
        </mesh>
      )}
      {/* candle and inkwell */}
      <Cyl p={[1.5, 1.0, 0.7]} r={0.05} h={0.2} c="#f1e6cc" />
      <Sph p={[1.5, 1.14, 0.7]} r={0.05} c="#ffb84a" />
      <Cyl p={[-1.5, 0.98, 0.7]} r={0.1} h={0.1} c="#1c1c22" />
    </>
  );
};

const SplitScene = ({lt}: {lt: number}) => <MapScene lt={lt} split />;
const EmpireScene = ({lt}: {lt: number}) => <MapScene lt={lt} split={false} />;

// ---------- scene: soldiers march ----------

const soldierA: StickLook = {garment: 'knit', knit: '#6e6a4c', accent: '#c9a040', hat: 'helmet', hatColor: '#9a9ca2'};
const soldierB: StickLook = {garment: 'knit', knit: '#5a4a3a', accent: '#d7c49a', hat: 'helmet', hatColor: '#7d8088'};
const soldierC: StickLook = {garment: 'knit', knit: '#4a5a4a', accent: '#b8a070', hat: 'helmet', hatColor: '#8c8f96'};

const MarchScene = ({lt}: {lt: number}) => {
  const cam: CK[] = [
    [0, 0.6, 2.2, 9, 0, 0.7, 1],
    [7, -0.8, 2.3, 7, 0.2, 0.8, 1],
  ];
  const actors: Actor[] = [
    {look: soldierA, x: -1.3, z: 0.4, keys: MARCH(0), seed: 0, s: 0.5},
    {look: soldierB, x: 0, z: 0.1, keys: MARCH(1), seed: 1, s: 0.5},
    {look: soldierC, x: 1.3, z: 0.4, keys: MARCH(0), seed: 2, s: 0.5},
    {look: smugLook, x: 0, z: 1.2, s: 0.56, keys: MARCH(1), seed: 3},
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      <Landscape top="#6aa5e0" bottom="#f0dcb4" ground="#a48f63" sunPos={[-5, 8, 6]} sunColor="#fff0d6" sunK={2.2}>
        <Road z={0.2} w={3.6} />
        <Hill x={-6} z={-9} r={3} c="#7f8c64" sy={0.5} />
        <Cypress x={-5} z={-6} h={2.8} />
        <Cypress x={6} z={-6} h={3.0} />
        <Cypress x={9} z={-8} h={2.6} />
      </Landscape>
      <Cast actors={actors} lt={lt} />
    </>
  );
};

// ---------- scene: council in the room ----------

const CouncilScene = ({lt, f}: {lt: number; f: number}) => {
  const shake = lt > 5.6 && lt < 6.8 ? 0.08 : 0;
  const cam: CK[] = [
    [0, 0, 1.7, 8.6, 0, 1.5, -1],
    [6.5, 0.1, 1.55, 5.8, 0, 1.45, 0.5],
  ];
  const actors: Actor[] = [
    {
      look: speakerLook, x: -0.9,
      keys: [
        kf(0, {}),
        kf(0.6, {brow: [0.3, 0.6], mouth: -0.4, hands: [[-0.4, 0.86], [0.9, 2.1]]}),
        kf(2.6, {brow: [-0.3, 0.9], mouth: -0.7, open: 0.2, gaze: [0.5, 0], hands: [[-0.4, 0.86], [1.0, 1.7]]}),
        kf(4.4, {brow: [0.5, -0.2], mouth: 0.4, open: 0.5, lean: 0.06, hands: [[-0.6, 1.5], [0.6, 1.6]]}),
        kf(6.2, {brow: [0.8, 0.2], mouth: -0.6, open: 0.1, shake: 0.2, hands: [[-0.5, 1.6], [0.5, 1.6]]}),
        kf(7, {}),
      ],
    },
    {
      look: listenerLook, x: 0.9,
      keys: [
        kf(0, {}),
        kf(2.2, {brow: [0.7, -0.5], mouth: -0.5, sweat: 0.9, lid: [0.1, 0.1], hands: [[-0.4, 0.86], [0.4, 0.86]]}),
        kf(4.6, {brow: [0.6, -0.4], mouth: -0.8, sweat: 1, shake: 0.4, lid: [0.2, 0.2]}),
        kf(6.4, {brow: [0.9, -0.2], mouth: -0.3, open: 0.5, sweat: 1, shake: 0.6, lid: [-0.2, -0.2]}),
        kf(7, {}),
      ],
    },
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} shake={shake} />
      <RoomScene f={f} />
      <Cast actors={actors} lt={lt} />
    </>
  );
};

// ---------- scene: the crown ----------

const Crown = ({lt}: {lt: number}) => {
  // Held at chest height until 2.2 s, then it drops, lands and hops twice.
  let x = 0.0;
  let y = 1.45;
  let z = 0.22;
  if (lt >= 2.2) {
    const u = lt - 2.2;
    x = 0.12;
    z = 0.22;
    if (u < 0.4) y = 1.45 - 1.23 * (u / 0.4) * (u / 0.4);
    else {
      const b = Math.max(0, 1 - (u - 0.4) / 0.9);
      y = 0.22 + 0.22 * b * Math.abs(Math.sin((u - 0.4) * 9));
    }
  }
  return (
    <group position={[x, y, z]} scale={1.5}>
      <Inked geo={<torusGeometry args={[0.2, 0.05, 8, 22]} />} color="#e0b040" rot={[Math.PI / 2, 0, 0]} pos={[0, 0.03, 0]} ink={1.12} />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return <Cone key={i} p={[Math.cos(a) * 0.2, 0.17, Math.sin(a) * 0.2]} r={0.045} h={0.14} c="#e0b040" seg={6} />;
      })}
      <Sph p={[0, 0.02, 0.2]} r={0.035} c="#a2202c" />
    </group>
  );
};

const CrownScene = ({lt, f}: {lt: number; f: number}) => {
  const cam: CK[] = [
    [0, 0, 1.6, 6.2, 0, 1.4, 1.0],
    [2.2, 0.1, 1.4, 5.0, 0.1, 1.3, 1.0],
    [7, 0.1, 1.5, 4.6, 0.1, 1.0, 1.0],
  ];
  const actors: Actor[] = [
    {
      look: listenerLook, x: -0.5, s: 0.5,
      keys: [
        kf(0, {brow: [-0.4, 0.2], mouth: -0.2, hands: [[-0.3, 1.45], [0.3, 1.45]]}),
        kf(2.0, {brow: [-0.4, 0.4], mouth: -0.5, lean: 0.05, hands: [[-0.3, 1.45], [0.3, 1.45]]}),
        kf(2.6, {brow: [0.2, -0.2], mouth: -0.8, lean: 0.12, tilt: 0.18, hands: [[-0.42, 0.98], [0.42, 0.98]]}),
        kf(7, {brow: [0, 0], mouth: -0.3, lean: 0.1, tilt: 0.2, hands: [[-0.42, 0.98], [0.42, 0.98]]}),
      ],
      extra: (l) => <Crown lt={l} />,
    },
    {
      look: smugLook, x: 1.5,
      keys: [
        kf(0, {lid: [0.3, 0.3], mouth: 0.2}),
        kf(2.5, {lid: [0.5, 0.5], mouth: 0.6, yaw: -0.1, hands: [[-0.55, 1.3], [0.55, 1.3]]}),
        kf(5, {lid: [0.6, 0.4], mouth: 0.9, yaw: -0.15, tilt: 0.06, hands: [[-0.55, 1.3], [0.55, 1.3]]}),
        kf(7, {lid: [0.5, 0.5], mouth: 0.6, hands: [[-0.55, 1.3], [0.55, 1.3]]}),
      ],
    },
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      <RoomScene f={f} />
      <Cast actors={actors} lt={lt} />
    </>
  );
};

// ---------- scene: crown jewels cart ----------

const cartX = (lt: number) => -6.2 + 11.4 * ease(lt / 10);

const Cart = () => (
  <group>
    <B p={[0, 0.55, 0]} s={[2.4, 0.5, 1.3]} c="#7a5034" />
    <B p={[0, 0.95, 0]} s={[2.1, 0.12, 1.0]} c="#5c3a22" />
    <B p={[-0.4, 1.12, 0]} s={[0.5, 0.3, 0.4]} c="#c9a040" />
    <B p={[0.3, 1.12, 0.1]} s={[0.5, 0.3, 0.4]} c="#c9a040" />
    <Cyl p={[0.2, 1.3, -0.1]} r={0.12} h={0.4} c="#e0b040" />
    {[[-0.9, 0.32, 0.7], [0.9, 0.32, 0.7], [-0.9, 0.32, -0.7], [0.9, 0.32, -0.7]].map(([x, y, z], i) => (
      <Cyl key={i} p={[x, y, z]} r={0.32} h={0.12} c="#3a2a1a" rot={[0, 0, Math.PI / 2]} seg={14} />
    ))}
  </group>
);

const CartScene = ({lt}: {lt: number}) => {
  const cam: CK[] = [
    [0, -5.0, 2.2, 9.5, -3.0, 1.1, 1.4],
    [10, 4.0, 2.2, 9.5, 4.0, 1.1, 1.4],
  ];
  const actors: Actor[] = [
    {look: smugLook, x: 0, z: 2.7, s: 0.56, mx: (l) => cartX(l) + 0.9, keys: MARCH(1), seed: 3},
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      <Landscape top="#5e93d9" bottom="#f2dcb0" ground="#b7a275" sunPos={[-6, 9, 5]} sunColor="#fff0d6" sunK={2.2}>
        <Road z={1.8} w={3.6} />
        <Cypress x={-6} z={-3} h={2.6} />
        <Cypress x={-3} z={-4} h={3.0} />
        <Cypress x={3} z={-3.6} h={2.8} />
        <Cypress x={7} z={-4} h={2.4} />
      </Landscape>
      <group position={[cartX(lt), 0, 1.4]}>
        <Cart />
      </group>
      <Cast actors={actors} lt={lt} />
    </>
  );
};

// ---------- scene: office, staff leave ----------

const PaperFall = ({lt, start, x, z, rot}: {lt: number; start: number; x: number; z: number; rot: number}) => {
  const u = lt - start;
  if (u < 0) return null;
  const k = Math.min(1, u / 1.1);
  const y = 1.0 - 0.92 * k * k;
  return (
    <Inked geo={<boxGeometry args={[0.24, 0.32, 0.01]} />} color="#efe7d2" pos={[x, Math.max(0.03, y), z]} rot={[0.2 + u * 2.5, rot + u * 1.4, 0.3 * u]} ink={1.05} />
  );
};

const OfficeScene = ({lt, f}: {lt: number; f: number}) => {
  const cam: CK[] = [
    [0, 0, 1.7, 8.6, 0, 1.5, -1],
    [4, 0.6, 1.6, 5.8, 0.6, 1.3, 0.8],
    [12, 0.9, 1.6, 5.4, 1.2, 1.3, 0.6],
  ];
  // Each one leaves by a different route and depth, so no two figures pass through each other:
  // the speaker walks out to the left, the other two to the right, the listener behind the commander.
  const leave = (start: number, dir: number) => (l: number) => dir * 8 * ease((l - start) / 3.4);
  const bored = (x: number): Key[] => [kf(0, {lid: [0.6, 0.6], mouth: -0.4, lean: 0.02}), kf(12, {lid: [0.7, 0.7], mouth: -0.6, lean: 0.04, yaw: x})];
  const actors: Actor[] = [
    {look: speakerLook, x: -1.0, z: 1.0, keys: bored(0.1), mx: leave(4.2, -1)},
    {look: listenerLook, x: 0.2, z: 0.4, s: 0.5, keys: bored(-0.1), mx: leave(5.4, 1)},
    {look: smugLook, x: 1.5, z: 1.4, keys: bored(-0.2), mx: leave(6.6, 1)},
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      <RoomScene f={f} />
      <Cast actors={actors} lt={lt} />
      <PaperFall lt={lt} start={5.2} x={1.1} z={1.0} rot={0.3} />
      <PaperFall lt={lt} start={5.5} x={1.25} z={0.7} rot={1.1} />
      <PaperFall lt={lt} start={5.9} x={0.95} z={0.5} rot={2.0} />
      <PaperFall lt={lt} start={6.3} x={1.35} z={1.2} rot={2.8} />
      <PaperFall lt={lt} start={6.8} x={1.05} z={0.9} rot={0.9} />
      <PaperFall lt={lt} start={7.4} x={1.2} z={0.3} rot={1.9} />
    </>
  );
};

// ---------- scene: villa at sunset ----------

const VillaScene = ({lt}: {lt: number}) => {
  const cam: CK[] = [
    [0, 0.6, 1.6, 10, 0, 1.6, -2],
    [5.5, 0.2, 1.7, 7.6, 0, 1.6, -2.5],
    [10, 0.0, 1.8, 6.4, 0, 1.8, -3],
  ];
  const wave = (t0: number): Key[] => [
    kf(t0, {hands: [[-0.42, 0.98], [0.42, 0.98]]}),
    kf(t0 + 0.6, {hands: [[-0.42, 0.98], [0.9, 2.1]]}),
    kf(t0 + 1.2, {hands: [[-0.42, 0.98], [1.0, 2.0]]}),
    kf(t0 + 1.8, {hands: [[-0.42, 0.98], [0.9, 2.1]]}),
    kf(t0 + 2.4, {hands: [[-0.42, 0.98], [0.42, 0.98]]}),
  ];
  const actors: Actor[] = [
    {
      look: listenerLook, x: 0, s: 0.47,
      mx: (l) => -3.4 + 2.3 * ease(l / 5),
      keys: [
        kf(0, {lid: [0.3, 0.3], mouth: 0.2}),
        kf(5, {lid: [0.4, 0.4], mouth: 0.8, lean: 0.02}),
        ...wave(5.2),
      ],
    },
  ];
  return (
    <>
      <CamRig keys={cam} t={lt} />
      <Landscape top="#4a3a6a" bottom="#ffb070" ground="#8a7a54" sunPos={[9, 2.5, -4]} sunColor="#ffb070" sunK={2.0}>
        <group position={[0, 0, -3.2]}>
          <B p={[0, 0.7, 0]} s={[4.6, 1.4, 2.6]} c="#efe6d2" />
          <Cone p={[0, 1.9, 0]} r={3.4} h={1.0} c="#a14a33" seg={4} />
          {[-1.8, -0.6, 0.6, 1.8].map((x, i) => (
            <Cyl key={i} p={[x, 0.7, 1.4]} r={0.12} h={1.4} c="#f4ecdc" />
          ))}
          <B p={[0, 0.2, 1.8]} s={[4.8, 0.4, 0.8]} c="#d8cbb0" />
        </group>
        <Cypress x={-4.5} z={-3.0} h={3.0} />
        <Cypress x={4.8} z={-3.4} h={2.8} />
        <Cypress x={6.5} z={-2.6} h={2.4} />
        {/* low sun disc */}
        <Sph p={[0.6, 3.2, -24]} r={2.4} c="#ffc070" />
      </Landscape>
      <Cast actors={actors} lt={lt} />
    </>
  );
};

// ---------- timeline ----------

type SceneProps = {lt: number; f: number};
const SCENES: {id: string; from: number; to: number; comp: (p: SceneProps) => JSX.Element}[] = [
  {id: 'hook', from: 0, to: 6.85, comp: ({lt, f}) => <HookScene lt={lt} f={f} />},
  {id: 'ravenna', from: 6.85, to: 12.3, comp: ({lt}) => <RavennaScene lt={lt} />},
  {id: 'rome-west', from: 12.3, to: 19.8, comp: ({lt}) => <EmpireScene lt={lt} />},
  {id: 'march', from: 19.8, to: 26.9, comp: ({lt}) => <MarchScene lt={lt} />},
  {id: 'council', from: 26.9, to: 33.4, comp: ({lt, f}) => <CouncilScene lt={lt} f={f} />},
  {id: 'crown', from: 33.4, to: 40.7, comp: ({lt, f}) => <CrownScene lt={lt} f={f} />},
  {id: 'cart', from: 40.7, to: 50.7, comp: ({lt}) => <CartScene lt={lt} />},
  {id: 'office', from: 50.7, to: 63.9, comp: ({lt, f}) => <OfficeScene lt={lt} f={f} />},
  {id: 'split', from: 63.9, to: 72.5, comp: ({lt}) => <SplitScene lt={lt} />},
  {id: 'villa', from: 72.5, to: FILM_SECONDS, comp: ({lt}) => <VillaScene lt={lt} />},
];

// ---------- subtitles: the look of the Romulus short ----------

const Subtitles = ({frame}: {frame: number}) => {
  const t = frame / FILM_FPS;
  const last = WORDS[WORDS.length - 1];
  if (t > last.end + 0.5) return null;
  let i = 0;
  for (let j = 0; j < WORDS.length; j++) {
    if (WORDS[j].start <= t + 0.05) i = j;
    else break;
  }
  const g0 = Math.floor(i / 3) * 3;
  const group = WORDS.slice(g0, g0 + 3);
  return (
    <div
      style={{
        position: 'absolute',
        left: 60,
        right: 60,
        bottom: 300,
        textAlign: 'center',
        fontFamily: 'Inter Display, Arial, sans-serif',
        fontWeight: 900,
        fontSize: 86,
        textTransform: 'uppercase',
        letterSpacing: 1,
        lineHeight: 1.12,
      }}
    >
      {group.map((w, k) => (
        <span
          key={g0 + k}
          style={{
            color: g0 + k === i ? '#ffd23a' : '#ffffff',
            WebkitTextStroke: '14px #0b0a0c',
            paintOrder: 'stroke fill',
            marginRight: 22,
            display: 'inline-block',
          }}
        >
          {w.word}
        </span>
      ))}
    </div>
  );
};

export const StyleFilm = () => {
  const frame = useCurrentFrame();
  const t = frame / FILM_FPS;
  const idx = SCENES.findIndex((s) => t < s.to);
  const sc = SCENES[idx === -1 ? SCENES.length - 1 : idx];
  const lt = t - sc.from;
  return (
    <AbsoluteFill style={{background: '#1e1510'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{position: [0, 1.6, 8.6], fov: 50}}>
        {sc.comp({lt, f: frame})}
      </ThreeCanvas>
      <Subtitles frame={frame} />
      <Audio src={staticFile('romulus/voice.mp3')} />
    </AbsoluteFill>
  );
};

export const FILM_SCENE_STARTS = SCENES.map((s) => s.from);
