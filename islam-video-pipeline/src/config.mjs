import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');

// .env laden, falls vorhanden (Node >= 20.12). Vorhandene Umgebungsvariablen gewinnen.
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

export const config = JSON.parse(fs.readFileSync(path.join(root, 'config', 'config.json'), 'utf8'));
export const projectRoot = root;

export function getApiKey() {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY fehlt. Lege .env an (Vorlage: .env.example).');
  return key;
}

// Alles, was geloggt wird, läuft durch redact(): der Key kommt nie im Klartext in eine Ausgabe.
export function redact(text) {
  const key = process.env.ELEVENLABS_API_KEY;
  let out = String(text);
  if (key) out = out.split(key).join('[REDACTED]');
  return out;
}

export function log(...parts) {
  console.log(redact(parts.join(' ')));
}
