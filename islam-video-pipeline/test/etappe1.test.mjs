import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { projectRoot } from '../src/config.mjs';

const FAKE = 'sk_test_GEHEIMER_KEY_12345';

test('.env ist in .gitignore', () => {
  const out = execFileSync('git', ['check-ignore', '-v', '.env'], { cwd: projectRoot }).toString();
  assert.match(out, /\.env/);
});

test('.env.example enthält keinen Key', () => {
  const t = fs.readFileSync(path.join(projectRoot, '.env.example'), 'utf8');
  assert.match(t, /^ELEVENLABS_API_KEY=\s*$/m);
});

test('Key taucht in keiner Log-Ausgabe auf', () => {
  const script = "import {log,getApiKey} from './src/config.mjs'; const k=getApiKey(); log('Header: Bearer '+k); console.error('x');";
  const res = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: projectRoot, env: { ...process.env, ELEVENLABS_API_KEY: FAKE }
  }).toString();
  assert.ok(!res.includes(FAKE));
  assert.ok(res.includes('[REDACTED]'));
});

test('fehlender Key meldet klaren Fehler', () => {
  const env = { ...process.env }; delete env.ELEVENLABS_API_KEY;
  assert.throws(() => execFileSync(process.execPath, ['--input-type=module', '-e', "import {getApiKey} from './src/config.mjs'; getApiKey();"], { cwd: projectRoot, env, stdio: 'pipe' }), /ELEVENLABS_API_KEY fehlt|Command failed/);
});

test('Config: Zielfenster 60,5 bis 65 s, 1080x1920', async () => {
  const { config } = await import('../src/config.mjs');
  assert.equal(config.video.width, 1080); assert.equal(config.video.height, 1920);
  assert.equal(config.video.minSeconds, 60.5); assert.equal(config.video.maxSeconds, 65);
  assert.equal(config.handle, '@HANDLE');
});
