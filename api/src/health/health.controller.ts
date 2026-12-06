import { Controller, Get, Logger, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { REQUEST_ID_HEADER } from '../common/request-id';
import { HealthService } from './health.service';

export interface HealthBody {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

/**
 * Public on purpose: a health probe has no session. For the same reason the
 * body says nothing beyond up or down; the cause goes to the server log.
 */
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly health: HealthService) {}

  @Public()
  @Get()
  async check(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthBody> {
    const result = await this.health.check();
    if (result.healthy) return { status: 'ok', database: 'up' };

    const requestId = String(response.getHeader(REQUEST_ID_HEADER) ?? '');
    this.logger.warn(
      `[${requestId}] La base de datos no responde: ${result.reason}`,
    );
    response.status(503);
    return { status: 'error', database: 'down' };
  }
}
