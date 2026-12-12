import { Composition, AbsoluteFill } from 'remotion';
import config from '../config/config.json' with { type: 'json' };

const Smoke = () => (
  <AbsoluteFill style={{ backgroundColor: '#0b0b0b', color: '#fff', justifyContent: 'center', alignItems: 'center', fontSize: 64 }}>
    Smoke
  </AbsoluteFill>
);

export const Root = () => (
  <Composition id="Smoke" component={Smoke} durationInFrames={30} fps={config.video.fps} width={config.video.width} height={config.video.height} />
);
