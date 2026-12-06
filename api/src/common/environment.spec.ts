import { showsErrorDetails } from './environment';

describe('showsErrorDetails', () => {
  it.each(['development', 'test', 'DEVELOPMENT', ' test '])(
    'shows details for %s',
    (value) => {
      expect(showsErrorDetails(value)).toBe(true);
    },
  );

  it.each([undefined, '', 'production', 'prod', 'staging', 'produccion'])(
    'hides them for %s',
    (value) => {
      expect(showsErrorDetails(value)).toBe(false);
    },
  );
});
