import React from 'react';
import {Composition} from 'remotion';
import {SmokeTest} from './SmokeTest';
import {Prep} from './prep/Prep';
import {Romulus} from './romulus/Romulus';
import {Shot5} from './test/Shot5';
import {TOTAL_FRAMES, FPS} from './romulus/data';

export const Root: React.FC = () => (
  <>
    <Composition id="SmokeTest" component={SmokeTest} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="Shot5" component={Shot5} durationInFrames={150} fps={30} width={1080} height={1920} />
    <Composition id="Prep" component={Prep} durationInFrames={90} fps={30} width={1080} height={1920} />
    <Composition id="Romulus" component={Romulus} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1080} height={1920} />
  </>
);
