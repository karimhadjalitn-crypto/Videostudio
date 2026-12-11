import {CanvasTexture} from 'three';
import {makeFigureCanvas, FigureOpts} from '../prep/characters';
import {stoneTexture, skyTexture} from '../prep/textures';

const cache = new Map<string, CanvasTexture>();
const cached = (key: string, make: () => CanvasTexture) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key)!;
};

export const FIG: Record<string, FigureOpts> = {
  romulus: {robe: '#6b2c91', hair: '#2a1d1a', crown: true, age: 'young'},
  romulusBare: {robe: '#6b2c91', hair: '#2a1d1a', crown: false, age: 'young'},
  odoacer: {robe: '#6b4a2b', armor: '#7a5a34', hair: '#5a3a22', beard: '#4a3020', hairStyle: 'short'},
  orestes: {robe: '#2d6d6a', hair: '#b9b4c4', hairStyle: 'short'},
  soldierA: {robe: '#8a2d2d', armor: '#6b1f1f', hair: '#3a2a20', hairStyle: 'short'},
  soldierB: {robe: '#7a6a2d', armor: '#5c4f22', hair: '#222', hairStyle: 'short'},
  manager: {robe: '#3a3f5c', hair: '#8a8a8a', hairStyle: 'short', beard: '#6a6a6a'},
  staff: {robe: '#4a6a8a', hair: '#241d18', hairStyle: 'short'},
  staffB: {robe: '#7a4a6a', hair: '#5a3a22', hairStyle: 'long'},
};

export const figTex = (name: string) =>
  cached('fig_' + name, () => new CanvasTexture(makeFigureCanvas(FIG[name])));

export const stoneTex = (name: string, base: string, seed: number) =>
  cached('stone_' + name, () => stoneTexture(base, seed));

export const skyTex = () => cached('sky', skyTexture);
