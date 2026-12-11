import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Object3D, RepeatWrapping, Texture} from 'three';
import {FitoutKey, firstMap, useFitout} from '../lib/glb';

// Phase 3: one indoor room ("Lesezimmer") built from CC0 furniture and textures.
// Camera = translation of the world. The camera stays on the z axis at z=7 and looks
// toward -z. Moving the camera forward (toward the room) moves the world toward +z.
// Lighting = two presets: evening (warm lamp) and day (cold window light).

const KEYS: FitoutKey[] = [
  'chair.arm-classic', 'table.coffee-round', 'table.side-low', 'shelf.display-oak',
  'decor.books', 'plant.floor-tall', 'floor.oak', 'wall.plaster-white',
];

type Cam = {name: string; off: [number, number, number]};
export const CAMS: Cam[] = [
  {name: 'wide', off: [0, 0, 0]},
  {name: 'medium', off: [0.7, 0.2, 2.2]},
  {name: 'close', off: [1.0, 0.4, 3.8]},
];

type Light = {name: string};
export const LIGHTS: Light[] = [{name: 'evening'}, {name: 'day'}];

const clonePlaced = (o: Object3D, p: [number, number, number], ry = 0) => {
  const c = o.clone(true);
  c.position.set(...p);
  c.rotation.set(0, ry, 0);
  return c;
};

const withRepeat = (t: Texture | null, rx: number, ry: number) => {
  if (!t) return null;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
};

const Lights = ({lit}: {lit: string}) => {
  if (lit === 'evening') {
    return (
      <>
        <ambientLight intensity={0.55} color="#4a3d5e" />
        <pointLight position={[0.5, 2.3, -2.0]} intensity={9} color="#ffb060" distance={9} />
        <directionalLight position={[-4, 3, 1]} intensity={0.35} color="#7088c0" />
      </>
    );
  }
  return (
    <>
      <ambientLight intensity={0.9} color="#dfe8ff" />
      <directionalLight position={[-4, 4, 2]} intensity={1.6} color="#fff4e0" />
      <pointLight position={[0.5, 2.3, -2.0]} intensity={1.5} color="#ffe0b0" distance={9} />
    </>
  );
};

type Items = {
  floorMap: Texture | null;
  wallMap: Texture | null;
  objs: {o: Object3D; key: string}[];
};

export const Room: React.FC<{items: Items; cam: Cam; lit: string; children?: React.ReactNode}> = ({items, cam, lit, children}) => (
  <group position={[-cam.off[0], -cam.off[1], cam.off[2]]}>
    <Lights lit={lit} />
    {/* floor (1 m texture tiles, 6 x 4 m room) */}
    <mesh position={[0, 0, -2]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[6, 4]} />
      <meshStandardMaterial map={items.floorMap ?? undefined} color="#8a6a4a" />
    </mesh>
    {/* back wall and left wall */}
    <mesh position={[0, 1.5, -4]}>
      <planeGeometry args={[6, 3]} />
      <meshStandardMaterial map={items.wallMap ?? undefined} color="#e8e0d0" />
    </mesh>
    <mesh position={[-3, 1.5, -2]} rotation={[0, Math.PI / 2, 0]}>
      <planeGeometry args={[4, 3]} />
      <meshStandardMaterial map={items.wallMap ?? undefined} color="#d8cfbd" />
    </mesh>
    {items.objs.map((x) => (
      <primitive key={x.key} object={x.o} />
    ))}
    {children}
  </group>
);

// Placement of the furniture, in meters. Origin at floor centre.
const PLACE: {key: FitoutKey; p: [number, number, number]; ry?: number}[] = [
  // ry turns the chair so its seat faces the coffee table (direction from chair to table, see note below)
  {key: 'chair.arm-classic', p: [1.3, 0, -2.3], ry: 2.2},
  {key: 'table.coffee-round', p: [0.5, 0, -1.7]},
  {key: 'decor.books', p: [0.5, 0.4, -1.7]},
  {key: 'table.side-low', p: [-1.0, 0, -3.0]},
  {key: 'shelf.display-oak', p: [-2.2, 0, -3.6]},
  {key: 'plant.floor-tall', p: [2.4, 0, -3.2]},
];

// Outer component: loads the assets (not inside ThreeCanvas) and builds the scene items.
export const useRoomItems = (): Items | null => {
  const data = useFitout(KEYS);
  return useMemo(() => {
    if (!data) return null;
    const floorMap = withRepeat(firstMap(data['floor.oak']) as Texture, 3, 2);
    const wallMap = withRepeat(firstMap(data['wall.plaster-white']) as Texture, 2, 1);
    const objs = PLACE.map((x) => ({
      key: x.key,
      o: clonePlaced(data[x.key], x.p, x.ry ?? 0),
    }));
    return {floorMap, wallMap, objs};
  }, [data]);
};

// Still check: 3 cameras x 2 lights = 6 frames. frame 0..5.
export const EnvSheet: React.FC = () => {
  const f = useCurrentFrame();
  const cam = CAMS[Math.floor(f / LIGHTS.length)] ?? CAMS[0];
  const lit = LIGHTS[f % LIGHTS.length].name;
  const items = useRoomItems();
  return (
    <AbsoluteFill style={{background: '#0b0a0c'}}>
      {items && (
        <ThreeCanvas width={1080} height={1920} camera={{position: [0, 1.2, 7], fov: 50}}>
          <Room items={items} cam={cam} lit={lit} />
        </ThreeCanvas>
      )}
    </AbsoluteFill>
  );
};
