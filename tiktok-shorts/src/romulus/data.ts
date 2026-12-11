import wordsFile from './words.json';

export const FPS = 30;

// Speech spans per sentence (seconds), from the silence detection of voice.mp3.
export const SPANS: [number, number][] = [
  [0.0, 6.33], [6.82, 11.69], [12.32, 16.39], [16.82, 19.35], [19.76, 22.8],
  [23.3, 26.27], [26.85, 29.72], [30.26, 32.9], [33.37, 38.09], [38.62, 41.11],
  [41.67, 45.27], [45.69, 50.14], [50.73, 56.81], [57.5, 59.86], [60.25, 63.42],
  [63.93, 66.23], [66.73, 72.03], [72.5, 73.27], [73.68, 75.33], [75.76, 77.95],
];

export const TOTAL_SECONDS = 77.95;
export const TOTAL_FRAMES = Math.ceil(TOTAL_SECONDS * FPS) + 10;

// Scene cut = midpoint between the end of one sentence and the start of the next.
const cuts: number[] = [];
for (let i = 0; i < SPANS.length - 1; i++) {
  cuts.push((SPANS[i][1] + SPANS[i + 1][0]) / 2);
}
const bounds = [0, ...cuts, TOTAL_SECONDS];
export const SCENE_FRAMES: [number, number][] = bounds.slice(0, -1).map((b, i) => [
  Math.round(b * FPS),
  Math.round(bounds[i + 1] * FPS),
]);

type W = {word: string; start: number; end: number};
const WORDS: W[] = (wordsFile as {words: W[]}).words;

// Subtitle chunks: up to 4 words, or ending at sentence punctuation.
export type Chunk = {words: W[]; start: number; end: number};
export const CHUNKS: Chunk[] = (() => {
  const out: Chunk[] = [];
  let cur: W[] = [];
  const flush = () => {
    if (cur.length) out.push({words: cur, start: cur[0].start, end: cur[cur.length - 1].end});
    cur = [];
  };
  for (const w of WORDS) {
    cur.push(w);
    if (cur.length >= 4 || /[.?!]$/.test(w.word)) flush();
  }
  flush();
  return out;
})();
