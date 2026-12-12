import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CanvasTexture, DoubleSide} from 'three';
import {Figure, Look} from './Figure';
import {Inked, INK} from "./parts";
import {faceTex} from './face';

// Comparison stills for the style sheet (brief v4, step 2). Each still is one reference category.
// Nothing here is final: the user judges the style.

// R3F aims the camera at the origin by default; level view = look straight ahead from the camera position.
const level = (state: any) => {
  const c = state.camera;
  c.lookAt(c.position.x, c.position.y, c.position.z - 1);
};

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return new CanvasTexture(c);
};

// Wallpaper with stripes, diamonds and ink lines.
const useWallpaper = (base: string, accent: string) =>
  useMemo(
    () =>
      canvasTex(512, 512, (g) => {
        g.fillStyle = base;
        g.fillRect(0, 0, 512, 512);
        g.fillStyle = accent;
        for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 18, 512);
        g.strokeStyle = INK;
        g.lineWidth = 3;
        for (let y = 32; y < 512; y += 96) {
          for (let x = 32; x < 512; x += 96) {
            g.beginPath();
            g.moveTo(x, y - 16);
            g.lineTo(x + 14, y);
            g.lineTo(x, y + 16);
            g.lineTo(x - 14, y);
            g.closePath();
            g.stroke();
          }
        }
      }),
    [base, accent],
  );

const useBoards = () =>
  useMemo(
    () =>
      canvasTex(512, 512, (g) => {
        const cols = ['#8a5a36', '#9b6a40', '#7c4f2e', '#94603a'];
        for (let i = 0; i < 8; i++) {
          g.fillStyle = cols[i % cols.length];
          g.fillRect(i * 64, 0, 64, 512);
          g.fillStyle = INK;
          g.fillRect(i * 64, 0, 3, 512);
          for (let y = 0; y < 512; y += 128) g.fillRect(i * 64, y + (i * 37) % 90, 3, 2);
        }
      }),
    [],
  );

const useSky = () =>
  useMemo(
    () =>
      canvasTex(4, 256, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#3f86c9');
        gr.addColorStop(0.6, '#bfe0f2');
        gr.addColorStop(1, '#ffd9a0');
        g.fillStyle = gr;
        g.fillRect(0, 0, 4, 256);
      }),
    [],
  );

// Lighting shared by all stills: warm key, cool fill, hemisphere.
const Light = ({warm = '#ffd6a0', extent = 8}: {warm?: string; extent?: number}) => (
  <>
    <hemisphereLight args={['#fff4e2', '#5a3d2a', 0.9]} />
    <ambientLight intensity={0.35} />
    <directionalLight
      position={[3, 6, 5]}
      intensity={1.5}
      color={warm}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-extent}
      shadow-camera-right={extent}
      shadow-camera-top={extent}
      shadow-camera-bottom={-extent}
      shadow-camera-near={1}
      shadow-camera-far={40}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
    />
    <directionalLight position={[-4, 3, 3]} intensity={0.45} color="#a8c8ff" />
  </>
);

// Walls and floors are flat planes with ink edges drawn by a slightly larger back-face box.
const Wall = ({z, w, h, tex, x = 0, y = 0}: {z: number; w: number; h: number; tex: CanvasTexture; x?: number; y?: number}) => (
  <mesh receiveShadow position={[x, y, z]}>
    <planeGeometry args={[w, h]} />
    <meshStandardMaterial map={tex} roughness={0.9} />
  </mesh>
);

const Floor = ({tex, z = -2, w = 30, d = 30}: {tex: CanvasTexture; z?: number; w?: number; d?: number}) => {
  const t = tex.clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = 1000;
  t.repeat.set(w / 4, d / 4);
  return (
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]}>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={t} roughness={0.85} />
    </mesh>
  );
};

const Box = ({p, s, color, ink = 1.03}: {p: [number, number, number]; s: [number, number, number]; color: string; ink?: number}) => (
  <Inked geo={<boxGeometry args={s} />} color={color} pos={p} ink={ink} />
);

// ---------- S1: figure close-up ----------
const closeLook: Look = {coat: '#6b3a2a', trousers: '#2e3a4a', dark: '#2a1d18', expr: 'smug', hat: 'fedora', hatColor: '#4a3426'};
export const StyleS1 = () => {
  const wall = useWallpaper('#e8d6b2', '#b8604a');
  return (
    <AbsoluteFill style={{background: '#2a1d18'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 2.7, 3.6], fov: 34}}>
        <Light />
        <Wall z={-1.4} w={14} h={10} tex={wall} y={1.4} />
        <Figure look={closeLook} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// ---------- S2: figure full-body costume ----------
const costumeLook: Look = {
  coat: '#3b5a7a', trousers: '#2a2a33', dark: '#7a2a20', expr: 'neutral', hat: 'cap', hatColor: '#7a2a20',
  shoe: '#1a1210', arm: 'point',
};
export const StyleS2 = () => {
  const wall = useWallpaper('#d9c7a0', '#5d7a6a');
  const boards = useBoards();
  return (
    <AbsoluteFill style={{background: '#1c1410'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 1.75, 8.2], fov: 38}}>
        <Light />
        <Wall z={-2.2} w={16} h={10} tex={wall} y={4} />
        <Floor tex={boards} z={-1} w={16} d={14} />
        <Box p={[-2.8, 0.9, -2.1]} s={[1.4, 1.8, 0.4]} color="#8a4b2e" />
        <Figure look={costumeLook} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// ---------- S3: group of different figures ----------
const group: {x: number; z: number; ry: number; look: Look}[] = [
  {x: -1.7, z: 0.3, ry: 0.25, look: {coat: '#8a2e2e', trousers: '#2a2a33', expr: 'angry', hat: 'helmet', hatColor: '#c9a13a'}},
  {x: 0, z: 0, ry: 0, look: {coat: '#2e6a5a', trousers: '#3a3228', expr: 'laugh', hat: 'none', hair: '#c26a2a'}},
  {x: 1.7, z: 0.3, ry: -0.25, look: {coat: '#4a4a8a', trousers: '#1f1f26', expr: 'doubt', hat: 'fedora', hatColor: '#2a2420'}},
];
export const StyleS3 = () => {
  const wall = useWallpaper('#e2cfa6', '#7e5a8a');
  const boards = useBoards();
  return (
    <AbsoluteFill style={{background: '#1c1410'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 1.9, 9.5], fov: 40}}>
        <Light />
        <Wall z={-2.4} w={18} h={10} tex={wall} y={4} />
        <Floor tex={boards} z={-1} w={18} d={14} />
        {group.map((g, i) => (
          <Figure key={i} look={g.look} x={g.x} z={g.z} ry={g.ry} />
        ))}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// ---------- S4: interior ----------
export const StyleS4 = () => {
  const wall = useWallpaper('#d8c49a', '#6b4a3a');
  const boards = useBoards();
  return (
    <AbsoluteFill style={{background: '#1c1410'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 2.3, 6.6], fov: 50}}>
        <Light warm="#ffc890" extent={6} />
        <Wall z={-2.6} w={12} h={10} tex={wall} y={3} />
        <Floor tex={boards} z={-1} w={12} d={12} />
        {/* window with light shaft */}
        <Inked geo={<boxGeometry args={[2.2, 2.4, 0.12]} />} color="#f1e6cf" pos={[-1.6, 2.4, -2.5]} ink={1.04} />
        <mesh receiveShadow position={[-1.6, 2.4, -2.4]}>
          <planeGeometry args={[1.9, 2.1]} />
          <meshBasicMaterial color="#ffe3a8" />
        </mesh>
        {/* bookshelf */}
        <Box p={[2.2, 1.4, -2.2]} s={[1.5, 2.8, 0.5]} color="#5a3a24" />
        <Box p={[2.2, 1.1, -1.9]} s={[1.2, 0.12, 0.05]} color="#c9a86a" ink={1.02} />
        <Box p={[2.2, 1.8, -1.9]} s={[1.2, 0.12, 0.05]} color="#c9a86a" ink={1.02} />
        <Box p={[2.2, 2.5, -1.9]} s={[1.2, 0.12, 0.05]} color="#c9a86a" ink={1.02} />
        {/* desk with props */}
        <Box p={[0, 0.82, -0.8]} s={[2.6, 0.12, 1.1]} color="#6b4226" />
        <Box p={[-0.7, 0.4, -0.8]} s={[0.1, 0.8, 0.1]} color="#3a2616" />
        <Box p={[0.7, 0.4, -0.8]} s={[0.1, 0.8, 0.1]} color="#3a2616" />
        <Box p={[-0.6, 0.98, -0.6]} s={[0.5, 0.1, 0.36]} color="#8c2f2f" />
        <Box p={[-0.6, 1.04, -0.6]} s={[0.46, 0.08, 0.32]} color="#e6d9b8" ink={1.02} />
        <Inked geo={<cylinderGeometry args={[0.13, 0.11, 0.22, 16]} />} color="#f1ead6" pos={[0.5, 1.04, -0.7]} ink={1.06} />
        <Inked geo={<sphereGeometry args={[0.08, 12, 10]} />} color="#e0b04a" pos={[0.1, 1.04, -0.5]} ink={1.1} />
        {/* lamp */}
        <Inked geo={<coneGeometry args={[0.22, 0.3, 16, 1, true]} />} color="#e2b15a" pos={[1.0, 1.18, -0.9]} ink={1.05} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// ---------- S5: exterior wide ----------
const houseColors = ['#c96f4a', '#e3c48a', '#8ea8a0', '#d88a6a', '#b8c8d8'];
export const StyleS5 = () => {
  const sky = useSky();
  const boards = useBoards();
  const cols = useMemo(() => houseColors, []);
  return (
    <AbsoluteFill style={{background: '#9cc7e8'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 4.2, 24], fov: 50}}>
        <Light extent={24} />
        {/* sky */}
        <mesh receiveShadow position={[0, 8, -60]}>
          <planeGeometry args={[220, 110]} />
          <meshBasicMaterial map={sky} />
        </mesh>
        {/* road and verge */}
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[60, 80]} />
          <meshStandardMaterial color="#6b6a6e" roughness={0.95} />
        </mesh>
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[-16, 0.01, -10]}>
          <planeGeometry args={[18, 60]} />
          <meshStandardMaterial color="#8fae5a" roughness={1} />
        </mesh>
        {/* row of houses */}
        {[-12, -8, -4.4, 4.2, 8.2, 12].map((x, i) => {
          const h = 3.4 + (i % 3) * 0.9;
          const z = -18 + (i % 2) * 2;
          return (
            <group key={i} position={[x, 0, z]}>
              <Box p={[0, h / 2, 0]} s={[3.6, h, 3]} color={cols[i % cols.length]} />
              <mesh receiveShadow position={[0, h + 0.9, 0]} rotation={[0, Math.PI / 4, 0]}>
                <coneGeometry args={[2.6, 1.8, 4]} />
                <meshStandardMaterial color="#7a3d2a" />
              </mesh>
              <Box p={[0, 0.9, 1.52]} s={[0.7, 1.2, 0.06]} color="#4a2c1c" ink={1.02} />
            </group>
          );
        })}
        {/* trees */}
        {[-9, 9, -2].map((x, i) => (
          <group key={'t' + i} position={[x, 0, -14]}>
            <Box p={[0, 1.1, 0]} s={[0.4, 2.2, 0.4]} color="#5a3a24" />
            <Inked geo={<sphereGeometry args={[1.6, 16, 12]} />} color="#4c8a3a" pos={[0, 3.2, 0]} ink={1.04} />
          </group>
        ))}
        {/* figures in the distance */}
        <Figure look={{coat: '#8a2e2e', trousers: '#2a2a33', expr: 'neutral', hat: 'fedora', hatColor: '#2a2420'}} x={-1.4} z={2} s={0.9} />
        <Figure look={{coat: '#2e6a5a', trousers: '#3a3228', expr: 'smug', hat: 'cap', hatColor: '#c9a13a'}} x={1.4} z={0} s={0.9} ry={-0.2} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// ---------- S6: macro prop (pocket watch lying on felt, seen from above) ----------
export const StyleS6 = () => {
  const felt = useMemo(
    () =>
      canvasTex(256, 256, (g) => {
        g.fillStyle = '#2f5a3e';
        g.fillRect(0, 0, 256, 256);
        g.fillStyle = 'rgba(0,0,0,0.12)';
        for (let i = 0; i < 256; i += 4) g.fillRect(0, i, 256, 1);
      }),
    [],
  );
  return (
    <AbsoluteFill style={{background: '#1c1410'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{position: [0, 3.0, 1.0], fov: 30}}>
        <Light warm="#ffe0b0" extent={4} />
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[8, 8]} />
          <meshStandardMaterial map={felt} />
        </mesh>
        {/* watch lying face up: group z points up */}
        <group position={[0, 0.075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <Inked geo={<cylinderGeometry args={[0.58, 0.58, 0.14, 40]} />} color="#d9a441" rot={[Math.PI / 2, 0, 0]} ink={1.04} />
          <Inked geo={<cylinderGeometry args={[0.5, 0.5, 0.03, 40]} />} color="#f4ecd2" pos={[0, 0, 0.08]} rot={[Math.PI / 2, 0, 0]} ink={1.02} />
          <Box p={[0, 0.12, 0.1]} s={[0.04, 0.4, 0.02]} color="#1a1410" ink={0} />
          <Box p={[0.14, 0, 0.1]} s={[0.26, 0.03, 0.02]} color="#1a1410" ink={0} />
          {Array.from({length: 12}).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <mesh key={i} position={[Math.sin(a) * 0.42, Math.cos(a) * 0.42, 0.1]}><circleGeometry args={[0.02, 8]} /><meshBasicMaterial color="#1a1410" /></mesh>;
          })}
          <Inked geo={<torusGeometry args={[0.12, 0.03, 10, 20]} />} color="#d9a441" pos={[0, 0.7, 0]} ink={1.1} />
        </group>
        {/* chain on the felt */}
        <Inked geo={<torusGeometry args={[0.05, 0.012, 8, 16]} />} color="#d9a441" pos={[-0.78, 0.02, 0]} rot={[-Math.PI / 2, 0, 0.4]} ink={1.1} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

// ---------- S7: short camera-move clip (dolly-in with walk) ----------
export const StyleS7 = () => {
  const f = useCurrentFrame();
  const wall = useWallpaper('#e2cfa6', '#7e5a8a');
  const boards = useBoards();
  const t = Math.min(1, f / 119);
  const eased = t * t * (3 - 2 * t);
  const camZ = 9 - eased * 3.2;
  const camY = 1.9 + eased * 0.25;
  const walk = f / 36;
  return (
    <AbsoluteFill style={{background: '#1c1410'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, camY, camZ], fov: 40}}>
        <Light />
        <Wall z={-2.4} w={18} h={10} tex={wall} y={4} />
        <Floor tex={boards} z={-1} w={18} d={14} />
        <Figure look={costumeLook} walk={walk} z={0} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
