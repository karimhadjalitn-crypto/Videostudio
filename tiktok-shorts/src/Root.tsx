import React from 'react';
import {Composition} from 'remotion';
import {SmokeTest} from './SmokeTest';
import {Prep} from './prep/Prep';
import {Romulus} from './romulus/Romulus';
import {Shot5} from './test/Shot5';
import {EnvSheet} from './env/Lesezimmer';
import {Test15} from './test/Psych5';
import {RigSheet} from './rig/RigSheet';
import {TurnaroundSheet} from './design/TurnaroundSheet';
import {TURNAROUND_SIZE} from './design/turnaround';
import {RigWalk, RigReact, RigTalk} from './rig2/RigClips';
import {TOTAL_FRAMES, FPS} from './romulus/data';
import {AschLines, ASCH_FRAMES} from './asch/AschLines';
import {StyleS1, StyleS2, StyleS3, StyleS4, StyleS5, StyleS6, StyleS7} from './style/Sheet';
import {StyleRoom} from "./style/Room";
import {StyleFilm, FILM_FRAMES} from "./style/Film";
import {StyleHallPreview} from "./style/Hall";
import {StyleFigures} from "./style/People";
import {StyleActing} from "./style/Acting";
import {StyleEmotions} from "./style/Emotions";
import {StyleGestures} from "./style/Gestures";

export const Root: React.FC = () => (
  <>
    <Composition id="SmokeTest" component={SmokeTest} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="Turnaround" component={TurnaroundSheet} durationInFrames={1} fps={30} width={TURNAROUND_SIZE.width} height={TURNAROUND_SIZE.height} />
    <Composition id="RigWalk" component={RigWalk} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="RigReact" component={RigReact} durationInFrames={240} fps={30} width={1080} height={1920} />
    <Composition id="RigTalk" component={RigTalk} durationInFrames={240} fps={30} width={1080} height={1920} />
    <Composition id="Shot5" component={Shot5} durationInFrames={150} fps={30} width={1080} height={1920} />
    <Composition id="EnvSheet" component={EnvSheet} durationInFrames={6} fps={30} width={1080} height={1920} />
    <Composition id="RigSheet" component={RigSheet} durationInFrames={1} fps={30} width={1600} height={2000} />
    <Composition id="Test15" component={Test15} durationInFrames={540} fps={30} width={1080} height={1920} />
    <Composition id="Prep" component={Prep} durationInFrames={90} fps={30} width={1080} height={1920} />
    <Composition id="AschLines" component={AschLines} durationInFrames={ASCH_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Romulus" component={Romulus} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1080} height={1920} />
    <Composition id="StyleS1" component={StyleS1} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleS2" component={StyleS2} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleS3" component={StyleS3} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleS4" component={StyleS4} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleS5" component={StyleS5} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleS6" component={StyleS6} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleS7" component={StyleS7} durationInFrames={120} fps={30} width={1080} height={1920} />
    <Composition id="StyleFigures" component={StyleFigures} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleActing" component={StyleActing} durationInFrames={240} fps={30} width={1080} height={1920} />
    <Composition id="StyleEmotions" component={StyleEmotions} durationInFrames={960} fps={30} width={1080} height={1920} />
    <Composition id="StyleGestures" component={StyleGestures} durationInFrames={600} fps={30} width={1080} height={1920} />
    <Composition id="StyleFilm" component={StyleFilm} durationInFrames={FILM_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="StyleHallPreview" component={StyleHallPreview} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="StyleRoom" component={StyleRoom} durationInFrames={1} fps={30} width={1080} height={1920} />
  </>
);
