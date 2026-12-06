import { isProduction } from './environment';

describe('isProduction', () => {
  it.each(['production', 'PRODUCTION', ' production '])('accepts %s', (v) => {
    expect(isProduction(v)).toBe(true);
  });

  it.each([undefined, '', 'development', 'test', 'prod'])(
    'is false for %s',
    (value) => {
      expect(isProduction(value)).toBe(false);
    },
  );
});
