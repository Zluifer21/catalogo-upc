import { extractToken } from './extract-token';

describe('extractToken', () => {
  it('reads a Bearer header', () => {
    expect(extractToken('Bearer abc.def.ghi', undefined)).toBe('abc.def.ghi');
  });

  it('accepts the scheme in any case', () => {
    expect(extractToken('bearer abc', undefined)).toBe('abc');
  });

  it('reads the cookie when there is no header', () => {
    expect(extractToken(undefined, { access_token: 'from-cookie' })).toBe(
      'from-cookie',
    );
  });

  it('prefers the header over the cookie', () => {
    expect(extractToken('Bearer header', { access_token: 'cookie' })).toBe(
      'header',
    );
  });

  it('ignores other schemes and falls back to the cookie', () => {
    expect(extractToken('Basic abc', { access_token: 'cookie' })).toBe(
      'cookie',
    );
  });

  it.each([
    [undefined, undefined],
    ['', {}],
    ['Bearer', {}],
    ['Bearer ', { access_token: '' }],
    [undefined, { access_token: 123 }],
    [undefined, { other: 'x' }],
  ])('returns null for %p / %p', (header, cookies) => {
    expect(extractToken(header, cookies)).toBeNull();
  });
});
