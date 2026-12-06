// Runs the Next.js CLI with the settings from the repository's root .env,
// so the port and the API address live in one place for the whole project.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = resolve(webRoot, '..', '.env');

// Variables already set in the environment win over the .env file.
// NODE_ENV is the exception: it belongs to the API, and Next.js sets its own
// per command (a production build refuses NODE_ENV=development).
const nodeEnv = process.env.NODE_ENV;
if (existsSync(envFile)) process.loadEnvFile(envFile);
if (nodeEnv === undefined) delete process.env.NODE_ENV;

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
