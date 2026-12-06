// Runs the Next.js CLI with the settings from the repository's root .env,
// so the port and the API address live in one place for the whole project.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = resolve(webRoot, '..', '.env');

// Only these settings are taken from the root .env. The rest (the JWT secret,
// the database password, the seed passwords) belong to the API, and the web
// server must never hold them. Variables already set in the environment win.
const SHARED_KEYS = ['WEB_PORT', 'API_URL'];
if (existsSync(envFile)) {
  const values = parseEnv(readFileSync(envFile, 'utf8'));
  for (const key of SHARED_KEYS) {
    if (process.env[key] === undefined && values[key] !== undefined) {
      process.env[key] = values[key];
    }
  }
}

const [command, ...extraArgs] = process.argv.slice(2);
if (!command) {
  console.error('Uso: node scripts/next.mjs <dev|build|start>');
  process.exit(1);
}

const port = process.env.WEB_PORT || '3001';
const args = [
  command,
  ...(command === 'build' ? [] : ['-p', port]),
  ...extraArgs,
];

const child = spawn(
  process.execPath,
  [resolve(webRoot, 'node_modules/next/dist/bin/next'), ...args],
  {
    cwd: webRoot,
    stdio: 'inherit',
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  },
);
child.on('exit', (code) => process.exit(code ?? 1));
