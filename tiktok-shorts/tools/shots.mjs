#!/usr/bin/env node
// Phase 4: shot plan with cache, and concat with audio. This tool renders nothing itself.
//
//   node tools/shots.mjs plan   <projectDir>                 # which shots need a render
//   node tools/shots.mjs mark   <projectDir> <shotId...>     # record a shot as rendered
//   node tools/shots.mjs concat <projectDir> <out.mp4> [audio.wav]
//
// Cache rule: hash = sha256(shot entry + render-code hash). Same hash and file present = cached.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Files that change how a shot looks. A change in any of them invalidates every shot.
const RENDER_FILES = ['src/rig/rig.ts', 'src/rig/RigSheet.tsx', 'src/env/Lesezimmer.tsx', 'src/lib/glb.ts', 'package-lock.json'];

const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

// Stable JSON: sorted keys, so the same shot always gives the same hash.
const stable = (v) => {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
};

export const renderCodeHash = (root = ROOT) =>
  sha(RENDER_FILES.map((f) => readFileSync(join(root, f), 'utf8')).join('\n'));

export const shotHash = (shot, codeHash) => sha(stable(shot) + codeHash);

const readJson = (p, fallback) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);

export function plan(projectDir, root = ROOT) {
  const list = readJson(join(projectDir, 'shotlist.json'), null);
  if (!list) throw new Error('no shotlist.json in ' + projectDir);
  const manifest = readJson(join(projectDir, 'shots', 'manifest.json'), {});
  const code = renderCodeHash(root);
  return list.shots.map((s) => {
    const hash = shotHash(s, code);
    const file = join(projectDir, 'shots', s.id + '.mp4');
    const cached = manifest[s.id] === hash && existsSync(file);
    return {id: s.id, status: cached ? 'cached' : 'render', hash};
  });
}

export function mark(projectDir, ids, root = ROOT) {
  const list = readJson(join(projectDir, 'shotlist.json'), null);
  const path = join(projectDir, 'shots', 'manifest.json');
  const manifest = readJson(path, {});
  const code = renderCodeHash(root);
  for (const id of ids) {
    const shot = list.shots.find((s) => s.id === id);
    if (!shot) throw new Error('unknown shot ' + id);
    if (!existsSync(join(projectDir, 'shots', id + '.mp4'))) throw new Error('no file for ' + id);
    manifest[id] = shotHash(shot, code);
  }
  mkdirSync(dirname(path), {recursive: true});
  writeFileSync(path, JSON.stringify(manifest, null, 2));
}

// Concat with -c copy, then audio mux with -c:v copy. Each step writes a .mp4 temp file and
// renames it only after ffmpeg exits with code 0.
export function concat(projectDir, outPath, audioPath) {
  const list = readJson(join(projectDir, 'shotlist.json'), null);
  const shotsDir = join(projectDir, 'shots');
  const missing = list.shots.filter((s) => !existsSync(join(shotsDir, s.id + '.mp4'))).map((s) => s.id);
  if (missing.length) throw new Error('missing shot files: ' + missing.join(', '));
  mkdirSync(dirname(outPath), {recursive: true});
  const listFile = join(shotsDir, 'concat.txt');
  writeFileSync(listFile, list.shots.map((s) => `file '${join(shotsDir, s.id + '.mp4')}'`).join('\n') + '\n');
  const quiet = ['-v', 'error', '-y'];
  if (!audioPath) {
    const tmp = outPath.replace(/\.mp4$/, '.tmp.mp4');
    execFileSync('ffmpeg', [...quiet, '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', tmp]);
    renameSync(tmp, outPath);
    return;
  }
  const joined = outPath.replace(/\.mp4$/, '.joined.mp4');
  execFileSync('ffmpeg', [...quiet, '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', joined]);
  const tmp = outPath.replace(/\.mp4$/, '.tmp.mp4');
  execFileSync('ffmpeg', [
    ...quiet, '-i', joined, '-i', audioPath,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-shortest', tmp,
  ]);
  renameSync(tmp, outPath);
  unlinkSync(joined); // intermediate, only after the final file exists
}

// CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [cmd, dir, ...rest] = process.argv.slice(2);
  if (cmd === 'plan') {
    for (const r of plan(dir)) console.log(r.status.padEnd(7), r.id, r.hash);
  } else if (cmd === 'mark') {
    mark(dir, rest);
    console.log('marked', rest.join(' '));
  } else if (cmd === 'concat') {
    concat(dir, rest[0], rest[1]);
    console.log('wrote', rest[0]);
  } else {
    console.error('usage: shots.mjs plan|mark|concat <projectDir> ...');
    process.exit(2);
  }
}
