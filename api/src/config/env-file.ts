import { join } from 'node:path';

/**
 * Repository root, resolved the same way from `src/config` (ts-node, Jest)
 * and `dist/config` (build).
 */
export const REPO_ROOT = join(__dirname, '..', '..', '..');

/** Path to the shared .env at the repository root. */
export const ENV_FILE_PATH = join(REPO_ROOT, '.env');
