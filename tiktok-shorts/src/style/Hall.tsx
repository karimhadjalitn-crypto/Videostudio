import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {CanvasTexture, Object3D, RepeatWrapping} from 'three';
import {Inked} from './parts';
import {StickFigure, StickLook} from './Stick';
import {poseAt, speakerLook, smugLook} from './Acting';
import {Key} from './acting';

// Throne hall for the council and crown scenes. A Roman palace room filled to the edges:
// mosaic floor with a runner, painted walls with a frieze, fluted columns with capitals,
// statue niches, banners, torches, a chandelier, a coffered ceiling, benches and a throne.
// Units: metres. Nothing in the room is text.

// The young emperor: a purple tunic with gold stripes. No hi-vis vest, no cap.
export const romulusLook: StickLook = {garment: 'knit', knit: '#6a3a8a', accent: '#e0b040', hat: 'none', hatColor: '#000000'};

// ---------- painted surfaces (canvas, no text) ----------

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new CanvasTexture(cv);
  if (repeat) {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
};

// Seeded noise so every render is identical.
const rnd = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const meander = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => {
  g.strokeStyle = c;
  g.lineWidth = h * 0.18;
  g.beginPath();
  const step = h / 2;
  for (let i = 0; i < w; i += step * 2) {
    g.moveTo(x + i, y + h);
    g.lineTo(x + i, y + h * 0.1);
    g.lineTo(x + i + step * 0.8, y + h * 0.1);
    g.lineTo(x + i + step * 0.8, y + h * 0.6);
    g.lineTo(x + i + step * 0.3, y + h * 0.6);
  }
  g.stroke();
};

// Floor: alternating stone tiles, a rosette in each, a meander border.
const floorTex = () =>
  tex(1024, 1024, (g) => {
    g.fillStyle = '#d9c7a0';
    g.fillRect(0, 0, 1024, 1024);
    const n = 8;
    const s = 1024 / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? '#c2a77c' : '#e4d5b2';
        g.fillRect(i * s, j * s, s, s);
        g.strokeStyle = '#8a6a44';
        g.lineWidth = 3;
        g.strokeRect(i * s, j * s, s, s);
        // rosette
        g.fillStyle = (i + j) % 3 ? '#9b3b2c' : '#2f5a6a';
        g.beginPath();
        g.arc(i * s + s / 2, j * s + s / 2, s * 0.22, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#e0b040';
        g.beginPath();
        g.arc(i * s + s / 2, j * s + s / 2, s * 0.08, 0, Math.PI * 2);
        g.fill();
      }
    }
    meander(g, 0, 0, 1024, 40, '#7a3b2a');
    meander(g, 0, 984, 1024, 40, '#7a3b2a');
  }, [2, 3]);

// Walls: plaster with grain, dado in dark red, a painted frieze band in red, ochre and gold.
const wallTex = () =>
  tex(1024, 512, (g) => {
    const r = rnd(7);
    g.fillStyle = '#dcc8a0';
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(120,90,50,0.08)' : 'rgba(255,240,210,0.08)';
      g.fillRect(r() * 1024, r() * 512, 2 + r() * 4, 1 + r() * 2);
    }
    // dado
    g.fillStyle = '#7a2e22';
    g.fillRect(0, 430, 1024, 82);
    g.fillStyle = '#c9a040';
    g.fillRect(0, 422, 1024, 8);
    // frieze
    g.fillStyle = '#b8553a';
    g.fillRect(0, 300, 1024, 110);
    meander(g, 0, 310, 1024, 90, '#e0b040');
    g.fillStyle = '#2e4a5a';
    g.fillRect(0, 404, 1024, 14);
  }, [2, 1]);

// Column shaft: vertical flutes with light and shade.
const fluteTex = () =>
  tex(256, 256, (g) => {
    for (let x = 0; x < 256; x++) {
      const k = Math.abs(Math.sin((x / 256) * Math.PI * 12));
      g.fillStyle = `rgb(${200 + k * 40},${188 + k * 36},${160 + k * 30})`;
      g.fillRect(x, 0, 1, 256);
    }
  });

// Banner: red field, gold border, meander band, gold disc with rays. No text.
const bannerTex = () =>
  tex(256, 512, (g) => {
    g.fillStyle = '#8c2430';
    g.fillRect(0, 0, 256, 512);
    g.strokeStyle = '#e0b040';
    g.lineWidth = 14;
    g.strokeRect(14, 14, 228, 484);
    meander(g, 30, 40, 196, 36, '#e0b040');
    meander(g, 30, 436, 196, 36, '#e0b040');
    g.fillStyle = '#e0b040';
    g.beginPath();
    g.arc(128, 256, 52, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#8c2430';
    g.lineWidth = 6;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 60, 256 + Math.sin(a) * 60);
      g.lineTo(128 + Math.cos(a) * 88, 256 + Math.sin(a) * 88);
      g.stroke();
    }
  });

// Carpet runner: red with gold edges and a repeating diamond.
const runnerTex = () =>
  tex(128, 512, (g) => {
    g.fillStyle = '#7a1f2a';
    g.fillRect(0, 0, 128, 512);
    g.fillStyle = '#e0b040';
    g.fillRect(0, 0, 14, 512);
    g.fillRect(114, 0, 14, 512);
    for (let y = 0; y < 512; y += 64) {
      g.fillStyle = '#c9a040';
      g.beginPath();
      g.moveTo(64, y + 10);
      g.lineTo(90, y + 32);
      g.lineTo(64, y + 54);
      g.lineTo(38, y + 32);
      g.closePath();
      g.fill();
    }
  });

// Coffered ceiling: square panels, each with a rosette.
const ceilingTex = () =>
  tex(512, 512, (g) => {
    g.fillStyle = '#b8a382';
    g.fillRect(0, 0, 512, 512);
    const n = 6;
    const s = 512 / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        g.fillStyle = '#8a7150';
        g.fillRect(i * s + 8, j * s + 8, s - 16, s - 16);
        g.fillStyle = '#d6c08c';
        g.beginPath();
        g.arc(i * s + s / 2, j * s + s / 2, s * 0.22, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#9b3b2c';
        g.beginPath();
        g.arc(i * s + s / 2, j * s + s / 2, s * 0.1, 0, Math.PI * 2);
        g.fill();
      }
    }
  });

// ---------- lights ----------

const SunLight = () => {
  const tgt = useMemo(() => new Object3D(), []);
  return (
    <>
      <primitive object={tgt} position={[0, 1.2, -2]} />
      <directionalLight
        position={[2.5, 9, -6]}
        intensity={2.1}
        color="#fff0d2"
        target={tgt}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-far={40}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
      />
      <hemisphereLight args={['#f4e6d0', '#5a4a3a']} intensity={0.75} />
      <pointLight position={[0, 5.6, 0]} intensity={0.9} color="#ffb060" distance={14} decay={1.4} />
    </>
  );
};

// ---------- set pieces ----------

const B = ({p, s, c, r = [0, 0, 0]}: {p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number]}) => (
  <Inked geo={<boxGeometry args={s} />} color={c} pos={p} rot={r} ink={1.03} />
);

const Surface = ({p, r = [0, 0, 0], w, h, map, color = '#ffffff'}: {p: [number, number, number]; r?: [number, number, number]; w: number; h: number; map: CanvasTexture; color?: string}) => (
  <mesh position={p} rotation={r} receiveShadow>
    <planeGeometry args={[w, h]} />
    <meshToonMaterial map={map} color={color} />
  </mesh>
);

const Column = ({x, z, flute}: {x: number; z: number; flute: CanvasTexture}) => (
  <group>
    <B p={[x, 0.14, z]} s={[0.9, 0.28, 0.9]} c="#d8c9a6" />
    <B p={[x, 0.36, z]} s={[0.78, 0.16, 0.78]} c="#e6d8b6" />
    <Inked geo={<cylinderGeometry args={[0.3, 0.36, 5.4, 20]} />} color="#ffffff" map={flute} pos={[x, 3.0, z]} ink={1.03} />
    <Inked geo={<cylinderGeometry args={[0.42, 0.3, 0.22, 20]} />} color="#e6d8b6" pos={[x, 5.8, z]} ink={1.03} />
    <B p={[x, 6.0, z]} s={[0.88, 0.18, 0.88]} c="#d8c9a6" />
    <B p={[x, 6.2, z]} s={[0.7, 0.12, 0.7]} c="#b8553a" />
  </group>
);

const Statue = ({x, z, ry = 0}: {x: number; z: number; ry?: number}) => (
  <group position={[x, 0, z]} rotation={[0, ry, 0]}>
    <B p={[0, 0.3, 0]} s={[0.7, 0.6, 0.6]} c="#c9b898" />
    <Inked geo={<cylinderGeometry args={[0.22, 0.3, 1.3, 14]} />} color="#efe6d0" pos={[0, 1.25, 0]} ink={1.03} />
    <Inked geo={<sphereGeometry args={[0.18, 14, 10]} />} color="#e8d6b8" pos={[0, 2.1, 0]} ink={1.03} />
    <B p={[0, 2.3, 0]} s={[0.5, 0.06, 0.5]} c="#c9b898" />
  </group>
);

const Niche = ({x, z, ry}: {x: number; z: number; ry: number}) => (
  <group position={[x, 0, z]} rotation={[0, ry, 0]}>
    <B p={[0, 2.5, 0]} s={[1.3, 2.6, 0.12]} c="#7a2e22" />
    <B p={[0, 3.9, 0]} s={[1.5, 0.18, 0.2]} c="#c9a040" />
    <Statue x={0} z={0.1} />
  </group>
);

const Banner = ({x, y, z}: {x: number; y: number; z: number}) => {
  const map = useMemo(() => bannerTex(), []);
  return (
    <group position={[x, y, z]}>
      <B p={[0, 0.72, 0]} s={[1.5, 0.1, 0.1]} c="#c9a040" />
      <Surface p={[0, -0.25, 0.06]} w={1.2} h={2.4} map={map} />
    </group>
  );
};

const Torch = ({x, y, z}: {x: number; y: number; z: number}) => (
  <group position={[x, y, z]}>
    <B p={[0, 0, 0]} s={[0.14, 0.14, 0.5]} c="#3a2a1e" />
    <Inked geo={<cylinderGeometry args={[0.08, 0.12, 0.36, 12]} />} color="#5a4a3a" pos={[0, 0.3, 0.32]} ink={1.03} />
    <mesh position={[0, 0.58, 0.32]}>
      <sphereGeometry args={[0.13, 12, 10]} />
      <meshBasicMaterial color="#ffb040" />
    </mesh>
    <mesh position={[0, 0.66, 0.32]}>
      <sphereGeometry args={[0.07, 10, 8]} />
      <meshBasicMaterial color="#fff2c0" />
    </mesh>
  </group>
);

const Chandelier = () => (
  <group position={[0, 5.2, 0]}>
    <Inked geo={<torusGeometry args={[1.25, 0.05, 8, 28]} />} color="#3a3026" rot={[Math.PI / 2, 0, 0]} ink={1.05} />
    {Array.from({length: 10}, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      const x = Math.cos(a) * 1.25;
      const z = Math.sin(a) * 1.25;
      return (
        <group key={i} position={[x, 0, z]}>
          <Inked geo={<cylinderGeometry args={[0.05, 0.05, 0.32, 8]} />} color="#f1e6cc" pos={[0, 0.1, 0]} ink={1.0} />
          <mesh position={[0, 0.3, 0]}>
            <sphereGeometry args={[0.06, 8, 6]} />
            <meshBasicMaterial color="#ffc060" />
          </mesh>
        </group>
      );
    })}
    <Inked geo={<cylinderGeometry args={[0.02, 0.02, 1.4, 6]} />} color="#3a3026" pos={[0, 0.7, 0]} ink={1.0} />
  </group>
);

const Throne = () => (
  <group position={[0, 0, -4.5]}>
    {/* three steps */}
    <B p={[0, 0.09, 0.4]} s={[3.6, 0.18, 2.4]} c="#8a6a4a" />
    <B p={[0, 0.27, 0.2]} s={[3.0, 0.18, 2.0]} c="#a88458" />
    <B p={[0, 0.45, 0.0]} s={[2.4, 0.18, 1.6]} c="#c0966a" />
    {/* seat and back */}
    <B p={[0, 0.85, 0]} s={[1.5, 0.5, 1.1]} c="#c9a040" />
    <B p={[0, 1.9, -0.5]} s={[1.5, 2.2, 0.26]} c="#c9a040" />
    {/* laurel wreath around the back */}
    <Inked geo={<torusGeometry args={[0.85, 0.09, 8, 24]} />} color="#4f7a3a" pos={[0, 2.25, -0.36]} rot={[0, 0, 0]} ink={1.05} />
    <Inked geo={<coneGeometry args={[0.14, 0.4, 8]} />} color="#e0b040" pos={[0, 3.45, -0.5]} ink={1.05} />
    <Inked geo={<coneGeometry args={[0.1, 0.3, 8]} />} color="#e0b040" pos={[-0.9, 3.1, -0.5]} ink={1.05} />
    <Inked geo={<coneGeometry args={[0.1, 0.3, 8]} />} color="#e0b040" pos={[0.9, 3.1, -0.5]} ink={1.05} />
  </group>
);

const Runner = ({tex}: {tex: CanvasTexture}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 1.0]} receiveShadow>
    <planeGeometry args={[1.7, 9.0]} />
    <meshToonMaterial map={tex} />
  </mesh>
);

const Bench = ({x, z, ry}: {x: number; z: number; ry: number}) => (
  <group position={[x, 0, z]} rotation={[0, ry, 0]}>
    <B p={[0, 0.42, 0]} s={[2.4, 0.12, 0.7]} c="#6a4a2a" />
    <B p={[0, 0.22, 0]} s={[2.2, 0.44, 0.6]} c="#4a3220" />
    <B p={[0, 0.6, 0]} s={[2.3, 0.14, 0.62]} c="#9e2a36" />
  </group>
);

const Shield = ({x, y, z}: {x: number; y: number; z: number}) => (
  <group position={[x, y, z]}>
    <Inked geo={<cylinderGeometry args={[0.36, 0.36, 0.06, 20]} />} color="#7a2a22" rot={[Math.PI / 2, 0, 0]} ink={1.05} />
    <Inked geo={<torusGeometry args={[0.36, 0.04, 8, 20]} />} color="#c9a040" ink={1.0} />
    <mesh position={[0, 0, 0.04]}>
      <cylinderGeometry args={[0.1, 0.1, 0.02, 12]} />
      <meshBasicMaterial color="#e0b040" />
    </mesh>
  </group>
);

// Light shaft from the high window and the dust in it. Deterministic positions.
const LightShaft = () => {
  const dust = useMemo(() => {
    const r = rnd(42);
    return Array.from({length: 46}, () => [-1.2 + r() * 2.4, 1.2 + r() * 4.0, -1.5 + r() * 4.0] as [number, number, number]);
  }, []);
  return (
    <group>
      <mesh position={[0, 3.2, -1.6]} rotation={[0, 0, -0.42]}>
        <planeGeometry args={[2.2, 9.5]} />
        <meshBasicMaterial color="#fff4cc" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      {dust.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.012, 5, 4]} />
          <meshBasicMaterial color="#fff6d8" />
        </mesh>
      ))}
    </group>
  );
};

const HallCam = () => {
  const {camera} = useThree();
  camera.position.set(0, 2.2, 8.4);
  camera.lookAt(0, 2.4, -2.0);
  return null;
};

const HallRoom = () => {
  const floor = useMemo(() => floorTex(), []);
  const wall = useMemo(() => wallTex(), []);
  const flute = useMemo(() => fluteTex(), []);
  const runner = useMemo(() => runnerTex(), []);
  const ceiling = useMemo(() => ceilingTex(), []);
  return (
    <group>
      {/* floor, walls, ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1]} receiveShadow>
        <planeGeometry args={[12, 22]} />
        <meshToonMaterial map={floor} />
      </mesh>
      <Surface p={[0, 3.6, -6]} w={12} h={7.2} map={wall} />
      <Surface p={[-6, 3.6, -1]} r={[0, Math.PI / 2, 0]} w={22} h={7.2} map={wall} />
      <Surface p={[6, 3.6, -1]} r={[0, -Math.PI / 2, 0]} w={22} h={7.2} map={wall} />
      <mesh position={[0, 7.2, -1]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 22]} />
        <meshBasicMaterial map={ceiling} />
      </mesh>

      {/* high window in the back wall, light from here */}
      <mesh position={[0, 5.3, -5.9]}>
        <planeGeometry args={[1.6, 2.2]} />
        <meshBasicMaterial color="#fff2c8" />
      </mesh>
      <B p={[-0.85, 5.3, -5.84]} s={[0.1, 2.4, 0.08]} c="#6a5a48" />
      <B p={[0.85, 5.3, -5.84]} s={[0.1, 2.4, 0.08]} c="#6a5a48" />
      <B p={[0, 6.5, -5.84]} s={[1.8, 0.1, 0.08]} c="#6a5a48" />
      <B p={[0, 4.1, -5.84]} s={[1.8, 0.1, 0.08]} c="#6a5a48" />
      <B p={[0, 5.3, -5.84]} s={[0.06, 2.2, 0.08]} c="#6a5a48" />
      <LightShaft />

      {/* columns: two rows, the outer one is the back pair */}
      {[-3.6, -1.2, 1.2, 3.6].map((z) => (
        <React.Fragment key={z}>
          <Column x={-3.8} z={z} flute={flute} />
          <Column x={3.8} z={z} flute={flute} />
        </React.Fragment>
      ))}

      {/* banners on the back wall between the columns */}
      <Banner x={-2.4} y={4.4} z={-5.78} />
      <Banner x={2.4} y={4.4} z={-5.78} />

      {/* torches */}
      <Torch x={-5.85} y={2.8} z={-2.0} />
      <Torch x={5.85} y={2.8} z={-2.0} />
      <Torch x={-5.85} y={2.8} z={1.6} />
      <Torch x={5.85} y={2.8} z={1.6} />

      {/* statue niches on the side walls */}
      <group position={[-5.9, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Niche x={0} z={-0.8} ry={0} />
      </group>
      <group position={[5.9, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <Niche x={0} z={-0.8} ry={0} />
      </group>
      <Statue x={-5.2} z={3.0} ry={Math.PI / 2} />
      <Statue x={5.2} z={3.0} ry={-Math.PI / 2} />

      {/* shields on the left wall */}
      {[0.0, 0.9, 1.8].map((z, i) => (
        <Shield key={i} x={-5.8} y={2.0 + (i % 2) * 0.35} z={z + 1.6} />
      ))}

      {/* benches against the side walls */}
      <Bench x={-4.9} z={-0.4} ry={Math.PI / 2} />
      <Bench x={4.9} z={-0.4} ry={-Math.PI / 2} />

      {/* carpet runner from the door to the throne, and the throne */}
      <Runner tex={runner} />
      <Throne />

      <Chandelier />
    </group>
  );
};

const Actors = () => {
  const stand = (): Key[] => [{t: 0, p: {lean: 0.02, hands: [[-0.42, 0.98], [0.42, 0.98]]}}];
  return (
    <>
      <group position={[-1.5, 0, 0.6]} scale={0.55}>
        <StickFigure look={speakerLook} x={0} pose={poseAt(stand(), 0, 0)} />
      </group>
      <group position={[1.5, 0, 0.6]} scale={0.5}>
        <StickFigure look={romulusLook} x={0} pose={poseAt(stand(), 0, 1)} />
      </group>
      <group position={[0, 0, -1.8]} scale={0.55}>
        <StickFigure look={smugLook} x={0} pose={poseAt(stand(), 0, 2)} />
      </group>
    </>
  );
};

export const HallScene = () => (
  <>
    <HallCam />
    <SunLight />
    <HallRoom />
    <Actors />
  </>
);

// Still-only composition for review. Not in the film timeline.
export const StyleHallPreview = () => {
  useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#1e1510'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{position: [0, 2.2, 8.4], fov: 50}}>
        <HallScene />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
