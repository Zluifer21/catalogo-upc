import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { describeStartupError } from './common/startup-error';
import { resolveCsvPath } from './config/csv-path';
import { REPO_ROOT } from './config/env-file';
import { formatSummary } from './import/format-summary';
import { ImportService } from './import/import.service';
import { SeedModule } from './seed.module';

/**
 * Initial load command (`npm run seed`). It starts Nest without an HTTP
 * server, imports the CSV, prints the summary and exits with code 0, or with
 * a non-zero code and a clear message if the load could not complete.
 */
async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['error', 'warn'],
    abortOnError: false,
  });

  try {
    const csvPath = resolveCsvPath(
      app.get(ConfigService).get<string>('IMPORT_CSV_PATH'),
      REPO_ROOT,
    );
    console.log(`Leyendo ${csvPath}`);
    const summary = await app.get(ImportService).importFile(csvPath);
    console.log(formatSummary(summary));
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(`La carga falló: ${describeStartupError(error)}`);
  process.exitCode = 1;
});
