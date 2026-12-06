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

  it('gives up on a database that never answers, exactly at the limit', async () => {
    jest.useFakeTimers();
    const query = jest.fn().mockReturnValue(new Promise(() => undefined));
    let settled = false;
    const pending = build(query)
      .check()
      .then((result) => {
        settled = true;
        return result;
      });

    await jest.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS - 1);
    expect(settled).toBe(false);

    await jest.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
    expect(await pending).toEqual({
      healthy: false,
      reason: `sin respuesta en ${DATABASE_TIMEOUT_MS} ms`,
    });
  });

  it('does not queue another query while one is still pending', async () => {
    jest.useFakeTimers();
    const query = jest.fn().mockReturnValue(new Promise(() => undefined));
    const service = build(query);

    const first = service.check();
    await jest.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);
    const second = service.check();
    await jest.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);

    expect((await first).healthy).toBe(false);
    expect((await second).healthy).toBe(false);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('shares one query between simultaneous checks', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const service = build(query);
    await Promise.all([service.check(), service.check(), service.check()]);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('asks again once the previous query has finished', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const service = build(query);
    await service.check();
    await service.check();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('recovers when a slow query finally answers', async () => {
    jest.useFakeTimers();
    let answer: (value: unknown) => void = () => undefined;
    const query = jest
      .fn()
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      .mockResolvedValue([]);
    const service = build(query);

    const slow = service.check();
    await jest.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);
    expect((await slow).healthy).toBe(false);

    answer([]);
    await jest.advanceTimersByTimeAsync(0);
    expect(await service.check()).toEqual({ healthy: true });
    expect(query).toHaveBeenCalledTimes(2);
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
