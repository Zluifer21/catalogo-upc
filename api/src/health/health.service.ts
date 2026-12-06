import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** A database that has not answered by then is considered down. */
export const DATABASE_TIMEOUT_MS = 2000;

export type HealthCheck =
  { healthy: true } | { healthy: false; reason: string };

/** Checks the one dependency the API cannot work without: the database. */
@Injectable()
export class HealthService {
  constructor(private readonly dataSource: DataSource) {}

  async check(timeoutMs: number = DATABASE_TIMEOUT_MS): Promise<HealthCheck> {
    let timer: NodeJS.Timeout | undefined;
    const expired = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`sin respuesta en ${timeoutMs} ms`)),
        timeoutMs,
      );
    });
    try {
      await Promise.race([this.dataSource.query('SELECT 1'), expired]);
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
