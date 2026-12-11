// Loads the CC0 models from the fitout-assets npm package (Poly Haven, CC0 1.0).
// Each model is a base64 GLB, Meshopt-compressed. Loading is async, so the
// composition waits with delayRender/continueRender before the first frame.
import {useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import {Object3D} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
// @ts-ignore untyped package
import chairArm from 'fitout-assets/models/chair.arm-classic.js';
// @ts-ignore
import tableRound from 'fitout-assets/models/table.coffee-round.js';
// @ts-ignore
import tableSide from 'fitout-assets/models/table.side-low.js';
// @ts-ignore
import shelfOak from 'fitout-assets/models/shelf.display-oak.js';
// @ts-ignore
import books from 'fitout-assets/models/decor.books.js';
// @ts-ignore
import plantTall from 'fitout-assets/models/plant.floor-tall.js';
// @ts-ignore
import floorOak from 'fitout-assets/models/floor.oak.js';
// @ts-ignore
import wallPlaster from 'fitout-assets/models/wall.plaster-white.js';

const SOURCES = {
  'chair.arm-classic': chairArm,
  'table.coffee-round': tableRound,
  'table.side-low': tableSide,
  'shelf.display-oak': shelfOak,
  'decor.books': books,
  'plant.floor-tall': plantTall,
  'floor.oak': floorOak,
  'wall.plaster-white': wallPlaster,
} as const;

export type FitoutKey = keyof typeof SOURCES;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const b64ToBuffer = (s: string) => {
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
};

const cache = new Map<FitoutKey, Promise<Object3D>>();

const load = (key: FitoutKey): Promise<Object3D> => {
  if (!cache.has(key)) {
    cache.set(
      key,
      new Promise<Object3D>((resolve, reject) => {
        loader.parse(
          b64ToBuffer(SOURCES[key] as string),
          '',
          (gltf) => resolve(gltf.scene),
          (err) => reject(err),
        );
      }),
    );
  }
  return cache.get(key)!;
};

// Returns null until all keys are loaded. Each caller gets its own clones.
export const useFitout = (keys: FitoutKey[]): Record<string, Object3D> | null => {
  const [data, setData] = useState<Record<string, Object3D> | null>(null);
  useEffect(() => {
    const handle = delayRender('fitout load');
    Promise.all(keys.map((k) => load(k).then((o) => [k, o] as const)))
      .then((pairs) => {
        setData(Object.fromEntries(pairs));
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
        continueRender(handle);
      });
    // keys are a fixed list per composition
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return data;
};

// First texture found on an object's materials (used for floors and walls).
export const firstMap = (o: Object3D) => {
  let found: any = null;
  o.traverse((m: any) => {
    if (!found && m.material && m.material.map) found = m.material.map;
  });
  return found;
};
