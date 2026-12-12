import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {CanvasTexture, IcosahedronGeometry, Object3D} from 'three';
import {Inked, INK} from './parts';

// Small lost-property office in a village hall: new content, built as real 3D geometry.
// Every wall, plank, shelf, bin, key and sheet of paper is its own solid. Textures only print
// text and pictures onto surfaces. Units: metres. The room is narrow (x -2.2..2.2) so the
// portrait frame shows the whole room. Each object has a reason to be where it is.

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
  <Inked geo={<sphereGeometry args={[r, 12, 8]} />} color={c} pos={p} ink={ink} />
);

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  return new CanvasTexture(cv);
};

// Seeded random so every render is identical.
const rnd = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Crumpled paper ball: icosphere with vertices pushed in and out, same offset for same position.
const crumpled = (seed: number, r: number) => {
  const g = new IcosahedronGeometry(r, 2);
  const rr = rnd(seed);
  const memo = new Map<string, number>();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let k = memo.get(key);
    if (k === undefined) { k = 1 + (rr() - 0.5) * 0.5; memo.set(key, k); }
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
};

const paperTex = (lines: string[], bg = '#efe7d2', head = '') =>
  tex(256, 320, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#2a2024';
    g.font = 'bold 26px sans-serif';
    if (head) g.fillText(head, 16, 44);
    g.font = '18px sans-serif';
    lines.forEach((l, i) => g.fillText(l, 16, 84 + i * 30));
  });

export const RoomScene = ({f = 0}: {f?: number}) => {
  const posters = useMemo(() => ({
    notice: paperTex(['Ein Schlüsselbund mit', 'blauem Anhänger, Fundnr. 41', 'abzuholen bis Freitag.'], '#f1e9d4', 'FUNDSACHEN'),
    rules: paperTex(['Bitte Fundnummer', 'angeben.', 'Mo-Fr 9-12 Uhr.'], '#e4ead7', 'BÜRO'),
    news: paperTex(['Brücke wieder offen.', 'Bürgermeister lobt', 'Freiwillige.', 'Wetter: Regen am', 'Mittwoch.'], '#e9e0c8', 'DER BOTE'),
    ledger: paperTex(['12  Geldbeutel  braun', '13  Schlüssel  2x', '14  Brille  Metall', '15  Handschuh  rot'], '#f4efdf', 'REGISTER'),
    calendar: tex(256, 320, (g) => {
      g.fillStyle = '#f6efde';
      g.fillRect(0, 0, 256, 320);
      g.fillStyle = '#8c2f2f';
      g.fillRect(0, 0, 256, 60);
      g.fillStyle = '#fff';
      g.font = 'bold 30px sans-serif';
      g.fillText('MÄRZ', 80, 42);
      g.fillStyle = INK;
      g.font = '18px sans-serif';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.fillText(String(r * 7 + c + 1), 14 + c * 34, 98 + r * 40);
      g.strokeStyle = '#8c2f2f';
      g.lineWidth = 3;
      g.beginPath(); g.arc(14 + 3 * 34 + 8, 98 + 40 - 6, 16, 0, Math.PI * 2); g.stroke();
    }),
    map: tex(256, 192, (g) => {
      g.fillStyle = '#d8c59a';
      g.fillRect(0, 0, 256, 192);
      g.strokeStyle = '#7a5a34';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(10, 150); g.quadraticCurveTo(90, 60, 140, 110); g.quadraticCurveTo(190, 150, 240, 40); g.stroke();
      g.strokeStyle = '#4a7a9a';
      g.lineWidth = 8;
      g.beginPath(); g.moveTo(30, 30); g.lineTo(120, 170); g.stroke();
      g.fillStyle = '#8c2f2f';
      [[60, 100], [170, 90], [200, 150]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); });
    }),
    label: tex(256, 128, (g) => {
      g.fillStyle = '#d9c9a3';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = INK;
      g.font = 'bold 44px sans-serif';
      g.textAlign = 'center';
      g.fillText('KARTON 7', 128, 62);
      g.fillStyle = '#8c2f2f';
      g.fillRect(20, 84, 216, 8);
    }),
    door: tex(256, 128, (g) => {
      g.fillStyle = '#e8dcbc';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = INK;
      g.font = 'bold 56px sans-serif';
      g.textAlign = 'center';
      g.fillText('BÜRO', 128, 84);
    }),
    newspaper: tex(256, 128, (g) => {
      g.fillStyle = '#e5dcc3';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = INK;
      g.font = 'bold 26px sans-serif';
      g.fillText('Brücke offen!', 12, 40);
      g.font = '14px sans-serif';
      g.fillText('Bericht Seite 3', 12, 70);
      g.fillRect(12, 84, 220, 4);
      g.fillRect(12, 96, 180, 3);
    }),
  }), []);

  const windowTarget = useMemo(() => {
    const t = new Object3D();
    t.position.set(0, 0.6, -0.4);
    return t;
  }, []);

  const planks = Array.from({length: 13}, (_, i) => {
    const cols = ['#8a5a36', '#9b6a40', '#7c4f2e', '#94603a'];
    return {x: -2.2 + 0.17 + i * 0.34, c: cols[i % 4], y: ((i * 37) % 7) * 0.004};
  });

  // stacked cardboard bins on the shelf: each one holds a few small leather goods, keys or glasses
  const bins: {y: number; z: number; c: string; tags: string[]}[] = [
    {y: 0.02, z: -1.4, c: '#b08a55', tags: ['#7a4a2a', '#2a3a5a']},
    {y: 0.02, z: -0.9, c: '#a48050', tags: ['#3a2a1a']},
    {y: 0.02, z: -0.4, c: '#b08a55', tags: ['#5a2a2a', '#2a2a2a', '#4a3a2a']},
    {y: 0.62, z: -1.4, c: '#9a7444', tags: ['#2a3a2a']},
    {y: 0.62, z: -0.9, c: '#b08a55', tags: ['#6a3a2a', '#2a2a3a']},
    {y: 0.62, z: -0.4, c: '#a48050', tags: []},
    {y: 1.22, z: -1.4, c: '#b08a55', tags: ['#7a3a3a']},
    {y: 1.22, z: -0.9, c: '#9a7444', tags: ['#2a2a2a', '#3a3a3a']},
  ];

  return (
    <>
      <fog attach="fog" args={['#1e1510', 6, 14]} />
      <hemisphereLight args={['#fff1dc', '#4a3020', 0.8]} />
      <ambientLight intensity={0.25} />

      {/* warm hanging lamp over the desk: main light, real shadows */}
      <pointLight position={[0.1, 2.9, -1.5]} intensity={0} distance={10} decay={2} color="#ffc57a" castShadow shadow-mapSize={[1024, 1024]} />
      {/* cool window light from outside, casts shadows through the blinds */}
      {/* the target must sit in the scene, otherwise the shadow camera aims at the origin */}
      <primitive object={windowTarget} />
      <directionalLight position={[-1.2, 3.2, -5.6]} target={windowTarget} intensity={2.2} color="#fff1da" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-camera-far={12} shadow-bias={-0.0006} shadow-normalBias={0.02} />
      {/* soft daylight fill from the room side: low, so the window shadows keep their contrast */}
      <directionalLight position={[0.5, 4, 6]} intensity={0.35} color="#ffe6c4" />

      {/* ---- shell ---- */}
      {planks.map((p, i) => <B key={'pl' + i} p={[p.x, -0.025 + p.y, 2.3]} s={[0.33, 0.05, 14]} c={p.c} ink={1.02} />)}
      {/* back wall with a real window opening (x -1.65..-0.35, y 1.09..2.91): the window light has to pass through it */}
      <B p={[-1.925, 1.8, -2.725]} s={[0.55, 3.6, 0.25]} c="#cdb58a" />
      <B p={[0.925, 1.8, -2.725]} s={[2.55, 3.6, 0.25]} c="#cdb58a" />
      <B p={[-1.0, 3.255, -2.725]} s={[1.3, 0.69, 0.25]} c="#cdb58a" />
      <B p={[-1.0, 0.545, -2.725]} s={[1.3, 1.09, 0.25]} c="#cdb58a" />
      <B p={[-2.325, 1.8, 2.3]} s={[0.25, 3.6, 14]} c="#c4a87e" />
      <B p={[2.325, 1.8, 2.3]} s={[0.25, 3.6, 14]} c="#c4a87e" />
      <B p={[0, 3.725, 2.3]} s={[4.9, 0.25, 14]} c="#e6dccb" />
      {Array.from({length: 11}, (_, i) => (
        <B key={'st' + i} p={[-2.0 + i * 0.4, 1.8, -2.57]} s={[0.07, 3.6, 0.06]} c="#9a5a44" ink={1.05} />
      ))}
      <B p={[0, 0.11, -2.57]} s={[4.4, 0.22, 0.08]} c="#f0e6d2" />
      <B p={[-2.17, 0.11, 2.3]} s={[0.08, 0.22, 14]} c="#f0e6d2" />
      <B p={[2.17, 0.11, 2.3]} s={[0.08, 0.22, 14]} c="#f0e6d2" />

      {/* ---- window in the back wall, centred at x -1.0 ---- */}
      <mesh position={[-1.0, 2.0, -2.58]}>
        <planeGeometry args={[1.3, 1.6]} />
        <meshBasicMaterial color="#9ccbe8" />
      </mesh>
      <B p={[-1.0, 2.85, -2.5]} s={[1.5, 0.12, 0.14]} c="#f2ead8" />
      <B p={[-1.0, 1.15, -2.5]} s={[1.5, 0.12, 0.14]} c="#f2ead8" />
      <B p={[-1.65, 2.0, -2.5]} s={[0.1, 1.8, 0.14]} c="#f2ead8" />
      <B p={[-0.35, 2.0, -2.5]} s={[0.1, 1.8, 0.14]} c="#f2ead8" />
      <B p={[-1.0, 2.0, -2.5]} s={[0.05, 1.7, 0.12]} c="#f2ead8" />
      <B p={[-1.0, 2.0, -2.5]} s={[1.3, 0.05, 0.12]} c="#f2ead8" />
      <B p={[-1.0, 1.08, -2.38]} s={[1.6, 0.06, 0.32]} c="#e6dccb" />
      {Array.from({length: 7}, (_, i) => (
        <B key={'bl' + i} p={[-1.0, 1.25 + i * 0.25, -2.45]} s={[1.2, 0.04, 0.02]} c="#e6dccb" r={[-0.28 + Math.sin(f / 45 + i) * 0.04, 0, 0]} ink={1.05} />
      ))}
      {/* objects on the sill: a plant pot and a bottle */}
      <C p={[-1.45, 1.18, -2.3]} r={0.07} h={0.14} c="#8a4b2e" seg={12} />
      <S p={[-1.45, 1.36, -2.3]} r={0.09} c="#3f7a3a" ink={1.06} />
      <C p={[-0.7, 1.22, -2.3]} r={0.04} h={0.22} c="#6a8a6a" seg={10} />

      {/* ---- pinboard, right of the window, with the clock above it ---- */}
      <B p={[1.2, 1.9, -2.5]} s={[1.2, 1.0, 0.05]} c="#b88a55" />
      <mesh position={[1.05, 1.95, -2.47]} rotation={[0, 0, 0.06]}>
        <planeGeometry args={[0.3, 0.4]} />
        <meshStandardMaterial map={posters.notice} />
      </mesh>
      <mesh position={[1.4, 2.0, -2.47]} rotation={[0, 0, -0.07]}>
        <planeGeometry args={[0.3, 0.4]} />
        <meshStandardMaterial map={posters.news} />
      </mesh>
      <mesh position={[1.75, 1.7, -2.47]} rotation={[0, 0, 0.1]}>
        <planeGeometry args={[0.3, 0.4]} />
        <meshStandardMaterial map={posters.rules} />
      </mesh>
      <mesh position={[1.4, 1.55, -2.47]} rotation={[0, 0, -0.04]}>
        <planeGeometry args={[0.46, 0.34]} />
        <meshStandardMaterial map={posters.map} />
      </mesh>
      {[[1.05, 2.12], [1.4, 2.2], [1.75, 1.9], [1.4, 1.73]].map(([x, y], i) => (
        <S key={'pn' + i} p={[x, y, -2.42]} r={0.022} c="#b8322a" ink={1.3} />
      ))}
      {/* clock centred above the board, clear of the window frame */}
      <C p={[1.2, 2.82, -2.5]} r={0.22} h={0.06} c="#e6dccb" rot={[Math.PI / 2, 0, 0]} />
      <C p={[1.2, 2.82, -2.46]} r={0.19} h={0.02} c="#f6efdc" rot={[Math.PI / 2, 0, 0]} ink={1.02} />
      <group position={[1.2, 2.82, -2.44]} rotation={[0, 0, 0.5 - (f / 108000) * Math.PI * 2]}>
        <B p={[0, 0.06, 0]} s={[0.025, 0.12, 0.01]} c={INK} ink={0} />
      </group>
      <group position={[1.2, 2.82, -2.44]} rotation={[0, 0, -1.2 - (f / 1800) * Math.PI * 2]}>
        <B p={[0, 0.09, 0]} s={[0.018, 0.18, 0.01]} c={INK} ink={0} />
      </group>
      {Array.from({length: 12}, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <mesh key={'ck' + i} position={[1.2 + Math.sin(a) * 0.16, 2.82 + Math.cos(a) * 0.16, -2.44]}><circleGeometry args={[0.012, 8]} /><meshBasicMaterial color={INK} /></mesh>;
      })}
      {/* light switch and socket beside the board */}
      <B p={[2.0, 1.2, -2.58]} s={[0.1, 0.14, 0.03]} c="#efe9da" ink={1.04} />
      <B p={[1.85, 0.9, -2.58]} s={[0.1, 0.1, 0.03]} c="#efe9da" ink={1.04} />

      {/* ---- desk (centre x 0.1) with drawer, lamp, ledger, stamp, newspaper, phone, cup, pens ---- */}
      <B p={[0.1, 0.78, -1.5]} s={[1.8, 0.08, 0.8]} c="#6b4226" />
      <B p={[-0.77, 0.38, -1.5]} s={[0.07, 0.74, 0.76]} c="#5a3620" />
      <B p={[0.97, 0.38, -1.5]} s={[0.07, 0.74, 0.76]} c="#5a3620" />
      <B p={[0.1, 0.6, -1.08]} s={[0.9, 0.2, 0.03]} c="#6b4226" />
      <S p={[0.1, 0.62, -1.05]} r={0.02} c="#c9a13a" ink={1.2} />
      {/* pen cup */}
      <C p={[0.75, 0.9, -1.75]} r={0.05} h={0.2} c="#8c2f2f" seg={12} />
      {[[0.72, 1.07, -1.76, 0.2], [0.78, 1.04, -1.72, -0.3], [0.74, 1.06, -1.78, 0.5]].map(([x, y, z, rz], i) => (
        <B key={'pen' + i} p={[x, y, z]} s={[0.01, 0.18, 0.01]} c={['#2a2a40', '#1a1a1a', '#2a4a2a'][i]} r={[0, 0, rz]} ink={1.02} />
      ))}
      {/* ledger, open */}
      <B p={[-0.25, 0.83, -1.4]} s={[0.34, 0.02, 0.26]} c="#7a2f2f" />
      <B p={[-0.37, 0.845, -1.4]} s={[0.16, 0.01, 0.24]} c="#f4efdf" r={[0, 0, 0.02]} map={posters.ledger} ink={1.01} />
      <B p={[-0.13, 0.845, -1.4]} s={[0.16, 0.01, 0.24]} c="#f4efdf" r={[0, 0, -0.02]} map={posters.ledger} ink={1.01} />
      {/* rubber stamp and ink pad */}
      <B p={[-0.6, 0.85, -1.15]} s={[0.22, 0.02, 0.16]} c="#3a2a6a" ink={1.02} />
      <C p={[-0.6, 0.96, -1.15]} r={0.03} h={0.12} c="#2a1a10" seg={10} />
      <B p={[-0.6, 0.91, -1.15]} s={[0.09, 0.02, 0.09]} c="#222" ink={1.02} />
      {/* newspaper folded on the right */}
      <B p={[0.6, 0.83, -1.18]} s={[0.4, 0.02, 0.28]} c="#e5dcc3" r={[0, -0.1, 0]} map={posters.newspaper} ink={1.01} />
      {/* desk phone */}
      <B p={[0.55, 0.86, -1.5]} s={[0.22, 0.1, 0.18]} c="#2a2a2a" ink={1.05} />
      <C p={[0.55, 0.94, -1.5]} r={0.02} h={0.18} c="#222" rot={[0, 0, Math.PI / 2]} seg={8} ink={1.1} />
      {/* cup with a saucer */}
      <C p={[-0.5, 0.83, -1.6]} r={0.09} h={0.01} c="#e8dfc8" seg={18} ink={1.03} />
      <C p={[-0.5, 0.9, -1.6]} r={0.06} h={0.12} c="#f1ead6" seg={14} ink={1.06} />
      {/* desk lamp (green cone shade) */}
      <C p={[0.9, 0.845, -1.2]} r={0.07} h={0.02} c="#2a2a2a" seg={14} ink={1.04} />
      <C p={[0.9, 0.98, -1.2]} r={0.012} h={0.28} c="#2a2a2a" seg={8} ink={1.05} />
      <Inked geo={<coneGeometry args={[0.13, 0.16, 18, 1, true]} />} color="#2f6a4a" pos={[0.9, 1.05, -1.2]} rot={[Math.PI, 0, 0]} ink={1.06} />
      {/* stack of books and a glass */}
      {[0, 1, 2, 3].map((i) => <B key={'bk' + i} p={[0.5, 0.84 + i * 0.05, -1.92]} s={[0.22, 0.05, 0.16]} c={['#7a2f2f', '#2f4a7a', '#4a6a2f', '#c9a13a'][i]} r={[0, 0.12 * i - 0.1, 0]} ink={1.04} />)}
      {/* papers scattered on the desk */}
      {[[0.1, 0.83, -1.35, 0.2], [0.35, 0.83, -1.62, -0.4], [-0.1, 0.83, -1.7, 0.6], [0.45, 0.83, -1.3, 0.1]].map(([x, y, z, ry], i) => (
        <B key={'pp' + i} p={[x, y, z]} s={[0.26, 0.008, 0.2]} c={i % 2 ? '#efe7d2' : '#e2d6b8'} r={[0, ry, 0]} ink={1.01} />
      ))}

      {/* ---- chair at the desk ---- */}
      <B p={[0.1, 0.48, -0.85]} s={[0.46, 0.06, 0.46]} c="#5a3620" />
      <B p={[0.1, 0.8, -0.63]} s={[0.46, 0.55, 0.06]} c="#5a3620" />
      {[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([dx, dz], i) => (
        <B key={'cl' + i} p={[0.1 + dx, 0.22, -0.85 + dz]} s={[0.05, 0.44, 0.05]} c="#3a2616" />
      ))}

      {/* ---- filing cabinet, left back ---- */}
      <B p={[-1.85, 0.75, -2.0]} s={[0.6, 1.5, 0.5]} c="#5b6a72" />
      {[0.35, 0.72, 1.09].map((y) => <B key={'fs' + y} p={[-1.85, y, -1.74]} s={[0.56, 0.02, 0.02]} c="#3e4a50" ink={1.02} />)}
      {[0.35, 0.72, 1.09].map((y) => <B key={'fh' + y} p={[-1.85, y + 0.12, -1.73]} s={[0.18, 0.03, 0.03]} c="#c9c2b0" ink={1.02} />)}
      {/* small label holders on each drawer */}
      {[0.35, 0.72, 1.09].map((y) => <B key={'fl' + y} p={[-1.85, y - 0.2, -1.73]} s={[0.2, 0.07, 0.01]} c="#f0e8d0" ink={1.02} />)}
      {/* round dial and papers on top of the cabinet */}
      <B p={[-1.85, 1.53, -2.0]} s={[0.45, 0.02, 0.36]} c="#6b7a82" ink={1.02} />
      <B p={[-1.85, 1.55, -2.0]} s={[0.3, 0.02, 0.22]} c="#efe9da" r={[0, 0.2, 0]} ink={1.01} />
      <C p={[-1.6, 1.56, -1.82]} r={0.04} h={0.04} c="#c9a13a" seg={12} />

      {/* ---- shelving unit along the left wall, bins with labels ---- */}
      {[-1.4, -0.4].map((z) => <B key={'up' + z} p={[-1.95, 0.95, z]} s={[0.04, 1.9, 0.04]} c="#5a3a24" />)}
      {[0.02, 0.62, 1.22, 1.82].map((y) => <B key={'sh' + y} p={[-1.95, y, -0.9]} s={[0.42, 0.04, 1.1]} c="#6a4628" />)}
      {bins.map((b, i) => (
        <group key={'bin' + i}>
          <B p={[-1.95, b.y + 0.15, b.z]} s={[0.32, 0.26, 0.36]} c={b.c} ink={1.03} />
          <mesh position={[-1.79, b.y + 0.15, b.z]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.2, 0.12]} />
            <meshStandardMaterial map={posters.label} />
          </mesh>
          {b.tags.map((t, j) => <B key={'t' + j} p={[-1.95 + j * 0.06, b.y + 0.3, b.z - 0.1 + j * 0.1]} s={[0.1, 0.03, 0.07]} c={t} ink={1.02} />)}
        </group>
      ))}
      {/* label board at the top of the shelves */}
      {/* calendar on the left wall, above the shelving */}
      <mesh position={[-2.19, 2.25, -0.25]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.4, 0.52]} />
        <meshStandardMaterial map={posters.calendar} />
      </mesh>

      {/* ---- key board on the left wall: hooks with keys on them ---- */}
      <B p={[-2.17, 1.5, 0.7]} s={[0.04, 0.8, 0.9]} c="#b48a58" ink={1.03} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const y = 1.1 + (i % 4) * 0.22;
        const z = 0.4 + Math.floor(i / 4) * 0.5;
        return (
          <group key={'kb' + i}>
            <C p={[-2.14, y + 0.02, z]} r={0.01} h={0.04} c="#8a8a8a" rot={[0, 0, Math.PI / 2]} seg={6} ink={1.1} />
            <Inked geo={<torusGeometry args={[0.02, 0.004, 8, 14]} />} color={i % 2 ? '#c9a13a' : '#9a9a9a'} pos={[-2.12, y - 0.03, z]} rot={[0, Math.PI / 2, 0]} ink={1.2} />
            <B p={[-2.12, y - 0.1, z]} s={[0.01, 0.08, 0.008]} c={i % 2 ? '#c9a13a' : '#9a9a9a'} ink={1.1} />
          </group>
        );
      })}

      {/* ---- door on the right wall with sign ---- */}
      <B p={[2.17, 1.05, 0.9]} s={[0.04, 2.1, 0.9]} c="#4a6a52" ink={1.03} />
            <mesh position={[2.14, 1.6, 0.9]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.44, 0.22]} />
        <meshStandardMaterial map={posters.door} />
      </mesh>
      <S p={[2.12, 1.0, 1.15]} r={0.04} c="#c9a13a" ink={1.2} />
      <B p={[2.12, 0.8, 1.15]} s={[0.04, 0.14, 0.04]} c="#c9a13a" ink={1.1} />

      {/* ---- coat rack, front-right ---- */}
      <C p={[1.6, 0.9, 0.4]} r={0.03} h={1.8} c="#4a3020" />
      <C p={[1.6, 0.02, 0.4]} r={0.2} h={0.04} c="#4a3020" />
      {[0, 1, 2, 3].map((i) => (
        <B key={'ca' + i} p={[1.6 + Math.cos(i * 1.57) * 0.12, 1.8, 0.4 + Math.sin(i * 1.57) * 0.12]} s={[0.03, 0.03, 0.22]} c="#4a3020" r={[0, i * 1.57, 0]} ink={1.05} />
      ))}
      <B p={[1.8, 1.4, 0.4]} s={[0.3, 0.6, 0.1]} c="#8a2e2e" />
      <B p={[1.8, 1.74, 0.4]} s={[0.34, 0.1, 0.14]} c="#6a1e1e" />

      {/* ---- crates and a tied bundle on the floor, behind the figure line ---- */}
      <B p={[-0.9, 0.2, -0.25]} s={[0.6, 0.4, 0.5]} c="#9a7444" />
      <B p={[-0.9, 0.425, -0.25]} s={[0.62, 0.05, 0.52]} c="#7a5a34" ink={1.02} />
      <B p={[-0.9, 0.56, -0.2]} s={[0.4, 0.22, 0.36]} c="#b08a55" r={[0, 0.2, 0]} />
      <B p={[-0.2, 0.1, -0.3]} s={[0.56, 0.2, 0.42]} c="#8a6a44" r={[0, -0.15, 0]} />
      <B p={[-0.2, 0.22, -0.3]} s={[0.1, 0.04, 0.44]} c="#c9a13a" ink={1.02} />
      {/* wastebasket under the desk, with crumpled paper */}
      <Inked geo={<cylinderGeometry args={[0.14, 0.11, 0.34, 16, 1, true]} />} color="#6a6a6a" pos={[0.62, 0.17, -1.45]} ink={1.04} />
      <Inked geo={<primitive object={crumpled(3, 0.085)} attach="geometry" />} color="#ece4cc" pos={[0.62, 0.36, -1.45]} rot={[0.4, 0.7, 0.2]} ink={1.04} />
      <Inked geo={<primitive object={crumpled(5, 0.065)} attach="geometry" />} color="#e2d8bd" pos={[0.56, 0.3, -1.52]} rot={[0.1, 1.3, 0.5]} ink={1.04} />
      <Inked geo={<primitive object={crumpled(9, 0.05)} attach="geometry" />} color="#f1e9d4" pos={[0.67, 0.31, -1.41]} rot={[0.9, 0.2, 0.1]} ink={1.04} />
      <Inked geo={<primitive object={crumpled(12, 0.06)} attach="geometry" />} color="#ece4cc" pos={[0.9, 0.06, -1.1]} rot={[1.2, 0.3, 0.6]} ink={1.04} />

      {/* ---- potted plant by the door ---- */}
      <C p={[1.6, 0.22, -1.9]} r={0.2} h={0.36} c="#8a4b2e" seg={14} />
      {[[0, 0.55, 0, 0.3], [0.14, 0.68, 0.08, -0.2], [-0.14, 0.64, -0.08, 0.5], [0.06, 0.82, -0.1, 0.1]].map(([dx, dy, dz, ry], i) => (
        <Inked key={'lf' + i} geo={<sphereGeometry args={[0.14, 12, 8]} />} color="#3f7a3a" pos={[1.6 + dx, dy, -1.9 + dz]} rot={[0.3, ry, 0.6]} scale={[0.5, 1.1, 0.18]} ink={1.05} />
      ))}

      {/* ---- hanging lamp over the desk ---- */}
      <group position={[0.1, 3.7, -1.5]} rotation={[0, 0, Math.sin(f / 50) * 0.025]}>
        <C p={[0, -0.5, 0]} r={0.008} h={1.0} c="#2a2a2a" seg={6} ink={0} />
        <Inked geo={<coneGeometry args={[0.36, 0.28, 22, 1, true]} />} color="#e8d3a0" pos={[0, -1.1, 0]} rot={[Math.PI, 0, 0]} ink={1.04} />
        <mesh position={[0, -1.2, 0]}>
          <sphereGeometry args={[0.08, 12, 8]} />
          <meshBasicMaterial color="#8a7a5a" />
        </mesh>
      </group>

    </>
  );
};

// Still composition: one room view, full 1080x1920 frame. The frame drives the clock, blinds and lamp.
export const StyleRoom = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#1e1510'}}>
      <ThreeCanvas width={1080} height={1920} shadows onCreated={level} camera={{position: [0, 1.6, 4.8], fov: 58}}>
        <RoomScene f={f} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
