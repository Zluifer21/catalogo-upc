import { Controller, Get, Logger, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { HealthDto } from '../docs/models';
import { API_TAGS } from '../docs/setup-docs';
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
@ApiTags(API_TAGS.health)
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly health: HealthService) {}

  @ApiOperation({
    summary: 'Estado de la API y de la base de datos',
    description:
      'Público y sin efectos. Responde 503 si la base no contesta en 2 segundos. ' +
      'El cuerpo no revela detalles técnicos. Acepta también `HEAD`.',
  })
  @ApiOkResponse({
    type: HealthDto,
    description: 'La API y la base de datos responden.',
  })
  @ApiResponse({
    status: 503,
    type: HealthDto,
    description: 'La base de datos no responde.',
  })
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
