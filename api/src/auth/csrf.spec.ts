import { findCsrfProblem } from './csrf';

const ORIGIN = 'http://localhost:3001';

describe('findCsrfProblem', () => {
  it.each(['GET', 'HEAD', 'OPTIONS', 'get'])('does not check %s', (method) => {
    expect(
      findCsrfProblem(
        { method, origin: 'https://evil.example', requestedWith: undefined },
        ORIGIN,
      ),
    ).toBeNull();
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'requires X-Requested-With on %s',
    (method) => {
      expect(
        findCsrfProblem(
          { method, origin: ORIGIN, requestedWith: undefined },
          ORIGIN,
        ),
      ).toMatch('X-Requested-With');
    },
  );

  it('rejects a blank header', () => {
    expect(
      findCsrfProblem(
        { method: 'POST', origin: undefined, requestedWith: '  ' },
        ORIGIN,
      ),
    ).not.toBeNull();
  });

  it('rejects a foreign origin', () => {
    expect(
      findCsrfProblem(
        {
          method: 'POST',
          origin: 'https://evil.example',
          requestedWith: 'XMLHttpRequest',
        },
        ORIGIN,
      ),
    ).toMatch('Origen');
  });

  it('rejects the literal "null" origin', () => {
    expect(
      findCsrfProblem(
        { method: 'DELETE', origin: 'null', requestedWith: 'fetch' },
        ORIGIN,
      ),
    ).not.toBeNull();
  });

  it('passes with the header and the allowed origin', () => {
    expect(
      findCsrfProblem(
        { method: 'POST', origin: ORIGIN, requestedWith: 'fetch' },
        ORIGIN,
      ),
    ).toBeNull();
  });

  it('passes with the header and no origin (curl, Postman)', () => {
    expect(
      findCsrfProblem(
        { method: 'POST', origin: undefined, requestedWith: 'fetch' },
        ORIGIN,
      ),
    ).toBeNull();
  });
});
