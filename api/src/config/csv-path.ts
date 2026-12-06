import { isAbsolute, resolve } from 'node:path';

export const DEFAULT_CSV_PATH = 'data/productos.csv';

/** Relative paths are resolved from the repository root, not the working directory. */
export function resolveCsvPath(
  configured: string | undefined,
  repoRoot: string,
): string {
  const value = configured?.trim() || DEFAULT_CSV_PATH;
  return isAbsolute(value) ? value : resolve(repoRoot, value);
}
