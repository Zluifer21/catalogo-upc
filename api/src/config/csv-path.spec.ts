import { DEFAULT_CSV_PATH, resolveCsvPath } from './csv-path';

describe('resolveCsvPath', () => {
  it('uses the default path when nothing is configured', () => {
    expect(resolveCsvPath(undefined, '/repo')).toBe(
      `/repo/${DEFAULT_CSV_PATH}`,
    );
    expect(resolveCsvPath('  ', '/repo')).toBe(`/repo/${DEFAULT_CSV_PATH}`);
  });

  it('resolves a relative path from the repository root', () => {
    expect(resolveCsvPath('otros/datos.csv', '/repo')).toBe(
      '/repo/otros/datos.csv',
    );
  });

  it('keeps an absolute path as it is', () => {
    expect(resolveCsvPath('/tmp/datos.csv', '/repo')).toBe('/tmp/datos.csv');
  });
});
