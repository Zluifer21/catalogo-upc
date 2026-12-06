import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** A database that has not answered by then is considered down. */
export const DATABASE_TIMEOUT_MS = 2000;

export type HealthCheck =
  { healthy: true } | { healthy: false; reason: string };

/** Checks the one dependency the API cannot work without: the database. */
@Injectable()
export class HealthService {
  /**
   * The probe query still running, if any. Giving up on a query does not
   * cancel it, so while one is pending every check waits on that same query
   * instead of queueing another: a hung database cannot pile up probes in the
   * connection pool.
   */
  private pending: Promise<unknown> | undefined;

  constructor(private readonly dataSource: DataSource) {}

  async check(timeoutMs: number = DATABASE_TIMEOUT_MS): Promise<HealthCheck> {
    this.pending ??= this.dataSource.query('SELECT 1').finally(() => {
      this.pending = undefined;
    });

    let timer: NodeJS.Timeout | undefined;
    const expired = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`sin respuesta en ${timeoutMs} ms`)),
        timeoutMs,
      );
    });
    try {
      await Promise.race([this.pending, expired]);
      return { healthy: true };
    } catch (error) {
      return {
        healthy: false,
        reason: error instanceof Error ? error.message : String(error),
      };
    } finally {
      // Never leave a timer open: it would keep the process (and tests) alive.
      clearTimeout(timer);
    }
  }
}
