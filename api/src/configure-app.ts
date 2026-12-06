import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AUTH_CONFIG, type AuthConfig } from './auth/auth.constants';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { showsErrorDetails } from './common/environment';
import { requestIdMiddleware } from './common/request-id';
import { setupDocs } from './docs/setup-docs';

/**
 * Shared by main.ts and the integration tests, so tests exercise exactly what runs.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<AuthConfig>(AUTH_CONFIG);

  // Behind the Next.js proxy on the same machine: trust X-Forwarded-For only
  // from loopback, so the login rate limit applies per real client.
  (app as NestExpressApplication).set('trust proxy', 'loopback');

  // First, so every response (errors included) carries the request id.
  app.use(requestIdMiddleware);
  app.useGlobalFilters(
    new AllExceptionsFilter(
      !showsErrorDetails(app.get(ConfigService).get<string>('NODE_ENV')),
    ),
  );
  app.use(helmet());
  app.use(cookieParser());
  // A foreign origin gets no CORS headers at all, rather than the allowed one.
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => callback(null, origin === config.corsOrigin),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      // Needed to normalize inputs; stopAtFirstError gives one message per field.
      transform: true,
      stopAtFirstError: true,
    }),
  );

  // The API contract is public while published: only in development and test.
  if (showsErrorDetails(app.get(ConfigService).get<string>('NODE_ENV'))) {
    setupDocs(app);
  }
}
