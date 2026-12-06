import { DataSource } from 'typeorm';
import { readDatabaseEnv } from '../config/database-env';
import { ENV_FILE_PATH } from '../config/env-file';
import { buildDataSourceOptions } from './data-source-options';

// Used only by the TypeORM CLI (npm run migration:*). Variables already set
// in the environment take precedence over the root .env file.
try {
  process.loadEnvFile(ENV_FILE_PATH);
} catch {
  // Without a .env file, readDatabaseEnv reports exactly what is missing.
}

export default new DataSource(
  buildDataSourceOptions(readDatabaseEnv(process.env)),
);
