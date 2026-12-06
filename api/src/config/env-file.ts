import { join } from 'node:path';

/**
 * Path to the shared .env at the repository root.
 * Resolves the same way from `src/config` (ts-node, Jest) and `dist/config` (build).
 */
export const ENV_FILE_PATH = join(__dirname, '..', '..', '..', '.env');
