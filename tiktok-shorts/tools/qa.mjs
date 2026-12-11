#!/usr/bin/env node
// Technical QA on a shotlist (Phase 4). Checks the declared plan, not the pixels.
//   node tools/qa.mjs <shotlist.json> [--final]
// --final applies the length and environment rules of the finished video (61 to 70 s, at least 5 environments).
// Exit code 1 if any error is found. Nothing is skipped silently.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const BEATS = ['Hook', 'Setup', 'Eskalation', 'Reveal', 'Payoff'];
const CAMERAS = ['wide', 'medium', 'close'];
const KNOWN_DESIGNS = ['Lehrer', 'Wärter', 'Schülerin', 'Professor', 'Psychologin', 'Passant'];
const EXPRS = ['neutral', 'joy', 'sad', 'angry', 'surprised', 'worried', 'smug', 'bored'];
const ACTIONS = ['idle', 'walk', 'nod', 'shake', 'point', 'laugh', 'startle', 'think'];
const MAX_HARD_CUTS = 8;
const MAX_HOLD_SEC = 3.5;

export function qa(list, final = false) {
  const errors = [];
  const warn = [];
  const ids = new Set();
  let total = 0;
  let hardCuts = 0;
  const envs = new Set();
  let prevInfo = null;

  list.shots.forEach((s, i) => {
    const where = `shot ${s.id ?? i}`;
    if (!s.id) errors.push(`${where}: missing id`);
    if (ids.has(s.id)) errors.push(`${where}: duplicate id`);
    ids.add(s.id);
    total += Number(s.dur) || 0;

    if (!(Number(s.dur) > 0)) errors.push(`${where}: dur must be > 0`);
    if (!BEATS.includes(s.beat)) errors.push(`${where}: beat "${s.beat}" not in ${BEATS.join(', ')}`);
    if (!s.purpose || !s.purpose.trim()) errors.push(`${where}: purpose (one sentence) is empty`);
    else if ((s.purpose.match(/[.!?](\s|$)/g) || []).length > 1) errors.push(`${where}: purpose must be one sentence`);

    if (!CAMERAS.includes(s.cam)) errors.push(`${where}: camera "${s.cam}" not a preset`);
    if (s.static) {
      if (!s.staticReason) errors.push(`${where}: static shot needs staticReason`);
    } else if (s.camMove !== true) {
      errors.push(`${where}: camera must move (camMove: true) or be marked static with a reason`);
    }

    if (s.environment) envs.add(s.environment);
    else errors.push(`${where}: environment missing`);

    if (s.transition === 'cut' && i > 0) hardCuts++;
    if (!['cut', 'dissolve'].includes(s.transition) && i > 0) errors.push(`${where}: transition must be cut or dissolve`);

    const seenDesigns = new Set();
    (s.figures ?? []).forEach((f) => {
      if (!KNOWN_DESIGNS.includes(f.design)) errors.push(`${where}: unknown design "${f.design}"`);
      if (seenDesigns.has(f.design)) errors.push(`${where}: design "${f.design}" appears twice in one shot`);
      seenDesigns.add(f.design);
      if (!EXPRS.includes(f.expr)) errors.push(`${where}: expr "${f.expr}" unknown`);
      if (!ACTIONS.includes(f.action)) errors.push(`${where}: action "${f.action}" unknown`);
      // A figure that only bobs (idle + neutral face) is the error from the Romulus video.
      if ((f.action ?? 'idle') === 'idle' && (f.expr ?? 'neutral') === 'neutral') {
        errors.push(`${where}: figure ${f.id ?? f.design} only idles with a neutral face (needs an action or an expression change)`);
      }
    });

    if (Number(s.dur) > MAX_HOLD_SEC) {
      if (!s.info || !s.info.trim()) errors.push(`${where}: ${s.dur}s without a new information line`);
      else if (s.info === prevInfo) errors.push(`${where}: info repeats the previous shot`);
    }
    prevInfo = s.info ?? null;
  });

  if (hardCuts > MAX_HARD_CUTS) errors.push(`${hardCuts} hard cuts, maximum is ${MAX_HARD_CUTS}`);

  if (final) {
    if (total < 61 || total > 70) errors.push(`total ${total.toFixed(1)} s, must be 61 to 70 s`);
    if (envs.size < 5) errors.push(`${envs.size} environments, at least 5 needed`);
  } else {
    if (total < 61 || total > 70) warn.push(`total ${total.toFixed(1)} s (not checked as final)`);
    if (envs.size < 5) warn.push(`${envs.size} environment(s) (at least 5 needed for the final video)`);
  }
  return {errors, warn, total, hardCuts, environments: [...envs]};
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()) && process.argv[2]) {
  const file = resolve(process.argv[2]);
  const final = process.argv.includes('--final');
  const list = JSON.parse(readFileSync(file, 'utf8'));
  const r = qa(list, final);
  console.log(`total ${r.total.toFixed(1)} s, hard cuts ${r.hardCuts}, environments ${r.environments.length}`);
  r.warn.forEach((w) => console.log('WARN ', w));
  r.errors.forEach((e) => console.log('ERROR', e));
  if (r.errors.length === 0) console.log('OK, no errors');
  process.exit(r.errors.length ? 1 : 0);
}
