import { describeStartupError } from './startup-error';

describe('describeStartupError', () => {
  it('explains a refused connection', () => {
    const error = Object.assign(new Error('connect ECONNREFUSED'), {
      code: 'ECONNREFUSED',
    });
    expect(describeStartupError(error)).toContain('docker compose up');
  });

  it('detects a refused connection inside an AggregateError', () => {
    const inner = Object.assign(new Error('refused'), { code: 'ECONNREFUSED' });
    expect(describeStartupError(new AggregateError([inner]))).toContain(
      'PostgreSQL',
    );
  });

  it('keeps the original message for other errors', () => {
    expect(describeStartupError(new Error('Faltan variables'))).toBe(
      'Faltan variables',
    );
  });
});
