import type { DataSource } from 'typeorm';
import { DATABASE_TIMEOUT_MS, HealthService } from './health.service';

function build(query: jest.Mock) {
  return new HealthService({ query } as unknown as DataSource);
}

describe('HealthService', () => {
  afterEach(() => jest.useRealTimers());

  it('is healthy when the database answers', async () => {
    const query = jest.fn().mockResolvedValue([{ '?column?': 1 }]);
    expect(await build(query).check()).toEqual({ healthy: true });
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('is unhealthy, with the reason, when the query fails', async () => {
    const query = jest.fn().mockRejectedValue(new Error('connection refused'));
    expect(await build(query).check()).toEqual({
      healthy: false,
      reason: 'connection refused',
    });
  });

  it('copes with something that is not an Error', async () => {
    const query = jest.fn().mockRejectedValue('boom');
    expect(await build(query).check()).toEqual({
      healthy: false,
      reason: 'boom',
    });
  });

  it('gives up on a database that never answers', async () => {
    jest.useFakeTimers();
    const query = jest.fn().mockReturnValue(new Promise(() => undefined));
    const pending = build(query).check();

    await jest.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS - 1);
    let settled = false;
    void pending.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);

    await jest.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({
      healthy: false,
      reason: `sin respuesta en ${DATABASE_TIMEOUT_MS} ms`,
    });
  });

  it('allows the database up to two seconds', () => {
    expect(DATABASE_TIMEOUT_MS).toBe(2000);
  });

  it.each([
    ['answers', () => jest.fn().mockResolvedValue([])],
    ['fails', () => jest.fn().mockRejectedValue(new Error('x'))],
  ])('leaves no timer open when the database %s', async (_name, make) => {
    jest.useFakeTimers();
    await build(make()).check();
    expect(jest.getTimerCount()).toBe(0);
  });
});
