import type { NextFunction, Request, Response } from 'express';
import { relaxUpgradeRequests } from './setup-docs';

function run(headers: Record<string, string>) {
  const set: Record<string, string> = { ...headers };
  const res = {
    getHeader: (name: string) => set[name],
    setHeader: (name: string, value: string) => {
      set[name] = value;
    },
  } as unknown as Response;
  const next = jest.fn() as unknown as NextFunction;
  relaxUpgradeRequests({} as Request, res, next);
  return { set, next };
}

describe('relaxUpgradeRequests', () => {
  it.each([
    ['last', "default-src 'self';upgrade-insecure-requests"],
    ['first', "upgrade-insecure-requests;default-src 'self'"],
    [
      'in the middle',
      "default-src 'self';upgrade-insecure-requests;img-src 'self'",
    ],
  ])(
    'removes the directive when it is %s, leaving no stray separator',
    (_where, policy) => {
      const { set } = run({ 'Content-Security-Policy': policy });
      expect(set['Content-Security-Policy']).not.toContain(
        'upgrade-insecure-requests',
      );
      expect(set['Content-Security-Policy']).not.toMatch(/^;|;;|;$/);
      expect(set['Content-Security-Policy']).toContain("default-src 'self'");
    },
  );

  it('keeps every other directive', () => {
    const { set } = run({
      'Content-Security-Policy':
        "default-src 'self';script-src 'self';upgrade-insecure-requests",
    });
    expect(set['Content-Security-Policy']).toBe(
      "default-src 'self';script-src 'self'",
    );
  });

  it('also cleans the report-only policy', () => {
    const { set } = run({
      'Content-Security-Policy-Report-Only':
        "upgrade-insecure-requests;default-src 'self'",
    });
    expect(set['Content-Security-Policy-Report-Only']).toBe(
      "default-src 'self'",
    );
  });

  it('does nothing when there is no policy, and always continues', () => {
    const { set, next } = run({});
    expect(set).toEqual({});
    expect(next).toHaveBeenCalledTimes(1);
  });
});
