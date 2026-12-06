import { resolveRequestId } from './request-id';

describe('resolveRequestId', () => {
  const generate = () => 'generated-id';

  it('reuses a valid id from the client', () => {
    expect(resolveRequestId('abc-123_X.y', generate)).toBe('abc-123_X.y');
  });

  it('accepts the longest allowed id', () => {
    const id = 'a'.repeat(64);
    expect(resolveRequestId(id, generate)).toBe(id);
  });

  it.each([
    ['too long', 'a'.repeat(65)],
    ['with a space', 'abc def'],
    ['with a line break', 'abc\ndef'],
    ['with markup', '<script>'],
    ['empty', ''],
  ])('generates a new one when the received id is %s', (_name, received) => {
    expect(resolveRequestId(received, generate)).toBe('generated-id');
  });

  it('generates one when none is received', () => {
    expect(resolveRequestId(undefined, generate)).toBe('generated-id');
  });

  it('generates a different id each time by default', () => {
    expect(resolveRequestId(undefined)).not.toBe(resolveRequestId(undefined));
  });
});
