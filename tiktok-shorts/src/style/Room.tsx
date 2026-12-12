import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CanvasTexture} from 'three';
import {Inked, INK} from './parts';

// Full 3D interior: every wall, plank, blind and prop is its own solid geometry.
// Textures only add surface detail (paper print, map, label). Units: metres.

const level = (state: any) => {
  const c = state.camera;
  c.lookAt(c.position.x, c.position.y, c.position.z - 1);
};

const B = ({p, s, c, r = [0, 0, 0], ink = 1.03, map}: {
  p: [number, number, number]; s: [number, number, number]; c: string;
  r?: [number, number, number]; ink?: number; map?: CanvasTexture;
}) => <Inked geo={<boxGeometry args={s} />} color={c} pos={p} rot={r} ink={ink} map={map} />;

const C = ({p, r, h, c, rot = [0, 0, 0], seg = 20, ink = 1.04}: {
  p: [number, number, number]; r: number; h: number; c: string; rot?: [number, number, number]; seg?: number; ink?: number;
}) => <Inked geo={<cylinderGeometry args={[r, r, h, seg]} />} color={c} pos={p} rot={rot} ink={ink} />;

const S = ({p, r, c, ink = 1.1}: {p: [number, number, number]; r: number; c: string; ink?: number}) => (
  <Inked geo={<sphereGeometry args={[r, 14, 10]} />} color={c} pos={p} ink={ink} />
);

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  return new CanvasTexture(cv);
};

// Seeded number generator so every render is identical.
const rnd = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

export const RoomScene = () => {
  const labelTex = useMemo(
    () => tex(256, 128, (g) => {
      g.fillStyle = '#d9c9a3';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = INK;
      g.font = 'bold 54px sans-serif';
      g.textAlign = 'center';
      g.fillText('AKTEN', 128, 78);
      g.fillStyle = '#8c2f2f';
      g.fillRect(20, 96, 216, 8);
    }),
    [],
  );
  const mapTex = useMemo(
    () => tex(256, 192, (g) => {
      g.fillStyle = '#d8c59a';
      g.fillRect(0, 0, 256, 192);
      g.strokeStyle = '#7a5a34';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(10, 150); g.quadraticCurveTo(90, 60, 140, 110); g.quadraticCurveTo(190, 150, 240, 40);
      g.stroke();
      g.strokeStyle = '#4a7a9a';
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(30, 30); g.lineTo(120, 170);
      g.stroke();
      g.fillStyle = '#8c2f2f';
      [[60, 100], [170, 90], [200, 150]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); });
    }),
    [],
  );
  const dust = useMemo(() => {
    const r = rnd(7);
    return Array.from({length: 40}, () => [-2.2 + r() * 2.6, 0.6 + r() * 2.8, -1.2 + r() * 2.2] as [number, number, number]);
  }, []);

  // planks: boards run front to back across the floor
  const planks = Array.from({length: 22}, (_, i) => {
    const cols = ['#8a5a36', '#9b6a40', '#7c4f2e', '#94603a'];
    const jitter = ((i * 37) % 7) * 0.004;
    return {x: -3.96 + 0.18 + i * 0.36, c: cols[i % 4], y: jitter};
  });

  return (
    <>
      <fog attach="fog" args={['#1e1510', 7, 16]} />
      <hemisphereLight args={['#fff1dc', '#4a3020', 0.55]} />
      <ambientLight intensity={0.25} />

      {/* warm hanging lamp: the main light, casts real shadows */}
      <pointLight position={[0, 3.0, -1.2]} intensity={14} distance={12} decay={2} color="#ffc57a" castShadow shadow-mapSize={[1024, 1024]} />
      {/* window light, cool, from behind the left window */}
      <directionalLight position={[-2.6, 3.4, -4.5]} target-position={[0, 0.5, 0]} intensity={1.1} color="#cfe4ff" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-camera-far={14} />

      {/* ---- shell: floor, walls, ceiling, all solid ---- */}
      {planks.map((p, i) => <B key={'pl' + i} p={[p.x, -0.025 + p.y, 0]} s={[0.34, 0.05, 6.2]} c={p.c} ink={1.02} />)}
      <B p={[0, 2.1, -3.125]} s={[8.0, 4.2, 0.25]} c="#cdb58a" />
      <B p={[-4.125, 2.1, -0.1]} s={[0.25, 4.2, 6.2]} c="#c4a87e" />
      <B p={[4.125, 2.1, -0.1]} s={[0.25, 4.2, 6.2]} c="#c4a87e" />
      <B p={[0, 4.225, -0.1]} s={[8.5, 0.25, 6.2]} c="#e6dccb" />
      {/* raised wallpaper stripes on the back wall (real relief) */}
      {Array.from({length: 17}, (_, i) => (
        <B key={'st' + i} p={[-3.8 + i * 0.475, 2.1, -2.97]} s={[0.07, 4.2, 0.06]} c="#9a5a44" ink={1.05} />
      ))}
      {/* skirting boards */}
      <B p={[0, 0.11, -2.95]} s={[8, 0.22, 0.08]} c="#f0e6d2" />
      <B p={[-3.95, 0.11, -0.1]} s={[0.08, 0.22, 6.2]} c="#f0e6d2" />
      <B p={[3.95, 0.11, -0.1]} s={[0.08, 0.22, 6.2]} c="#f0e6d2" />

      {/* ---- window in the back wall ---- */}
      <mesh position={[-2, 2.3, -2.98]}>
        <planeGeometry args={[1.7, 2.1]} />
        <meshBasicMaterial color="#9ccbe8" />
      </mesh>
      <B p={[-2, 3.3, -2.9]} s={[1.9, 0.14, 0.16]} c="#f2ead8" />
      <B p={[-2, 1.2, -2.9]} s={[1.9, 0.14, 0.16]} c="#f2ead8" />
      <B p={[-2.95, 2.25, -2.9]} s={[0.14, 2.2, 0.16]} c="#f2ead8" />
      <B p={[-1.05, 2.25, -2.9]} s={[0.14, 2.2, 0.16]} c="#f2ead8" />
      <B p={[-2, 2.25, -2.9]} s={[0.07, 2.1, 0.12]} c="#f2ead8" />
      <B p={[-2, 2.3, -2.9]} s={[1.9, 0.06, 0.12]} c="#f2ead8" />
      {/* blind slats, tilted */}
      {Array.from({length: 9}, (_, i) => (
        <B key={'bl' + i} p={[-2, 1.35 + i * 0.22, -2.82]} s={[1.7, 0.04, 0.02]} c="#e6dccb" r={[-0.28, 0, 0]} ink={1.05} />
      ))}

      {/* ---- desk with drawer, lamp, papers, cup, books ---- */}
      <B p={[0.6, 0.78, -1.6]} s={[2.2, 0.08, 0.9]} c="#6b4226" />
      <B p={[-0.42, 0.38, -1.6]} s={[0.07, 0.74, 0.85]} c="#5a3620" />
      <B p={[1.62, 0.38, -1.6]} s={[0.07, 0.74, 0.85]} c="#5a3620" />
      <B p={[0.6, 0.6, -1.13]} s={[1.0, 0.2, 0.03]} c="#6b4226" />
      <S p={[0.6, 0.62, -1.1]} r={0.025} c="#c9a13a" ink={1.2} />
      <C p={[-0.2, 0.84, -1.7]} r={0.02} h={0.1} c="#2a2a2a" />
      <Inked geo={<coneGeometry args={[0.2, 0.22, 20, 1, true]} />} color="#2f6a4a" pos={[-0.2, 1.06, -1.7]} rot={[Math.PI, 0, 0]} ink={1.06} />
      {[[0.1, 0.83, -1.35, 0.2], [0.35, 0.83, -1.75, -0.4], [0.9, 0.83, -1.3, 0.6], [1.25, 0.83, -1.6, -0.1], [0.5, 0.83, -1.95, 0.1]].map(([x, y, z, ry], i) => (
        <B key={'pp' + i} p={[x, y, z]} s={[0.3, 0.008, 0.22]} c={i % 2 ? '#efe7d2' : '#e2d6b8'} r={[0, ry, 0]} ink={1.01} />
      ))}
      <C p={[1.2, 0.9, -1.4]} r={0.07} h={0.12} c="#f1ead6" ink={1.06} />
      {[0, 1, 2].map((i) => <B key={'bk' + i} p={[1.5, 0.84 + i * 0.05, -1.8]} s={[0.2, 0.05, 0.14]} c={['#7a2f2f', '#2f4a7a', '#4a6a2f'][i]} r={[0, 0.15 * i, 0]} ink={1.04} />)}

      {/* chair */}
      <B p={[0.6, 0.48, -0.95]} s={[0.5, 0.06, 0.5]} c="#5a3620" />
      <B p={[0.6, 0.8, -0.72]} s={[0.5, 0.55, 0.06]} c="#5a3620" />
      {[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([dx, dz], i) => (
        <B key={'cl' + i} p={[0.6 + dx, 0.22, -0.95 + dz]} s={[0.05, 0.44, 0.05]} c="#3a2616" />
      ))}

      {/* ---- filing cabinet ---- */}
      <B p={[-2.6, 0.8, -2.5]} s={[0.7, 1.6, 0.6]} c="#5b6a72" />
      {[0.4, 0.8, 1.2].map((y) => <B key={'fs' + y} p={[-2.6, y, -2.19]} s={[0.66, 0.02, 0.02]} c="#3e4a50" ink={1.02} />)}
      {[0.4, 0.8, 1.2, 1.5].map((y) => <B key={'fh' + y} p={[-2.6, y - 0.12, -2.16]} s={[0.2, 0.03, 0.03]} c="#c9c2b0" ink={1.02} />)}

      {/* ---- pinboard with papers, pins and a map ---- */}
      <B p={[1.5, 2.2, -2.92]} s={[1.8, 1.2, 0.05]} c="#b88a55" />
      {[
        [1.0, 2.5, 0.12], [1.9, 2.45, -0.05], [1.3, 1.95, 0.02], [2.0, 2.0, 0.1],
      ].map(([dx, dy, rz], i) => (
        <B key={'pa' + i} p={[1.5 + dx - 1.5, 2.2 + dy - 2.2 + 0.0, -2.87]} s={[0.36, 0.44, 0.01]} c="#efe7d2" r={[0, 0, rz]} ink={1.01} />
      ))}
      {[[1.0, 2.5], [1.9, 2.45], [1.3, 1.95], [2.0, 2.0]].map(([x, y], i) => (
        <S key={'pn' + i} p={[x, y, -2.8]} r={0.025} c="#b8322a" ink={1.3} />
      ))}
      <mesh position={[1.9, 2.4, -2.85]} rotation={[0, 0, -0.08]}>
        <planeGeometry args={[0.46, 0.34]} />
        <meshStandardMaterial map={mapTex} />
      </mesh>

      {/* ---- wall clock on the back wall ---- */}
      <C p={[-0.7, 3.0, -2.84]} r={0.3} h={0.08} c="#e6dccb" rot={[Math.PI / 2, 0, 0]} />
      <C p={[-0.7, 3.0, -2.8]} r={0.26} h={0.02} c="#f6efdc" rot={[Math.PI / 2, 0, 0]} ink={1.02} />
      <group position={[-0.7, 3.0, -2.78]} rotation={[0, 0, 0.5]}>
        <B p={[0, 0.07, 0]} s={[0.03, 0.14, 0.01]} c={INK} ink={0} />
      </group>
      <group position={[-0.7, 3.0, -2.78]} rotation={[0, 0, -1.2]}>
        <B p={[0, 0.11, 0]} s={[0.02, 0.22, 0.01]} c={INK} ink={0} />
      </group>

      {/* ---- coat rack with coat ---- */}
      <C p={[3.1, 0.9, -1.9]} r={0.03} h={1.8} c="#4a3020" />
      <C p={[3.1, 0.02, -1.9]} r={0.2} h={0.04} c="#4a3020" />
      {[0, 1, 2, 3].map((i) => (
        <B key={'ca' + i} p={[3.1 + Math.cos(i * 1.57) * 0.12, 1.8, -1.9 + Math.sin(i * 1.57) * 0.12]} s={[0.03, 0.03, 0.22]} c="#4a3020" r={[0, i * 1.57, 0]} ink={1.05} />
      ))}
      <B p={[3.1, 1.45, -1.9]} s={[0.36, 0.62, 0.12]} c="#3a4a5a" />
      <B p={[3.1, 1.8, -1.9]} s={[0.4, 0.1, 0.14]} c="#2a3a4a" />

      {/* ---- box stack with printed label ---- */}
      <B p={[2.8, 0.2, 0.5]} s={[0.5, 0.4, 0.5]} c="#b08a55" />
      <B p={[2.8, 0.2, 0.76]} s={[0.46, 0.36, 0.005]} c="#e9dfc4" map={labelTex} ink={1.01} />
      <B p={[2.8, 0.6, 0.5]} s={[0.4, 0.3, 0.4]} c="#9a7444" />
      <B p={[3.25, 0.15, 0.2]} s={[0.42, 0.3, 0.42]} c="#a48050" r={[0, 0.3, 0]} />

      {/* ---- wall shelf with books (left wall) ---- */}
      <B p={[-3.8, 2.6, 0.4]} s={[0.3, 0.04, 1.2]} c="#5a3a24" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <B key={'bo' + i} p={[-3.8, 2.7, -0.15 + i * 0.16]} s={[0.22, 0.2 + (i % 3) * 0.03, 0.1]} c={['#7a2f2f', '#2f4a7a', '#c9a13a', '#4a6a2f', '#5a3a6a', '#8a5a2f'][i]} ink={1.03} />
      ))}

      {/* ---- potted plant in the corner ---- */}
      <C p={[-3.1, 0.2, 0.8]} r={0.25} h={0.4} c="#8a4b2e" seg={18} />
      {[[0, 0.7, 0, 0.3], [0.2, 0.9, 0.1, -0.2], [-0.2, 0.85, -0.1, 0.5], [0.1, 1.05, -0.15, 0.1]].map(([dx, dy, dz, ry], i) => (
        <Inked key={'lf' + i} geo={<coneGeometry args={[0.2, 0.5, 6]} />} color="#3f7a3a" pos={[-3.1 + dx, dy, 0.8 + dz]} rot={[0.3, ry, 0.6]} ink={1.05} />
      ))}

      {/* ---- hanging lamp shade and bulb ---- */}
      <C p={[0, 3.7, -1.2]} r={0.01} h={1.0} c="#2a2a2a" seg={6} ink={0} />
      <Inked geo={<coneGeometry args={[0.45, 0.35, 24, 1, true]} />} color="#e8d3a0" pos={[0, 3.1, -1.2]} rot={[Math.PI, 0, 0]} ink={1.04} />
      <mesh position={[0, 3.0, -1.2]}>
        <sphereGeometry args={[0.1, 14, 10]} />
        <meshBasicMaterial color="#fff1c4" />
      </mesh>

      {/* ---- dust in the window light ---- */}
      {dust.map((p, i) => (
        <mesh key={'d' + i} position={p}>
          <sphereGeometry args={[0.012, 6, 4]} />
          <meshBasicMaterial color="#fff6e0" transparent opacity={0.6} />
        </mesh>
      ))}
    </>
  );
};

// Still composition: one room view, full 1080x1920 frame.
export const StyleRoom = () => (
  <AbsoluteFill style={{background: '#1e1510'}}>
    <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 1.7, 5.6], fov: 52}}>
      <RoomScene />
    </ThreeCanvas>
  </AbsoluteFill>
);
