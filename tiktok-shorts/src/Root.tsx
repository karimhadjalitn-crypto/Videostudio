import React from 'react';
import {Composition} from 'remotion';
import {SmokeTest} from './SmokeTest';
import {Prep} from './prep/Prep';

export const Root: React.FC = () => (
  <>
    <Composition id="SmokeTest" component={SmokeTest} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="Prep" component={Prep} durationInFrames={90} fps={30} width={1080} height={1920} />
  </>
);
