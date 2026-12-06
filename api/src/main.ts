import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { describeStartupError } from './common/startup-error';

async function bootstrap() {
  // abortOnError: false lets startup failures reach the catch below
  // instead of Nest printing a raw stack trace and aborting.
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  const port = app.get(ConfigService).get<number>('API_PORT') ?? 3000;
  await app.listen(port);
}

bootstrap().catch((error: unknown) => {
  console.error(`No se pudo iniciar la API: ${describeStartupError(error)}`);
  process.exit(1);
});
